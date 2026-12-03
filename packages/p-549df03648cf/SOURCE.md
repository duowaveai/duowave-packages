# Source of the engine in this package

`engine/forma.wasm` and `engine/forma.mjs` are **forma** by wrong-nebula, licensed GPL-3.0-or-later (the full text is
in `LICENSE`). This package as a whole is therefore GPL-3.0-or-later too; the rest of it (`server.mjs`, `models.mjs`,
`units.mjs`, `blender.mjs`, `host.mjs`, `panel.js`, `recipes.md`, `tools/`, `tests/`) is ours and comes under the same
licence.

| | |
|---|---|
| Repository | https://github.com/wrong-nebula/forma |
| Version | 0.4.2 |
| Commit | `2d6fa78` («chore: switch license to GPL-3.0-or-later and release v0.4.2») |
| `engine/forma.wasm` | built by us from that commit, unchanged source; SHA-256 `66fd6967057b6a84482b23ee6b4cdac0b243c65c5e4ef64abb34603f4b733e1a` |
| `engine/forma.mjs` | the repository's `lib/index.mjs` at that commit, unchanged; SHA-256 `b8f5b081f56b473bd539d87243eb0f0b856455061175d4b2ff8ef8a6aeb1b21e` |

Build, exactly as `tools/update.sh` does it (we built with rustc 1.99.1, target `wasm32-unknown-unknown`; another rustc gives other bytes of the same code):

```sh
git clone https://github.com/wrong-nebula/forma && cd forma && git checkout 2d6fa78
RUSTFLAGS="--remap-path-prefix=$HOME=/home" cargo build --locked --profile wasm-release \
  --target wasm32-unknown-unknown -p forma-wasm
# → target/wasm32-unknown-unknown/wasm-release/forma_wasm.wasm
```

The module is instantiated with no imports at all (`WebAssembly.instantiate(bytes, {})`): it cannot read files or
reach the network. Everything it gets and gives passes through `server.mjs`.
