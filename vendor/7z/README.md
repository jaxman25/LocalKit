# 7-Zip WASM (7z-wasm)

Vendored for local `.7z` listing and extraction in Archive (Zip / 7z).

- Package: `7z-wasm@1.2.0` (https://github.com/use-strict/7z-wasm)
- 7-Zip version: 24.09 (LE), 32-bit ILP32
- Files: `7zz.es6.js`, `7zz.wasm`, `License.txt`, `unRarLicense.txt`
- License: GNU LGPL + unRAR restriction for `7zz.*` (see `License.txt` and `unRarLicense.txt`)

`7zz.es6.js` is loaded on first use and `7zz.wasm` is cached by the service worker.
ZIP packing, ZIP reading, SHA-256, and path-safety checks are LocalKit's own code.
