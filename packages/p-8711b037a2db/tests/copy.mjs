// skill/ is a copy of the package of texts named in the manifest (`content`), as it was when this version of the app came
// out: a home whose gateway brings no texts, or has not brought them yet, tells the same stories. The texts are changed in
// their own package, never here.
//
//   node tests/copy.mjs            takes the package's content/ into skill/ and writes skill/copy.json
//   node tests/copy.mjs --check    says whether skill/ is what it says it is
//
// In an installed app only this copy is there; the package lies beside the app in the repository of the catalog.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const COPY = join(APP, 'skill');
const NOTE = 'copy.json';
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** One sum over the names and the bytes of every file of a folder. */
export function sumOf(dir) {
    const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((one) => one.isFile()).map((one) => join(one.parentPath, one.name));
    const named = files.map((file) => [file.slice(dir.length + 1).split('\\').join('/'), file]).filter(([name]) => name !== NOTE);
    const hash = createHash('sha256');
    for (const [name, file] of named.sort(([a], [b]) => (a < b ? -1 : 1))) hash.update(`${name}\0`).update(readFileSync(file)).update('\0');
    return hash.digest('hex');
}

/** The package of texts beside the app: `{ dir, id, version }`; null where the app stands alone. */
export function source() {
    const { id } = json(join(APP, 'manifest.json')).content;
    const dir = join(APP, '..', id);
    return existsSync(join(dir, 'manifest.json')) ? { dir: join(dir, 'content'), id, version: json(join(dir, 'manifest.json')).version } : null;
}

/** What is wrong with the copy, in words; an empty list: nothing. */
export function problems() {
    const out = [];
    const { id, version, sha256 } = json(join(COPY, NOTE));
    if (sumOf(COPY) !== sha256) out.push('skill/ was changed by hand: change content/ of the package of texts and run node tests/copy.mjs');
    if (id !== json(join(APP, 'manifest.json')).content.id) out.push('skill/copy.json names another package than the manifest');
    const from = source();
    if (from?.version === version && sumOf(from.dir) !== sha256) out.push(`the texts have changed and are still ${version}: give their package a new version, then run node tests/copy.mjs`);
    return out;
}

function take() {
    const from = source();
    if (!from) throw new Error('the package of texts does not lie beside the app');
    rmSync(COPY, { recursive: true, force: true });
    cpSync(from.dir, COPY, { recursive: true });
    const about = 'A copy of the package of texts, made by tests/copy.mjs. Change the texts there, not here.';
    writeFileSync(join(COPY, NOTE), `${JSON.stringify({ about, id: from.id, version: from.version, sha256: sumOf(COPY) }, null, 2)}\n`);
    console.log(`skill/ is ${from.id} ${from.version}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    if (!process.argv.includes('--check')) take();
    const wrong = problems();
    for (const one of wrong) console.error(one);
    process.exitCode = wrong.length ? 1 : 0;
}
