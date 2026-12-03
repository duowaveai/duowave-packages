#!/usr/bin/env bash
# Take a new forma into «3D-модели» (docs/plans/models-3d.md in the gateway's repository, «Updating forma»).
#
#   tools/update.sh <tag or commit>       e.g. tools/update.sh v0.5.0
#
# 1. clones forma at that point into a temporary folder and builds its WASM with the same flags as SOURCE.md;
# 2. copies the WASM and forma's JS glue (lib/index.mjs) into engine/, unchanged;
# 3. prints the old and the new language reference side by side (the model learns the new words from the engine);
# 4. compares our WASM with the one in the npm package forma-3d of the same version, if npm has it (a different
#    compiler gives other bytes: the sizes and exports are compared, not the bytes);
# 5. runs the package's tests and the regression set against the facts of the last engine.
# It writes nothing else: the version in manifest.json, SOURCE.md (commit, SHA-256) and the signed catalog build are
# the next steps, by hand, after a look at what it printed. Needs git, cargo with the wasm32-unknown-unknown target,
# node; npm only for step 4.
set -euo pipefail

ref="${1:?usage: tools/update.sh <tag or commit>}"
here="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

echo "› forma at $ref"
git clone --quiet https://github.com/wrong-nebula/forma "$work/forma"
git -C "$work/forma" checkout --quiet "$ref"
commit="$(git -C "$work/forma" rev-parse --short HEAD)"
version="$(node -p "require('$work/forma/package.json').version")"
licence="$(node -p "require('$work/forma/package.json').license")"
echo "  commit $commit, version $version, licence $licence"
if [ "$licence" != "GPL-3.0-or-later" ]; then
  echo "! the licence changed to $licence: read it before going on (SOURCE.md, manifest.json «license»)"
fi

echo "› building the WASM"
rustup target add wasm32-unknown-unknown >/dev/null 2>&1 || true
(cd "$work/forma" && RUSTFLAGS="--remap-path-prefix=$HOME=/home" cargo build --quiet --locked --profile wasm-release \
  --target wasm32-unknown-unknown -p forma-wasm)
built="$work/forma/target/wasm32-unknown-unknown/wasm-release/forma_wasm.wasm"

old_spec="$work/spec-old.txt"
new_spec="$work/spec-new.txt"
node --input-type=module -e "
import { loadForma } from '$here/engine/forma.mjs';
import { readFileSync } from 'node:fs';
const e = await loadForma(readFileSync('$here/engine/forma.wasm'));
process.stdout.write(e.spec());
" >"$old_spec"

cp "$built" "$here/engine/forma.wasm"
cp "$work/forma/lib/index.mjs" "$here/engine/forma.mjs"

node --input-type=module -e "
import { readFileSync } from 'node:fs';
const module = await WebAssembly.compile(readFileSync('$here/engine/forma.wasm'));
const imports = WebAssembly.Module.imports(module);
if (imports.length) { console.error('! the new engine asks for imports:', JSON.stringify(imports)); process.exit(1); }
const { loadForma } = await import('$here/engine/forma.mjs');
const e = await loadForma(readFileSync('$here/engine/forma.wasm'));
process.stdout.write(e.spec());
" >"$new_spec"

echo "› the language reference: old | new"
if diff -q "$old_spec" "$new_spec" >/dev/null; then echo "  unchanged"; else diff -y -W 200 "$old_spec" "$new_spec" || true; fi

echo "› the npm package forma-3d@$version"
if command -v npm >/dev/null && (cd "$work" && npm pack --silent "forma-3d@$version" >/dev/null 2>&1); then
  tar -xzf "$work"/forma-3d-*.tgz -C "$work"
  node --input-type=module -e "
import { readFileSync, statSync } from 'node:fs';
const ours = '$here/engine/forma.wasm', theirs = '$work/package/wasm/forma.wasm';
const names = async (file) => WebAssembly.Module.exports(await WebAssembly.compile(readFileSync(file))).map((e) => e.name).sort().join(',');
console.log('  size: ours', statSync(ours).size, 'npm', statSync(theirs).size);
console.log('  exports', (await names(ours)) === (await names(theirs)) ? 'the same' : 'DIFFER: ' + (await names(theirs)));
"
  diff -q "$work/forma/lib/index.mjs" "$work/package/lib/index.mjs" >/dev/null && echo "  JS glue: the same" || echo "  JS glue: DIFFERS from npm"
else
  echo "  not on npm (or no npm): skipped"
fi

echo "› tests and the regression set"
node "$here/tests/run.mjs"

echo
echo "Next, by hand:"
echo "  SOURCE.md: version $version, commit $commit, SHA-256:"
shasum -a 256 "$here/engine/forma.wasm" "$here/engine/forma.mjs" | sed 's/^/    /'
echo "  manifest.json: version up; then the signed catalog build. To stay on the old engine: git checkout engine/"
