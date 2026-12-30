# Bundled FFmpeg for LocalKit Audio / Video

These files are served from this folder. LocalKit does not load FFmpeg or any other runtime asset from a CDN.

## Layout

| Path | What it is | License |
| --- | --- | --- |
| `index.js`, `classes.js`, `const.js`, `errors.js`, `types.js`, `utils.js`, `worker.js` | `@ffmpeg/ffmpeg` 0.13.0 ESM wrapper and worker, used for both cores | MIT — see `LICENSE-ffmpeg-wrapper.txt` |
| `ffmpeg-core.js`, `ffmpeg-core.wasm` | Default single-thread FFmpeg core (~37 MB wasm) | FFmpeg core: GPL-2.0-or-later; build project MIT — see notes below |
| `hevc/ffmpeg-core.js`, `hevc/ffmpeg-core.wasm` | HEVC single-thread core (~41 MB wasm) with `libx265` | AGPL-3.0-or-later — see `hevc/LICENSE` and `hevc/NOTICE` |
| `LICENSE-av-converter.txt` | License for the CrypticSignal/av-converter project | MIT |
| `LICENSE-ffmpeg-wrapper.txt` | License for the ffmpeg.wasm wrapper | MIT |
| `patches/` | Build patches kept for provenance (not loaded at runtime) | See patch headers |

## Default core

- **Source:** FFmpeg WebAssembly core from [CrypticSignal/av-converter](https://github.com/CrypticSignal/av-converter), using its patched single-thread core. The patches in `patches/` add AV1 encoding support (libaom, SVT-AV1) to the project's core build. The copy shipped here is built with libaom AV1, H.264, VP9, Opus, Vorbis, MP3, WMA, FLAC, ALAC, AIFF, AAC, libass, libdav1d, libzimg, and filters, and has no `libx265`.
- **Why single-thread:** it works without cross-origin isolation, so LocalKit does not need COOP/COEP headers or shared `SharedArrayBuffer` memory.
- **License:** the av-converter project is MIT (`LICENSE-av-converter.txt`). The FFmpeg core binary is built with `--enable-gpl` and includes GPL-compatible libraries such as x264 and LAME. The FFmpeg project states that such a build is effectively GPL-2.0-or-later; see <https://ffmpeg.org/legal.html>. The corresponding FFmpeg source is available from <https://ffmpeg.org> and the av-converter build scripts.
- **Opus note:** this core uses the patched av-converter build noted in the project history for Opus encoder compatibility.

## HEVC core (`hevc/`)

- **Source:** `@project516/ffmpeg-wasm-core` 0.23.1 from [Project516/ffmpeg.wasm](https://github.com/Project516/ffmpeg.wasm), FFmpeg n9.1, single-thread build with `libx265`.
- **Why a second core:** the default core has no `libx265`. LocalKit loads this core only for HEVC output and then reloads the default core when a non-HEVC job needs it. Switching terminates the current FFmpeg worker.
- **Required options:** HEVC jobs pass `-x265-params pools=none:frame-threads=1:log-level=error` because the core runs single-threaded. `js/av/command.js` adds these options.
- **License:** AGPL-3.0-or-later. The full license is in `hevc/LICENSE`; third-party notices and upstream source details are in `hevc/NOTICE`.

## Wrapper

The `@ffmpeg/ffmpeg` 0.13.0 ESM build (`index.js` through `worker.js`) drives both cores. Its MIT license is in `LICENSE-ffmpeg-wrapper.txt`. The wrapper's `load({ coreURL, wasmURL })` is given local URLs by `js/av/engine.js`.

## Offline caching

- `sw.js` pre-caches the wrapper and both core JavaScript files as part of `SHELL_FILES`.
- The two wasm files are **not** in the install pre-cache list, because together they are about 78 MB. The service worker caches them on first use through its normal same-origin fetch handler.
- After one online conversion with the default core, that engine works offline. The HEVC engine works offline after one online HEVC job has cached it. Offline use is always limited to engines already fetched in that browser profile.

## If you redistribute LocalKit

Keep these license files and the `hevc/NOTICE` file with the bundled files. In particular, the HEVC core is AGPL-3.0-or-later, which has source-availability obligations when you distribute the app. This folder's README is a provenance note, not legal advice.
