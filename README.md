# LocalKit

**A private, local-first workspace for images, audio, video, PDFs, and everyday files that runs entirely in your browser.**

LocalKit converts images, converts and edits audio and video with bundled FFmpeg, organizes and edits PDFs, renames batches, finds duplicate files by content, checks SHA-256 hashes, and packs or extracts ZIP and 7z archives. It also saves typed presets for Image, Audio, Video, PDF, and Files & Utilities, groups multi-file outputs with a local ZIP download, and inspects image metadata without uploading anything. Files are read, decoded, converted, and downloaded inside the browser tab. There is no server, no account, no telemetry, and no daily limit.

![Status](https://img.shields.io/badge/status-v0.9.1%20preview-1A1A1A)
![Platform](https://img.shields.io/badge/platform-web%20%2F%20offline%20PWA-333333)
![Dependencies](https://img.shields.io/badge/runtime%20dependencies-none-1A1A1A)
![FFmpeg](https://img.shields.io/badge/FFmpeg-bundled%20locally-1A1A1A)

## What you get

- **Fully local processing** — nothing is uploaded. Images use `createImageBitmap`, `<canvas>`, and `canvas.toBlob`. Audio and video use FFmpeg WebAssembly hosted from this project's own `vendor/ffmpeg/` folder. PDFs are parsed, edited, protected, compressed, and exported with bundled pdf-lib and pdf.js files in `vendor/pdf/`. Files & Utilities use Web Crypto SHA-256, a built-in ZIP reader/writer, and the 7-Zip WebAssembly module in `vendor/7z/`.
- **Application shell** — a left navigation rail on desktop and a three-item floating bottom tab bar on mobile (**Home**, **Library**, **Settings**), plus a **+ Open tools** pill that opens the **Your tools** directory. Tools open the image converter, the metadata inspector, the audio/video workspace, the PDF Toolkit, the Files & Utilities batch rename, duplicate finder, checksum, or archive workspace, or a monochrome **Coming soon** screen for the four remaining placeholder tools. A **Presets** manager lives inside Settings.
- **PDF Toolkit** — a five-tab local workspace for page editing, merging, splitting, passwords, watermarks, compression, photos-to-PDF, and page image export. See [PDF Toolkit module](#pdf-toolkit-module).
- **Files & Utilities** — four local workspaces for batch renaming, SHA-256 duplicate finding, checksum verification, and ZIP/7z archive creation and extraction. See [Files & Utilities module](#files--utilities-module).
- **Audio / Video workspace** — its own inline queue, options, per-file progress, history, and tools. See [Audio / Video module](#audio--video-module).
- **Queue drawer** — a right-side drawer with stacked pill cards, search, per-file context menus, and real conversion status. It lists image jobs and PDF jobs as PDF queue cards when PDF work is queued. When a Files & Utilities tool is active, the queue sheet and Home empty state use that tool’s copy and action.
- **Grouped multi-file outputs** — when one job or batch makes more than one file (for example 20 PNG pages from a PDF, split PDFs, multi-image conversions, renamed copies, or archive extractions), Library and the Queue drawer collapse it into one compact group card with the source name, **Done**, a summary such as `20 files · 73.6 MB · Export images → PNG`, a white **Download all (.zip)** pill, and a **View files (20)** disclosure that lists each file with its size and a **Download** pill. Single-file outputs keep the standard compact row. The ZIP is built locally in the browser while the button shows zipping progress; nothing is uploaded.
- **Persistent image and PDF queues** — original images, finished outputs, status, and drawer state can survive a reload through IndexedDB. Finished PDF jobs and outputs survive too.
- **Background continuation** — a batch keeps running while you switch views, open settings, close the drawer, or search the queue. The tab must stay open.
- **Typed saved presets** — your own saved presets across Image, Audio, Video, PDF, and Files & Utilities. A preset stores the setup for its category, shows a category badge, and applies by routing to the matching workspace. There are no built-in presets. See [Presets](#presets).
- **Metadata Inspector** — image codec, resolution, HDR indication, bitrate for animated files, file size, and embedded tags read from file headers.
- **Installable offline app** — a web app manifest and service worker cache the app shell, including the vendored 7-Zip WebAssembly module. The 7z engine loads on first use. The two FFmpeg WebAssembly engines are cached on first use. After the first online load, LocalKit opens offline.
- **Free for everyone** — every feature is available with no Pro tier, no upgrade prompts, no daily limits, and no tracking. Every lossless audio and video format is free.
- **Three themes** — Dark (default), Light, and AMOLED.
- **No false progress** — AV progress reflects only real FFmpeg progress events. Skeleton states appear only while thumbnails, metadata, or restored jobs are genuinely loading.
- **Reduced-motion support** — animations, magnetic pull, tilt, and transitions are removed when `prefers-reduced-motion` is set.

### Honest scope of the cross-platform app

LocalKit is an **installable Progressive Web App**, not a native `.exe`, `.dmg`, or Android APK. It runs in current browsers on Windows, macOS, Linux, and Android, and it can be installed to its own window from a supported browser over HTTPS (or `localhost`). Offline caching and installation need that secure context. LocalKit must be served over HTTP(S): it loads HTML partials and native ES modules at startup, so opening `index.html` directly from disk (`file://`) does not work. Audio and video need a browser with WebAssembly and Web Workers. The FFmpeg builds are single-threaded, so COOP/COEP headers and `SharedArrayBuffer` are not needed.

## Features in detail

### Image conversion

- **Output formats:** WebP, PNG, JPG.
- **Quality control:** adjustable for WebP and JPG. PNG is always lossless and disables the slider.
- **Input formats:** PNG, JPG, WebP, GIF, BMP, AVIF.
- **Batch limits:** up to 40 queued images, each 40 MB or smaller. Extra or unsupported files are skipped with a plain-language notice.
- **Changing settings:** changing format, quality, or preset after a conversion puts affected files back in the queue and removes stale downloads, so a download never uses old settings.
- **Errors and retry:** damaged, oversized, unsupported, or undecodable files get a failed card with a reason while the rest of the batch continues. Failed files can be retried from the card menu or the Convert button.
- **Downloads:** each finished card offers a download link with a filename based on the original name and the new format.

### Audio / Video module

Open **+ Open tools** (the rail button, the floating pill on Home, or the bottom bar on mobile), then pick **Convert Audio** or another audio/video tool. The audio/video workspace has its own drop zone, inline queue, collapsible settings groups, recent history, and Convert button. The same queue card is shown on **Home** as the main list once files are added. The top-bar **Queue** drawer lists image jobs, PDF jobs, and audio/video queue items.

#### Inputs and outputs

- **Input audio/video:** MP4, MOV, MKV, WebM, M4A, WAV, FLAC, MP3, AAC, OGG, OPUS, WMA, MKA, SPX, AMR. Helper files: CUE, SRT, VTT, ASS, SSA.
- **Output audio:** MP3, AAC, M4A, OGG, OPUS, WMA, FLAC, WAV, ALAC (in M4A), AIFF.
- **Output video:** MP4, MKV, WebM, MOV.
- **Lossless formats:** FLAC, WAV, ALAC, and AIFF are always free. They show **Lossless** and hide bitrate controls.
- **Size limits in the UI:** up to 24 media files, 60 total jobs including CUE track jobs, and 300 MB per file. Unsupported, oversized, or overflowing files are skipped with a toast.

#### Audio options

- **Bitrate mode:** CBR, VBR, and ABR where the encoder supports them. MP3 supports all three. Native AAC (AAC/M4A) supports VBR (`-q:a`) and uses `-b:a` for both CBR and ABR. OGG (Vorbis) offers VBR and ABR only. Opus offers VBR, CBR, and ABR. WMA is CBR only.
- **Audio bitrate:** 96, 128, 160, 192, 256, or 320 kbps. For VBR, the selected target maps to the encoder's quality scale.
- **Sample rate:** Auto, 22.05 kHz, 32 kHz, 44.1 kHz, 48 kHz, or 96 kHz, limited by format (MP3, Opus, and WMA top out at 48 kHz; the other formats allow 96 kHz). Auto keeps the source rate unless a filter resamples it; loudness normalization, for example, can raise the output rate to 192 kHz.
- **Channels:** Auto, Mono, Stereo, 5.1. MP3 and WMA disable 5.1 in this build. 5.1 sets six output channels with FFmpeg; from a stereo source this is an upmix, not a true surround mix.
- **Loudness normalization:** Off, -14, -16, -18, or -23 LUFS, using FFmpeg `loudnorm`.
- **Volume balance:** Off, Gentle, or Strong, using `dynaudnorm`.
- **Equalizer presets:** Flat, Bass boost, Vocal boost, Treble boost, Podcast. Filters run before loudness.

#### Video options

| Container | Allowed codecs |
| --- | --- |
| MP4 | H.264, HEVC, AV1 |
| MKV | H.264, HEVC, AV1 |
| WebM | AV1, VP9 |
| MOV | H.264, HEVC, AV1 |

- **Compression presets:** Small (up to 720p, about 1.5 Mbps), Medium (up to 1080p, about 4 Mbps), Large (up to 4K, about 8 Mbps), Custom, and Copy.
- **Custom preset:** video bitrate slider from 0.5 to 20 Mbps and a maximum height choice (Original, 2160p, 1440p, 1080p, 720p, 480p). Scaling never enlarges an input; it only fits within the chosen bounds and keeps even dimensions.
- **Copy preset:** stream copy. The video is not re-encoded. Crop, stabilize, and subtitle burn are unavailable and return a clear error.
- **Estimated size:** duration × video and audio bitrate for the files in the queue. Copy uses the source video size as its estimate. Estimates exclude CUE track jobs and lossless audio has no numeric estimate. The estimate is approximate.
- **Video tools:** crop (`width:height:x:y`, even dimensions required), stabilize (`deshake`), burn-in subtitles from a selected external subtitle file, and merge.
- **Merge queued files:** appears in Video tools when a video output format is selected. It joins queued media files in queue order into the selected container with stream copy and no re-encode. Inputs must share codec and stream parameters; incompatible files fail with an FFmpeg error. Source jobs stay in the queue.

#### HDR handling

- Detection comes from FFmpeg's probe log color fields (`smpte2084`, `arib-std-b67`, HDR10+ / dynamic HDR text, and Dolby Vision tags). It is best-effort and shown as a queue-card tag such as HDR10, HLG, HDR10+, or Dolby Vision.
- **Copy preset and Merge** copy the video bitstream without re-encoding, so HDR10, HLG, and any HDR10+ dynamic metadata already in the stream stay intact.
- **HEVC, AV1, and VP9 re-encodes** on an HDR input write 10-bit (`yuv420p10le`) video with BT.2020 primaries, the detected transfer function (PQ or HLG), and BT.2020 non-constant luminance matrix tags.
- **Not guaranteed:** HDR10+ dynamic metadata on a re-encode. It is not generated or carried through the HEVC/AV1 encoders in this build. There is no separate mastering-display side-data extraction, and Dolby Vision is not handled beyond detection and stream copy.

#### CUE splitting, subtitles, GIF, and split tasks

- **CUE splitting:** add a `.cue` sheet and its FLAC or WAV source together. The CUE `FILE` name or the audio basename is paired with the queued source. The source card is hidden and replaced by one track job per CUE track (`INDEX 01` entries). FLAC sources produce FLAC tracks; WAV sources produce 16-bit PCM WAV tracks. Track titles become filenames. Each CUE can add up to 30 tracks. The source audio file is never modified. Removing all tracks shows the source again.
- **Task selector:** Convert, Clip to GIF, Split by time, and Extract subtitles. The CUE track jobs are fixed operations and always run as their split format, independent of the current format selector.
- **Clip to GIF:** start time, length, frame rate, and width. It makes one animated GIF per queued video and ignores format, codec, and audio settings. It fails clearly for audio-only files.
- **Split by time:** segment length in seconds (2 to 3600). It cuts with stream copy and no re-encode. Cuts land on keyframes. Each part keeps the source container and extension and is named `<base>_part001.<ext>`, and so on. The selected output format is ignored.
- **Extract subtitles:** saves the first embedded subtitle stream of each queued video as an SRT file with `subrip`. Files without subtitles show an error.
- **Burn in subtitles:** uses a subtitle file you add (SRT, VTT, ASS, SSA) and select in Video tools. Embedded subtitle streams are not auto-selected. Burning is re-encoding only and is not available with Copy.

#### Queue, progress, cancel, and history

- Each card starts with static skeleton placeholders for metadata and video thumbnails. Once FFmpeg probing finishes, it shows codec, dimensions, duration, an HDR tag when detected, and a captured video frame thumbnail; audio cards use an audio icon.
- Jobs run one at a time in the tab. Switching views or opening settings does not stop the batch.
- Progress comes from FFmpeg progress events. The primary button morphs from **Convert** into a progress display with the active filename, percentage, and a `#6B6B6B` track with a `#FFFFFF` fill. It reverts to idle when the batch finishes or the active job is cancelled.
- **Cancel:** a queued card is marked Cancelled immediately. Cancelling the active job terminates the FFmpeg worker, marks the job Cancelled, and lets the remaining queued jobs continue (the next job reloads the engine). **Retry** re-queues a failed or cancelled job. **Remove** deletes a card; **Clear finished** removes done, failed, and cancelled cards; **Hold to clear queue** (about 0.65 s) clears the whole AV queue, CUE sheets, and subtitle selections.
- **History:** the last 8 finished, cancelled, or failed AV jobs are stored in `localStorage` as text records (source name, output name, format, bytes, status, time). No files are stored there. AV queue jobs, outputs, and AV settings are not restored after a reload; outputs are temporary blob links for the current tab.

### PDF Toolkit module

Open **+ Open tools → PDF Toolkit**. The workspace has a back button, the **PDF Toolkit** title, the subtitle “Merge, split, compress, protect, and export PDFs locally.”, and five segmented tabs with Tab Pill Glide: **Pages**, **Merge**, **Split**, **Security**, **Extras**. Drop one or more PDFs onto the shared drop zone; files stay on this device and are limited to 40 MB each.

- **Pages** — per-page thumbnails render from real PDF pages and are grayscaled to stay in the locked palette. Each page is a `#1A1A1A` pill card with a `#6B6B6B` drag handle, page-size tags, and an origin-aware menu. The active page has a `#FFFFFF` outline. Selecting pages turns them `#D9D9D9` with `#0B0B0B` text. Rotate selected pages 90° left, 90° right, or 180°; extract selected pages into a new PDF; reorder pages by dragging a handle; and delete selected pages or one page from its menu by holding to confirm. The primary **Save edited PDF** action writes the kept pages with their rotation in the chosen order.
- **Merge** — every loaded PDF appears once with a drag handle and a page-range field such as `1-3, 5`. Drag documents into the order you want and pick pages for each one. **Merge PDFs** combines them into a single PDF named after the first document (`<name>-merged.pdf`).
- **Split** — pick an active document and either custom page ranges (one output per comma-separated range, named `<name>-part-N.pdf`) or **One PDF per page** (`<name>-page-01.pdf`, and so on). The output name preview updates as you type. Empty or invalid ranges disable the CTA with a plain-language note.
- **Security** — **Add password** uses AES-256 encryption. **Remove password** loads the active encrypted PDF with its current password, copies the pages into a plain PDF, and requires holding the primary button for about 0.65 s; a quick click does nothing. **Watermark** adds real text to every page using Helvetica-Bold with an adjustable opacity from 5% to 60% and center, corner, or tiled placement. **Compress** rasterizes pages to JPEG at the chosen quality level; text PDFs can grow while scanned and image PDFs usually get smaller.
- **Extras** — **Photos to PDF** accepts PNG, JPG, WebP, GIF, BMP, and AVIF images, lets you drag rows to set page order, and builds one page per image on A4, Letter, or Auto page size under a maximum output-size limit. **Export pages** writes each chosen page of a PDF as a separate PNG or JPG file, with an optional page-range field.
- **Queue, history, and output** — finished and failed PDF jobs appear in the workspace History and as PDF queue cards on Home and in the Queue drawer. The top-bar counter counts PDF jobs with image and AV jobs. Single outputs appear in Library with a Download pill; multi-file jobs such as **Export pages** or **Split** group into one card with **Download all (.zip)** and a **View files (N)** list. Output links live until the tab closes. With **Keep queue after reload** on, finished and failed PDF jobs and their outputs are saved in IndexedDB and restored after reload; the loaded PDF workspace, page selections, and in-progress PDF jobs are not restored. **Clear local data** removes stored and in-memory PDF jobs and workspace files.
- **Local libraries** — pdf-lib (`@cantoo/pdf-lib` 2.11.1) and pdf.js 4.10.38 are vendored under `vendor/pdf/`. They load only when the PDF workspace needs them, not at app boot.

### Files & Utilities module

Open **+ Open tools → Batch Rename**, **Duplicate Finder**, **Checksum (SHA-256)**, or **Archive (Zip / 7z)**. All four share the Utilities workspace: a back button, the tool title and subtitle, rounded cards on `#0B0B0B`, per-tool action bar, and a shared History card. Files stay in the tab and are limited to 40 files and 40 MB per file. Utilities run immediately; they do not add jobs to the queue, so the top-bar Queue counter stays accurate. Outputs and history are in memory until the tab closes, and outputs appear in Library with Download pills. Multi-file batches, such as renamed copies and extracted archive files, group into one Library card with **Download all (.zip)**. **Settings → Clear local data** clears utility outputs and history. Because a browser tab cannot rename, recycle, or write files on disk, each tool states plainly what it creates: downloadable copies.

- **Batch Rename** — drop files or a folder (or use the file/folder pickers). Set a prefix, suffix, find/replace text, and optional sequential numbering (`001`, `002`, `003`… after the suffix); keep or drop file extensions; convert the composed name to lowercase or uppercase; trim leading/trailing spaces. Switches use Toggle Squash. The live **Original name → New name** preview lists each result and its Changed/Unchanged status, with a Search Expand filter on the table and an origin-aware row menu when a row needs to be left out. **Apply rename** downloads each file as a renamed copy and adds the outputs to Library; **Undo** removes that batch’s outputs and history entry. If a new name collides with another file in the batch or an existing name, the primary action changes to **Hold to confirm overwrite** before anything is applied.
- **Duplicate Finder** — drop files or a folder and choose **Find duplicates**. Files are grouped by byte size first, then compared by SHA-256 content using Web Crypto. Skeleton rows appear while hashing and hand off to the grouped table: alternating `#0B0B0B`/`#1A1A1A` rows with `#D9D9D9` text, name, path, size, short hash, and a Keep/Remove pill choice per row. Each group keeps at least one copy: the last kept row cannot be switched to Remove. The reclaimed-space summary updates live from the rows marked Remove. A search filter hides non-matching rows, and the row `…` menu offers Keep or Remove. **Hold to remove selected** (about 0.65 s) removes the marked rows from the scan and History records the reclaimed total. Browsers cannot send files to the OS recycle bin, so removal is from the scan and Library-facing results only; original files stay untouched.
- **Checksum (SHA-256)** — drop one or more files. A batch list shows real SHA-256 hashes computed locally, with a skeleton-to-content handoff while rows are hashing. Every full hash appears in monospace `#D9D9D9` on a `#0B0B0B` field with a **Copy** button and a copy toast. An expected-hash field compares against the computed results: a `#333333` banner shows a white **Match** or **Mismatch** badge with a plain-language result line (for example “Matches hash.txt.” or “No computed hash matches this value.”), ignoring surrounding whitespace and letter case. Search Expand filters the hash table, and an origin-aware row menu offers Copy. The batch can be re-run, and the batch output is recorded in Library.
- **Archive (Zip / 7z)** — accept a folder or files to pack, or `.zip` / `.7z` archives to inspect and extract. **Pack**: name the archive, keep or drop folder paths, review the file list, and **Create ZIP**. The CTA morphs into Button → Progress with real per-file ZIP progress and a live percentage; ZIP entries use deflate-raw when it makes a file smaller, otherwise store. Finished archives download as a single `.zip` and appear in Library. **Extract**: after choosing a ZIP or 7z file, **Archive contents** lists every entry, its size, and a **Safe** or **Unsafe path** check before extraction. Entries with `../`, an absolute/drive path, NUL, or any path that could escape the target folder are flagged. Any unsafe archive is blocked with the clear **Archive rejected** error card (“nothing was extracted”) and the primary action becomes **Hold to reject unsafe archive**; nothing is written or downloaded. Safe archives extract with **Extract N files**; each file downloads separately and appears in Library, with an option to join folder names as `folder-file.txt` because browsers cannot write into folders. 7z listing and extraction use vendored 7z-wasm 1.2.0 (`l -slt` and MEMFS), loaded on first use. Search Expand filters the archive contents table, and archive switches use Toggle Squash.
- **Shared UI details** — the utilities footer states the current limits and the browser boundary in plain language; mobile tables become labeled cards at ≤560 px with zero horizontal overflow. Origin-aware menus, Search Expand, Skeleton Handoff, Toggle Squash, and Hold to Confirm follow the same reduced-motion-safe rules as the rest of the app.

### Presets

- Presets are typed by category: `image`, `audio`, `video`, `pdf`, and `utility`. All presets are user-saved; there are no built-in presets.
- Every working workspace has a **Save as preset** button in its header: Convert Image, Audio / Video, PDF Toolkit, and Files & Utilities. It opens a small dialog with the category badge, a plain-language setup summary, and a name field (up to 32 characters). The setup is captured when the dialog opens.
- What each category stores:
  - **Image** — output format and quality.
  - **Audio / Video** — the active task, format, codec or output preset, resolution, bitrate, audio settings, trim/effect options, and related switches. Subtitle file selections and burn-in runtime choices are not stored.
  - **PDF** — active tab and merge, split, compress, watermark, security, and extras options. Passwords are never stored; applying a PDF preset clears password fields.
  - **Files & Utilities** — Batch Rename options, Archive keep-paths and mode, the Checksum expected value, or the Duplicate Finder tool.
- Saved presets are stored in `localStorage` under `localkit-presets-v2`. Legacy `localkit-presets-v1` custom image presets migrate on first load. Saved image presets also appear in the Convert Image quick chips; the quick-presets row stays hidden when there are no saved image presets.
- **Settings → Presets** shows **Saved presets** grouped by category with a badge (`IMAGE`, `AUDIO`, `VIDEO`, `PDF`, `UTILITY`). Its summary counts only saved presets, for example `5 saved presets` or `0 saved presets`. The **Current setup** card reflects the last active working workspace and includes a **Tool setup** selector to preview or choose another workspace. A preset that matches the current setup is marked **In use**.
- **Apply preset** routes to the correct workspace and applies the settings with a toast such as `Applying "MP3 mobile" preset in Audio / Video…`. Presets do not start a conversion or other operation.
- Deleting a saved preset requires holding its **Hold to delete** control.
- **Clear local data** removes all saved presets, with no built-in presets returning. With no saved presets, the page shows exactly: `No saved presets yet. Save one from any tool.`

### Metadata Inspector

The Inspector reads the image files in the image queue. Selecting a file shows codec, resolution, an HDR indication from header fields, animation bitrate where relevant, file size, the next output target, and up to 10 embedded tags. Parsing is best-effort and local from PNG, JPEG/EXIF, WebP, GIF, BMP, and AVIF/ISO BMFF headers. Missing fields show `—` or `Unknown` instead of an invented value. It does not inspect the audio/video queue.

### Image queue drawer and search

- Open the drawer from the **Queue** button in the top bar. On desktop it slides in from the right; on mobile it fills the screen with an 8 px inset.
- The search control expands inline on click or focus. Typing filters cards by filename, format, status, error, output name, codec, HDR label, dimensions, and tag names and values. Search collapses and clears on blur; `Escape` collapses it and returns focus to the search button. It never expands automatically on page load.
- Each card has an origin-aware menu with only the actions that apply: **Inspect**, **Download** when finished, **Retry** when failed, and **Remove**.
- Clearing the whole queue requires holding **Hold to clear** for about 0.65 s. A quick click does nothing.
- The queue count stays visible in the top bar and on the mobile queue button. While an image batch is converting, the trigger shows a real progress fill.

### Persistence and background continuation

Two settings control the convenience features:

- **Keep queue after reload** — stores the image queue in IndexedDB (`localkit-db`, store `jobs`): the original file, output blob for finished files, status, error text, and creation time. On reload, thumbnails are regenerated, metadata is read again, and outputs are restored as blob links. Finished and failed PDF jobs and their output blobs are stored in the `pdfJobs` store and restored as PDF queue cards and Library files. Turning this off clears stored image and PDF jobs immediately.
- **Open queue after adding files** — opens the image queue drawer when files are added. Turn it off to stay on the current view.

What **background continuation** means here:

- An image conversion batch runs file by file in the page. You can switch views, open and close settings, open or close the drawer, search the queue, and remove items while it continues.
- An AV batch also keeps running while you switch views or open the image drawer, because the AV workspace and its runner stay in memory. Leaving the Audio / Video view does not cancel jobs.
- A PDF job keeps running while you switch views, because the PDF workspace and its runner stay in memory. Leaving the PDF Toolkit does not cancel the active job.
- Finished image work is saved as it completes if **Keep queue after reload** is on. Finished and failed PDF jobs are saved with their outputs; AV history is saved as text, but AV outputs and queued AV jobs are not persisted. Reload or closing the tab discards AV jobs and in-progress PDF jobs.
- It does **not** mean native OS background execution. If the tab or installed app window is closed, reloaded mid-conversion, or suspended by the operating system, an in-progress batch stops. Unfinished image jobs restored from storage return as **Queued**, not resumed automatically.

### Themes and fixed dark surfaces

- **Dark** uses a `#0B0B0B` canvas with `#1A1A1A` cards.
- **Light** uses a `#D9D9D9` canvas with white cards and dark ink.
- **AMOLED** uses a true `#000000` canvas with `#1A1A1A` cards.
- The navigation rail, bottom tab bar, queue drawer, and context menu keep their fixed dark reference look in every theme.
- In Light mode, upload drop zones use a 2px dashed `#6B6B6B` border so they stay clear against the `#D9D9D9` canvas.

## Quick start

No build step and no package install are needed. Serve the folder over HTTP(S); opening `index.html` from disk does not work because the browser fetches HTML partials and JavaScript modules at startup.

### Windows: start with the batch file

Double-click `start-localkit.bat` in the project folder. It starts a local server, opens your default browser, and serves LocalKit at <http://localhost:8080> by default. Keep its window open while you use LocalKit. Press `Ctrl+C` in that window, or close it, to stop the server.

If LocalKit is already running on port 8080, the launcher opens that copy instead of starting a second server. If another program uses the port, it starts on the next free port (up to 10 higher) and prints the address. To choose a starting port, run the file from a terminal with a port number: `start-localkit.bat 9000`.

The launcher uses Python (`py` or `python`) when it is installed. If Python is missing, it uses Node.js (`npx serve`). If neither is installed, it shows a message and waits for a key press.

### Start from a terminal

1. Clone the repository:

   ```bash
   git clone https://github.com/jaxman25/LocalKit.git
   cd LocalKit
   ```

2. Serve the folder over local HTTP:

   ```bash
   # Python 3
   python -m http.server 8080
   ```

   Then open <http://localhost:8080>. Use HTTPS or `localhost` for the service worker, offline cache, and install prompt.

## Install as an app

1. Serve LocalKit over HTTPS or `localhost` and open it in a supported browser. On Windows, `start-localkit.bat` does this for you.
2. Use the browser's install control (for example, the install icon in the address bar in Chrome or Edge) or the **Install app** button in **Settings → General** when the browser offers an install prompt.
3. On Android Chrome, choose **Install app** or **Add to Home screen**.
4. After installation, launch LocalKit from the app icon. The shell, including the FFmpeg wrapper and both core JavaScript files, is cached, so the workspace opens offline.

The app shell cache is versioned in `sw.js`. Its `SHELL_FILES` list names 96 files needed offline: the shell, styles, HTML partials, JavaScript modules, manifest, icons, PDF libraries, FFmpeg wrapper, and both FFmpeg core JavaScript files. When you add, rename, or remove any of those files, update `SHELL_FILES` and bump `CACHE_NAME` so installed copies pick up the new files. The two FFmpeg wasm engines (`ffmpeg-core.wasm` about 37 MB and `hevc/ffmpeg-core.wasm` about 41 MB) are not pre-cached at install time; the service worker caches them on first use. That keeps first load small, but it means the default engine works offline only after one online audio/video job, and HEVC output works offline only after one online HEVC job. Image queue files and outputs and finished PDF jobs are stored separately in IndexedDB.

## How to use

### Images

1. Open **+ Open tools**, then pick **Convert Image**.
2. Drag images onto the Convert drop zone, or press **Choose images**.
3. Pick an output format: **WebP**, **PNG**, or **JPG**. Use a quick preset chip if one fits.
4. For WebP or JPG, set the quality slider. PNG shows **Lossless** and ignores the slider.
5. Open the **Queue** drawer from the top bar to review files, search, inspect, or remove items.
6. Press **Convert** on the Convert Image screen or inside the drawer.
7. Download each finished file from its card, or use the card menu's **Download** action. Finished files also show in **Library**.
8. Use **Edit Metadata** or **Media info** in Tools to read codec, resolution, HDR, bitrate, and embedded tags.
9. Manage presets under **Settings → General → Presets**. Delete a custom preset by holding its delete control.

### Audio and video

1. Open **+ Open tools** and pick an audio or video tool, such as **Convert Audio**, **Video to Audio**, **Video to Video**, or **Video to GIF**. The workspace opens with the matching task, format, and settings group.
2. Drop or choose files. Add a CUE sheet with its FLAC or WAV source, or subtitle files for burning, in the same step or later.
3. Wait for the skeletons to hand off to metadata and thumbnails. Check the card target and the estimated size.
4. Open the collapsible **Format & task**, **Video**, **Audio**, **Sound polish**, and **Video tools** groups as needed. Only the relevant groups show. Pick a task: **Convert**, **Clip to GIF**, **Split by time**, or **Extract subtitles**.
5. For Convert, choose an audio or video output format and set bitrate mode, bitrate, sample rate, channels, loudness, balance, equalizer, codec, video preset, crop, stabilize, or subtitle burn as needed.
6. Press **Convert files** (or the task-specific button). The button becomes a live progress display; each card also shows its own progress. Cancel one job from its card if needed.
7. Download each result from its card. For multi-part outputs such as CUE tracks or split segments, each part has its own download link. Finished outputs also show in **Library**.
8. Use **Merge queued files (no re-encode)** in Video tools to join two or more queued media files in queue order.
9. Review recent jobs under **History**. Finished jobs stay downloadable until you clear them or close the tab.

## Storage and privacy

LocalKit has no backend and no analytics. It makes no requests to third-party services at runtime and loads no third-party fonts or scripts. The FFmpeg files live in `vendor/ffmpeg/`, and the 7-Zip files live in `vendor/7z/` in this repository.

Data stored in the browser:

| Storage | Key / database | Contents |
| --- | --- | --- |
| `localStorage` | `localkit-theme` | Selected theme |
| `localStorage` | `localkit-settings-v1` | Image format, quality, persistence toggle, auto-open toggle |
| `localStorage` | `localkit-presets-v2` | Typed custom presets for Image, Audio, Video, PDF, and Files & Utilities. Legacy `localkit-presets-v1` image presets migrate on first load. |
| `localStorage` | `localkit-queue-open-v1` | Whether the queue drawer was open |
| `localStorage` | `localkit-av-history-v1` | Last 8 AV history records: status, names, format label, output bytes, operation, time. No files or AV settings. |
| IndexedDB | `localkit-db` → `jobs` | Queued images and finished image outputs, when **Keep queue after reload** is on |
| IndexedDB | `localkit-db` → `pdfJobs` | Finished and failed PDF jobs and their output blobs, when **Keep queue after reload** is on |
| Cache Storage | `localkit-shell-v0.9.1` | 107 shell files (including the vendored 7-Zip WebAssembly module) plus same-origin files cached on first use, including the FFmpeg wasm engines. Old `localkit-shell-*` caches are removed when a new one activates. |

- **Settings → Local data → Clear local data** removes saved image queue files, PDF jobs and workspace files, custom presets, preferences, saved logs, the AV queue (including CUE tracks and selected subtitle files), AV history, AV settings, and Files & Utilities outputs, results, and history, and resets the theme to Dark. It requires holding the reset control for about 0.65 s and is disabled while an image, AV, or PDF job is running or while a Files & Utilities operation is processing. Files already downloaded to your device are never touched.
- Files & Utilities results, outputs, and History live only in memory until the tab closes; they are not written to IndexedDB or `localStorage`. A reload clears them.
- Browser storage is best-effort. If IndexedDB is unavailable or quota is exceeded, the image queue and PDF jobs keep working in memory and persistence is skipped. Large queues and cached FFmpeg engines (about 78 MB total) count toward browser storage limits.
- Nothing is uploaded, synced, or shared. Whatever is in the queue is only as private as the browser profile and device you use.

## Design system

LocalKit uses a strict grayscale palette:

| Token | Color | Typical use |
| --- | --- | --- |
| App background | `#0B0B0B` | Dark page backdrop, inset drop zone, queue cards |
| Card / rail / drawer | `#1A1A1A` | Nav rail, bottom tab bar, cards, queue drawer, Settings cards |
| Surface | `#333333` | Inputs, tracks, inactive pills, badges, dividers |
| Muted | `#6B6B6B` | Inactive nav items, borders, disabled states, secondary controls |
| Secondary | `#D9D9D9` | Supporting text, hover fills |
| Primary | `#FFFFFF` | Primary text, active pill, toggle knobs, primary CTA in dark themes |
| AMOLED background | `#000000` | AMOLED page backdrop only |

### Navigation

- **Desktop:** a left rail on `#1A1A1A` with the brand, three rows (Home, Library, Settings), a white **Open tools** button, and an “Every tool is free” note. The main column stays a constrained container so cards never stretch across the full workspace.
- **Mobile:** a floating bottom pill bar on `#1A1A1A`, 300 px wide and centered near the bottom edge, with three icon-and-label tabs: Home, Library, and Settings. Scroll containers keep at least 96 px of bottom padding so content clears the bar.
- The active item is a `#FFFFFF` pill with `#0B0B0B` icon and text. Inactive items are `#6B6B6B`. The pill slides between tabs with **Tab Pill Glide**.
- **Top bar** — a rounded `#1A1A1A` bar (22 px radius on desktop, 20 px on mobile) holds the breadcrumb and the Queue pill, with both vertically centered. On mobile it stays sticky with the brand on the left.
- **Hash routing and first paint** — each view has a hash (`#home`, `#tools`, `#convert`, `#library`, `#settings`, and so on). The router updates the hash on every view change, and boot reads it before the app module runs. All views ship hidden in the HTML, so a hard refresh shows only the requested view. No other view can bleed in on first load, and a refresh keeps the current view.
- **Load errors** — a real failed partial fetch shows one dismissible card at the top of the workspace. The app no longer has a permanent footer error line.

### Shell views (v0.9)

- **Home / Queue** — a centered seal badge (`#1A1A1A` fill, subtle `#333333` ring, white waveform icon) with **Nothing queued** and “Tap Open tools to convert audio or video.” only when the whole queue is empty, plus a floating bottom-right **+ Open tools** pill. The top-bar Queue counter, the Home list, the Queue drawer, and Library read the same queue: audio/video jobs, image jobs, and PDF jobs. As soon as any job is queued, the empty state leaves the layout completely and Home shows the matching cards at the top under the top bar: the audio/video queue card for AV jobs, an **Images** card with the image job cards and an **Open Convert Image** link for image jobs, and a **PDF Toolkit** card with PDF job cards and an **Open PDF Toolkit** link for PDF jobs. When the active tool is PDF Toolkit and the queue is empty, the Home empty copy reads “Add PDFs from the PDF Toolkit.” and the floating pill reads **Open PDF Toolkit** and routes to the toolkit. The empty state returns when the queue reaches 0. On desktop the rail also has an **Open tools** button. When a Files & Utilities tool is active and the queue is empty, Home and the drawer use that tool’s copy, for example Archive shows “Add files from Archive (Zip / 7z).”, “Pack or extract an archive to get started.”, and **Open Archive (Zip / 7z)**.
- **Your tools** — opened by **+ Open tools**. A back icon and **Your tools** title lead a constrained bento grid in a fixed order. **Quick actions** (no header): wide **Convert Audio** hero, then **Video to Audio** and **Convert Image**. **Convert**: Video to Video, Video to GIF, PDF Toolkit, Document Converter, Office ↔ PDF. **Enhance**: Video compressor, Noise reduction, Equalizer, Stabilize video, Ringtone maker, Level volume, Trim & Remove Silence. **EXIF & Metadata**: Edit Metadata, EXIF Metadata Removal, Clean EXIF from folder, wide Media info. **Files & Utilities**: Batch Rename, Duplicate Finder, Checksum (SHA-256), Archive (Zip / 7z), OCR. That is 24 cards: 20 working tools and 4 placeholders (Document Converter, Office ↔ PDF, Trim & Remove Silence, OCR) with a small **Soon** pill. Batch Rename, Duplicate Finder, Checksum, and Archive open live Files & Utilities workspaces with no Soon pill. There are no Pro badges, locks, or upsell banners. On desktop the back icon beside **Your tools** is the only back control. On mobile the tab bar is hidden and the floating **‹ Tools** pill docks bottom-center above the safe area on a soft `#0B0B0B` gradient backdrop, with extra bottom padding so the last cards stay clear. The pill matches the standard secondary pill: flat `#1A1A1A` surface, 1px `#333333` border, 9999px radius, 46 px height, and no drop shadow.
- **Files & Utilities workspace** — each utility card opens the shared `#view-utils` view with its own back button, title, subtitle, panels, action bar, and History card. Utility operations are immediate rather than queued. Outputs feed Library, rename outputs can be undone, and the mode-specific note under the action bar states the browser boundary (downloads instead of in-place disk changes).
- **Coming soon view** — every placeholder card opens one clean monochrome screen: a centered `#1A1A1A` circular badge with a `#333333` ring, a **Soon** pill (`#333333` fill, `#D9D9D9` text), the title (`Document Converter — Coming soon`, and so on), one line of description, and a **‹ Back to tools** button. It has no inputs or fake controls, and its route (`#soon-<tool>`) survives a hard refresh. The **Edit Metadata**, EXIF, and folder-cleanup cards still open the read-only Metadata inspector or the Convert Image workspace; EXIF editing and removal are not built yet.
- **Library** — a centered seal badge with **No converted files** and “Files you convert show up here.” when empty. Completed image, audio/video, PDF, and utility outputs appear as a list with format, size, source, and a **Download** pill while the tab stays open. Jobs or batches with more than one output collapse into a group card with **Download all (.zip)** and a **View files (N)** disclosure; single files keep the compact row.
- **Settings** — a grouped list: **Storage** (Save location), **General** (App language, Notifications, Battery optimization, Presets, Appearance, Keep queue after reload, Open queue after adding files, Install app when offered), **Troubleshooting** (Save logs to a file switch, Share logs), **About** (About LocalKit, Open-source licenses), and **Local data** (Clear local data). Chevron rows expand a short info panel or open a dialog. **Presets** is no longer in the main navigation; it opens as a sub-page of Settings.
- **Sub-pages** — Audio/Video workspace, Convert Image, PDF Toolkit, Metadata, and Presets each start with a back button. Workspace titles follow the chosen tool, for example **Convert Audio**, **Video to Video**, or **PDF Toolkit**.
- **Collapsible AV groups** — the AV “Choose what to make” wall is replaced by native `<details>` groups: **Format & task**, **Video**, **Audio**, **Sound polish**, and **Video tools**. Each summary shows the current value (for example “H.264 · Medium” or “Loudness off · Flat”). **Format & task** stays open, and the matching group opens for the chosen tool. Irrelevant groups are hidden.
- **Overlay focus** — closing the Queue drawer, the context menu, or any dialog returns focus to its trigger before the overlay becomes hidden, and hidden overlays use `inert` so they cannot keep keyboard focus.

### Audio / Video look

- Main AV sections are rounded cards on `#0B0B0B`. Queue jobs are inset pill cards (`#0B0B0B` in Dark) inside the queue card, with metadata, target summary, progress, and actions.
- The AV drop zone has a dashed `#6B6B6B` border and a `#D9D9D9` label in Dark.
- AV pill selectors use `#333333` with `#D9D9D9` text when inactive, and `#FFFFFF` with `#0B0B0B` text when active. Disabled pills are dimmed.
- Progress tracks use `#6B6B6B`; the progress fill is `#FFFFFF` on both job cards and the morphing main button. The button's converting state uses a `#1A1A1A` surface with white text so the bar stays readable.
- The equalizer, loudness, and balance controls use the same pill-selector pattern. Text inputs and selects use rounded 14 px fields.
- The finished CTA (**All N jobs done**, and **All N converted** in the image drawer) is a flat `#1A1A1A` status banner with no button outline, no shadow, and a default cursor.

### Queue drawer and Settings view

- The queue drawer is a right-side `#1A1A1A` surface with stacked pill cards built from the layered `#0B0B0B → #1A1A1A → #333333 → #6B6B6B → #D9D9D9 → #FFFFFF` palette. The top-bar Queue counter counts image jobs, audio/video queue items, and PDF jobs; PDF jobs appear as PDF queue cards with download pills. With only PDF jobs in a PDF context, the footer note reads “N PDF jobs in the queue.” and the action reads **Open PDF Toolkit**; while a PDF job runs it shows **Processing PDF N%**.
- **Context-aware queue sheet** — the header has a **WORKSPACE** eyebrow, **Queue** with an inline count badge, a Search icon, and an X close button. The empty state centers a `#1A1A1A` circular icon badge, **Your queue is empty**, dynamic copy, and a white pill CTA. Copy follows the active tool: Audio/Video gives “Add audio or video from the Convert screen.” / “Convert audio or video to get started.”; Images gives “Add images from the Convert screen.” / “Convert images to get started.”; the PDF Toolkit gives “Add PDFs from the PDF Toolkit.” / “Process PDFs to get started.”; a Files & Utilities tool names itself and its `Go to <tool>` action, for example Archive gives “Add files from Archive (Zip / 7z).” / “Pack or extract an archive to get started.” / **Go to Archive**; the four remaining placeholders name their own tool. A genuinely mixed queue uses the neutral line “Files will appear here, even while you visit other sections.” and a **Go to active tool** action. The empty-state CTA and footer pill route to the active tool (Audio/Video workspace, Convert Image, PDF Toolkit, a Files & Utilities workspace, or the placeholder screen). The footer shows **Add files to start.**, a shield icon with **Stays on this device.**, and the primary pill, which is disabled in flat `#333333` when the queue is empty and active when items exist. With image items in an Image context the pill runs the real image conversion (**Convert N images**, **Converting…**, **All N converted** as a flat banner).
- Settings is a full view with grouped rounded cards on `#1A1A1A`, icon tiles in `#333333`, `#333333` dividers, and `#FFFFFF` toggle knobs. On desktop it is a centered 760 px column.

### Micro-interactions

- **Tab Pill Glide** — the active-tab pill slides with a 200 ms spring-like transform in the shell and in the PDF Toolkit tabs. Only the pill moves; labels change color with it.
- **Toggle Squash** — switches and pill selectors, including the Batch Rename and Archive switches, squash slightly while pressed and settle back on release.
- **Search Expand** — the image queue search, the Utilities table filters, and other inline table searches open when clicked or focused, close on blur or Escape, and never auto-expand on load.
- **Origin-Aware Context Menu** — an image card menu, each PDF page menu, and the Utilities row menu open from their `…` trigger, with transform origin at the matching edge, and stay inside the viewport. They close on an outside pointer press, `Escape`, resize, or wheel/touch move. They open on click only, not on hover, and have no hover chains.
- **Skeleton Handoff** — static skeleton placeholders appear only for real asynchronous work: image thumbnails and metadata, AV metadata and video thumbnails, PDF page thumbnails, restored image queue cards, duplicate scans, checksum hashing, and archive listing/extraction. They hand off to real content once it exists. Skeletons use static gradients, not looping shimmer animations.
- **Button → Progress** — the primary AV CTA, the PDF CTA, and the Archive **Create ZIP** CTA morph in place into a progress display with the active job or file label, a live percentage, and a progress bar. AV progress comes from real FFmpeg progress events; PDF progress comes from the running local PDF job; Archive progress comes from the files as they are read, compressed, and added to the ZIP. Each CTA reverts to idle when its batch completes, or to the Retry state when the active AV job is cancelled. It is not a timer and does not show fake progress.
- **Magnetic Button** — the same AV CTA pulls toward the pointer on desktop hover with a fine pointer. Pull is clamped to at most 6 px (the render cap measures about 5.99 px after rounding). It resets on pointer leave, blur, cancel, disable, touch input, or reduced-motion preference.
- **Velocity Tilt** — queued AV job cards tilt around the X axis during a mouse drag on a card or during page scroll velocity. The cap is ±2.5° and the card settles back to 0° about 90 ms after movement stops. Touch drags and reduced-motion preference do not tilt.

Motion stays within roughly 90–300 ms and uses a spring-like easing curve. Hold-to-confirm is used only for destructive or overwrite/unsafe actions: clearing the AV queue, clearing the image queue, deleting a custom preset, clearing local data, deleting selected PDF pages (or one page from its menu), removing a PDF password, renaming onto an existing name, removing duplicates from a scan, and acknowledging a rejected unsafe archive. Clearing AV history, finished cards, and History use direct buttons.

## Project structure

```text
LocalKit/
├── index.html                  # Minimal shell: head, wrappers, include slots, boot script
├── partials/                   # HTML fragments inserted at startup
│   ├── icons.html
│   ├── rail.html
│   ├── topbar.html
│   ├── bottom-nav.html
│   ├── drawer.html
│   ├── overlays.html
│   ├── components/
│   │   ├── nav-items.html      # Shared by desktop rail and mobile bottom bar
│   │   └── convert-button.html # Primary Convert button on the Convert Image view
│   └── views/
│       ├── home.html           # Home / Queue with empty state, image mount, AV mount, + Open tools pill
│       ├── tools.html          # Your tools bento directory (24 cards)
│       ├── soon.html           # Shared Coming soon placeholder view
│       ├── av.html             # Audio / Video workspace with collapsible groups
│       ├── pdf.html            # PDF Toolkit workspace: tabs, panels, CTA, history, page menu
│       ├── utils.html          # Files & Utilities workspace: four panels, History, menu, hold controls
│       ├── library.html        # Library empty state and converted files list
│       ├── settings.html       # Grouped Settings view with Presets row
│       ├── convert.html
│       ├── inspector.html
│       └── presets.html
├── styles/
│   ├── tokens.css
│   ├── base.css
│   ├── shell.css
│   ├── convert.css
│   ├── av.css                  # AV layout, pills, progress, CTA morph, responsive rules
│   ├── pdf.css                 # PDF Toolkit layout, page cards, docs, previews, queue cards
│   ├── utils.css               # Files & Utilities layout, tables, mobile cards, action bars
│   ├── views.css               # Home, Tools bento, Library, Settings list, AV groups
│   ├── inspector.css
│   ├── outputs.css            # Grouped multi-file output cards, ZIP progress, disclosures
│   ├── presets.css
│   ├── drawer.css
│   ├── overlays.css
│   └── responsive.css
├── js/
│   ├── boot.js                 # Fetches partials, inserts them, then imports main.js
│   ├── main.js                 # Boot, shared renderAll, events, persistence wiring
│   ├── config.js
│   ├── placeholders.js         # Coming soon tool titles, blurbs, icons, queue groups
│   ├── state.js
│   ├── dom.js
│   ├── storage.js
│   ├── pwa.js
│   ├── features/
│   │   ├── converter.js
│   │   ├── av.js               # AV controls, collapsible groups, queue cards, CTA, history UI
│   │   ├── pdf.js              # PDF workspace controller, job runner, history, persistence
│   │   ├── utils.js            # Files & Utilities controller: rename, duplicates, checksum, archive, holds, outputs
│   │   ├── library.js          # Completed outputs list, grouped cards (images, AV, PDF, utility outputs)
│   │   ├── logs.js             # In-tab event log and log file export
│   │   ├── output-bundles.js   # Shared multi-file output groups, local ZIP download, disclosures
│   │   ├── tools.js            # Tool card routing
│   │   ├── inspector.js
│   │   ├── presets.js
│   │   ├── queue-context.js    # Active-tool copy, labels, and routes for the queue sheet
│   │   ├── queue.js
│   │   ├── queue-view.js
│   │   └── settings.js
│   ├── av/
│   │   ├── formats.js          # Formats, presets, options, limits, defaults
│   │   ├── cue.js              # CUE parser
│   │   ├── probe.js            # FFmpeg probe-log metadata parser
│   │   ├── thumb.js            # Browser fallback probe and video thumbnail capture
│   │   ├── command.js          # FFmpeg argument and spec builder, size estimate
│   │   ├── engine.js           # Lazy dual-core FFmpeg manager
│   │   ├── state.js            # AV state and localStorage history
│   │   └── runner.js           # Intake, CUE pairing, probing, queue execution
│   ├── presets/
│   │   └── model.js            # Preset categories, labels, and workspace metadata
│   ├── pdf/
│   │   ├── engine.js           # Local PDF operations using pdf-lib and pdf.js
│   │   ├── ranges.js           # Page-range, filename, and file-type helpers
│   │   └── state.js            # PDF workspace state, settings, docs, images, jobs
│   ├── utils/
│   │   ├── engine.js           # SHA-256, CRC32, ZIP read/write/extract, 7z read/extract, safe-path checks
│   │   └── state.js            # Files & Utilities tool list, metadata, and in-memory state
│   ├── image/
│   │   ├── convert.js
│   │   ├── metadata.js
│   │   └── parsers/
│   │       ├── avif.js
│   │       ├── bmp.js
│   │       ├── gif.js
│   │       ├── jpeg.js
│   │       ├── png.js
│   │       └── webp.js
│   └── ui/
│       ├── context-menu.js
│       ├── dialog.js           # Modal dialog focus return and inert hidden state
│       ├── drawer.js
│       ├── hold.js
│       ├── magnetic.js         # AV CTA magnetic pull
│       ├── navigation.js
│       ├── prepaint.js         # Hash-based initial view before main.js
│       ├── theme.js
│       ├── tilt.js             # Queued AV card velocity tilt
│       └── toast.js
├── vendor/
│   ├── pdf/                    # Vendored pdf-lib ESM + pdf.js module and worker
│   ├── 7z/                     # Vendored 7z-wasm 1.2.0 module, wasm, licenses, README
│   └── ffmpeg/                 # Bundled FFmpeg wrapper, cores, licenses, README
│       ├── index.js, classes.js, const.js, errors.js, types.js, utils.js, worker.js
│       ├── ffmpeg-core.js, ffmpeg-core.wasm          # Default core (H.264, AV1, VP9, audio)
│       ├── hevc/ffmpeg-core.js, hevc/ffmpeg-core.wasm # HEVC core (libx265)
│       ├── LICENSE-ffmpeg-wrapper.txt, LICENSE-av-converter.txt
│       ├── patches/
│       └── README.md            # Provenance, licenses, caching notes
├── sw.js                       # Service worker: explicit SHELL_FILES cache list
├── start-localkit.bat          # Windows launcher: starts the local server and opens the browser
├── manifest.webmanifest        # Installable app metadata and icons
├── icons/
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── icon-maskable-512.png
│   └── apple-touch-icon.png
├── README.md
└── .gitignore
```

There is no framework, bundler, or runtime dependency. HTML partials are plain fragments fetched by `js/boot.js` and inserted into `<template data-include>` slots. Styles are native CSS files linked in cascade order. Scripts are native ES modules loaded without a build step. FFmpeg is vendored locally under `vendor/ffmpeg/`; see [vendor/ffmpeg/README.md](vendor/ffmpeg/README.md) for provenance and licenses. 7-Zip support is vendored under `vendor/7z/` (7z-wasm 1.2.0); see [vendor/7z/README.md](vendor/7z/README.md) for provenance and licenses.

## Browser support

Built and tested in current desktop Chrome, including an emulated mobile touch viewport. Audio and video features were tested in Chrome only.

Requirements:

- HTTP(S) serving (not `file://`) for fetched HTML partials and native ES modules
- Native ES modules and `fetch`
- `createImageBitmap` (with an `<img>` fallback for decoding) and Canvas 2D for images
- Canvas 2D, Web Workers, and native ES modules for PDF thumbnails, compression, watermark previews, and page image export
- WebAssembly and Web Workers for audio/video and 7z archives
- Web Crypto (`crypto.subtle` SHA-256), `CompressionStream`/`DecompressionStream` (`deflate-raw`), and `TextEncoder`/`TextDecoder` for Files & Utilities checksums and ZIP archives
- Optional: service workers, `caches`, IndexedDB, and `beforeinstallprompt` for offline installation, queue persistence, and history

If a browser cannot encode the selected image format, LocalKit marks that file as failed and suggests another format. If IndexedDB is unavailable, the image queue still works for the current tab and the persistence setting explains that storage is unavailable.

## Known limits and not-yet-verified areas

- **PWA only, no native installers** — no Electron, Tauri, or Android wrapper exists. Installation depends on the browser's PWA support.
- **Background work is page-bound** — image and AV batches continue across app views while the page stays open. They do not continue after the tab or app window is closed, nor while the browser or operating system suspends it. AV queue jobs and outputs are not persisted across reloads; only AV history text is kept.
- **Memory and speed** — AV inputs up to 300 MB each are read into memory, and outputs are held as blob links in the tab. Large or long videos can exceed device memory or take a long time. FFmpeg runs single-threaded in WebAssembly and is much slower than a desktop FFmpeg build, especially for AV1 and HEVC. FFmpeg profiles are swapped by terminating and reloading the worker; cached files make reloads faster, but the first job on each profile has extra startup cost.
- **FFmpeg engines and licenses** — the default core handles H.264, AV1, VP9, and all audio outputs and has no `libx265`. HEVC uses a second core from Project516/ffmpeg.wasm (FFmpeg n9.1, libx265) under AGPL-3.0-or-later. It is loaded only for HEVC jobs. See `vendor/ffmpeg/README.md`, `LICENSE-av-converter.txt`, `LICENSE-ffmpeg-wrapper.txt`, and `hevc/LICENSE`/`hevc/NOTICE`. The repository itself has no overall license yet; redistributors must keep those notices and meet the AGPL source obligations for the HEVC core.
- **Encoder differences** — MP3 CBR/VBR/ABR use LAME's native modes. Native AAC uses VBR via `-q:a` and `-b:a` for both CBR and ABR because it has no separate CBR/ABR switch in this build. Vorbis supports VBR and ABR only; WMA is CBR only. MP3, Opus, and WMA cap at 48 kHz in the UI. Auto sample rate plus loudness normalization can produce 192 kHz output (for example, FLAC). Channel counts are set with FFmpeg `-ac`; 5.1 from stereo is an upmix.
- **Video tool limits** — Copy preset cannot crop, stabilize, or burn subtitles. Merge requires compatible inputs (same codec and stream parameters) and does not fix mismatches. Split by time is stream copy, so cuts land on keyframes and the selected output format is ignored. GIF ignores the format selector and audio settings. Burned subtitles use FFmpeg's default subtitle styling and only a selected external file; extraction returns the first embedded subtitle stream as SRT.
- **HDR limits** — HDR tags are read from probe log text and are best-effort. Copy and Merge preserve HDR10, HLG, and any HDR10+ dynamic metadata because the video stream is untouched. HEVC, AV1, and VP9 re-encodes preserve static HDR color tags and use 10-bit pixel format, but HDR10+ dynamic metadata on re-encode is not guaranteed, mastering-display side data is not extracted, and Dolby Vision is not specially handled.
- **Image conversion limits (unchanged)** — animated GIF and WebP report animation metadata and bitrate, but image conversion exports the first frame only. Transparency is kept in WebP and PNG; transparent areas become white in JPG. Metadata is read-only and header-based; some files omit fields or use variants that the header readers do not parse. The Inspector's HDR label is a header indication, not pixel analysis. AVIF decoding depends on the browser version.
- **AV history** — stores only the last 8 records as text in `localStorage`. It is not a log of files, and AV settings and queued files are not persisted there.
- **PDF limits** — PDF inputs are capped at 40 MB each. Encrypted PDFs open as password-protected documents; unlock one with **Security → Remove password** before editing its pages. Compression rasterizes pages to JPEG, so text-heavy PDFs can grow. Watermarks use Helvetica-Bold and may not render in every non-Latin script. Password protection uses AES-256; removing a password needs the current password and a hold-to-confirm action. The loaded PDF workspace is not restored after reload: only finished and failed PDF jobs and their outputs persist when **Keep queue after reload** is on. Output download links are temporary while the tab stays open. Automated checks validated generated PDFs and PNGs from the downloaded blob bytes; they did not save files through the browser save dialog.
- **Files & Utilities limits** — inputs are capped at 40 files and 40 MB per file, and archives are refused above a 512 MB total guard. Batch Rename downloads renamed copies and cannot rename or replace OS files in place; Undo removes that batch’s outputs from Library and History. Duplicate Finder compares size and SHA-256 within the selected files and removes matches only from the scan/list, because browsers cannot move files to the OS recycle bin. Archive packs produce a `.zip`; extraction downloads each file separately (folder paths are joined with hyphens because a browser cannot write into folders). 7z is handled by vendored 7z-wasm; encrypted, multi-volume, and password-protected archives are not supported. Unsafe entries (absolute paths, drive paths, `..`, NUL, or paths that could escape the target) are flagged in the listing and rejected before extraction with a hold-to-confirm error card; nothing is written outside the target. ZIP uses `deflate-raw` when it shrinks a file, otherwise store.
- **Downloads** — use temporary browser blob links. Actual saving follows the browser's download settings. Batch Rename copies, checksum copies, archive packs, and extracted files use the same links. The automated checks verified generated download links, filenames, and blob bytes, not files written through the browser's save dialog.
- **Tested scope for this version** — headless Chrome checks at 1440 × 900 and an emulated 390 × 844 touch viewport, using real generated media files and host `ffprobe` 9.1 to validate downloaded blob bytes, covered: three-tab navigation (Home, Library, Settings) on a desktop rail and a mobile pill bar; hard-refresh first paint on Home, Tools, Convert Image, Library, and Settings; a blocked-partial load error card that dismisses cleanly; 24 tool cards in the master order (20 working, 4 Coming soon placeholders) with no Pro text or locks; placeholder Coming soon routes that survive refresh; context-aware queue sheet copy for Audio/Video, Image, PDF, Files & Utilities, and mixed queues with a disabled or active footer action; the Tools mobile dock and pill clearance; real audio, video, and image conversions; image queue drawer counter and conversion; Library list of converted images; rounded top bar metrics; and AV view rendering; AV pill colors; format, mode, sample-rate, channel, loudness, balance, and EQ controls; lossless FLAC state; codec restrictions (WebM only AV1/VP9); task panels; estimates; skeleton-to-metadata/thumbnail handoff; CUE pairing and splitting for FLAC and WAV; all 14 output formats (17 format/option cases) including H.264 in MP4/MKV/MOV, HEVC, AV1 and VP9 in WebM, MP3 CBR/VBR/ABR, AAC VBR, OGG, Opus CBR, WMA with loudness, FLAC with loudness/EQ/balance, WAV at 96 kHz mono, ALAC, AIFF, and 5.1 M4A; custom bitrate, max height, crop, and stabilize; Clip to GIF; Split by time (4 parts); subtitle extract and burn; merge with stream copy; cancel/retry with CTA revert; real FFmpeg progress with intermediate percentages; history persistence and clearing; Settings reset disabled during processing and clearing AV queue/history; an image PNG→WebP conversion smoke test; magnetic pull (max rendered 5.99 px, disabled and touch off); drag tilt and touch/reduced-motion suppression; mobile layout with no horizontal overflow; service worker cache of 96 shell files in v0.7.0 and 103 shell files (including 7-Zip wasm) in v0.8.0; offline reload with history and an offline MP3 conversion using cached wasm; and HDR10/HLG detection, Copy preservation, and HEVC/AV1 10-bit re-encode tags. The v0.7 PDF checks used a 10-page generated PDF, a 4-page PDF, a 2-page PDF, and two PNGs in a 54-check operations suite plus a 68-check clean-profile layout and screenshot suite: Tools card active with no Soon pill (8 Soon pills remain); Pages thumbnails, total count, selection colors, active outline, rotate, drag reorder, hold delete, origin-aware menu, Save, and Extract; Merge drag reorder with custom ranges; Split ranges and one-per-page with name previews; AES-256 add password (wrong password rejected), password load, and hold-to-confirm removal; tiled watermark; compression; Photos to PDF under the size limit; PNG page export with real PNG signature; 11 real jobs checked against top-bar and drawer counters, Home card, Library outputs, and History; finished PDF job persisted across a hard refresh into Home, Queue, and Library; clear queue and Settings reset clearing PDF state; context-aware PDF Home/drawer copy and routes; zero horizontal overflow at 1440×900 and 390×844 on Tools, every PDF tab, Library, and Home; zero colored pixels in all 17 new or updated PDF/Tools PNGs; and all 96 shell files cached by `localkit-shell-v0.7.0`. The v0.8 Files & Utilities checks used crafted text and binary fixtures (`rename-one.txt`, `rename two.txt`, `rename-three.txt`, `dup-a.txt`/`dup-b.txt`/`dup-c.txt`, `hash.txt`, a folder tree, `safe.zip`, `unsafe.zip`, `absolute.zip`, and a generated `arch.7z`) in a 22-check smoke suite, a 72-check operations suite, a 14-check capture/overflow suite, and a 9-check layout/regression suite: 24 tool cards in master order (20 working, the four Soon pills remaining are Document Converter, Office ↔ PDF, Trim & Remove Silence, and OCR); each utility card opens its workspace; Batch Rename pattern/suffix/sequence/case/trim/extension preview, Search Expand, row menu, Apply with real downloaded renamed blobs and Library outputs, Undo, and Hold to Confirm overwrite; Duplicate Finder on real files scanned by size + SHA-256 with skeleton handoff, alternating row colors, Toggle Squash, last-keep guard, row menu, hold-to-remove with reclaimed summary, and no disk deletion; Checksum real SHA-256 vectors, monospace `#D9D9D9` hashes on `#0B0B0B`, Copy toast, Match and Mismatch banner with white badge on `#333333`, batch search and menu; Archive folder pack to a valid ZIP signature, ZIP extract content, 7z listing and extraction, progress CTA on a real multi-file pack, unsafe `../` and absolute-path entries flagged and blocked with the error card and hold-to-reject, never extracting unsafe entries; utility queue/Home drawer copy and routes; Library outputs for utilities; History entries; Settings reset clearing utility state; zero console or runtime errors across operations. Layout/capture checks confirmed zero horizontal overflow at 1440×900 and 390×844 for every utility workspace, Tools, and Home; mobile tables as labeled cards; Home PDF queue anchoring unchanged with the empty state hidden and the floating pill clear of cards; PDF, Convert Image, AV, and Inspector views still load; reduced-motion transitions effectively instant; all 20 new or updated PNGs are 0 colored pixels at the expected dimensions; and all 103 shell files (including 7-Zip module/wasm) are cached by `localkit-shell-v0.8.0`. Not tested: Firefox, Safari, physical Android devices, screen readers, HDR10+ dynamic-metadata fixtures, Dolby Vision fixtures, all image Inspector/preset/IndexedDB persistence paths again after this integration (only an image conversion and local-data reset were re-checked), native install prompts, OS-level app installation, or browser save dialogs. Extreme queue limits (24 files/60 jobs/300 MB boundaries) were enforced in code but not all boundary cases were exercised. For Files & Utilities, 7z archives other than the generated fixture (including encrypted, multi-volume, or password-protected archives) were not tested, and real filesystem rename/delete/work-folder writes are not available to browser apps by design.
- **v0.9 UX checks (86/86 passed)** — headless Chrome at 1440×900 and emulated 390×844 with a generated 20-page PDF fixture and a real PNG: a 20-page PDF **Export pages → PNG** job collapsed into one Library group card and one Queue drawer group card (`Done`, `20 files · 2.60 MB · Export images → PNG`, **Download all (.zip)**, **View files (20)**), with a single image job staying as one standard compact row; the per-file disclosure expanded to 20 rows with 20 **Download** pills; **Download all (.zip)** in both Library and the drawer showed zipping progress and produced a valid ZIP with 20 named PNG entries (non-zero sizes, no unsafe paths); saving and applying presets from Image, Audio / Video (MP3 128 kbps and MP4 Small), PDF (Export PNG pages 1–2), and Batch Rename routed to the correct workspace with the expected toast and restored settings; category badges and groups (`IMAGE`, `AUDIO`, `VIDEO`, `PDF`, `UTILITY`), the **Saved presets** heading, **Current setup** selector, the exact empty-state copy, hold-to-delete, Hold to clear queue, and **Clear local data** removing saved presets; Home queue top spacing and card layout held on desktop and mobile; zero horizontal overflow on every tested state and zero colored pixels in all 14 new PNGs; all 106 shell files cached by `localkit-shell-v0.9.0`; zero browser runtime errors across the full flow. Not verified in this pass: restoring a legacy `localkit-presets-v1` entry from a pre-v0.9 profile, browser download dialogs, and Firefox/Safari. The v0.9.1 cleanup removed the built-in presets that existed in the first v0.9 build; see the next bullet.
- **v0.9.1 cleanup checks (66/66 passed)** — clean headless Chrome profile at 1440×900 and emulated 390×844: Settings → Presets shows only **Saved presets** with no built-in section, badge, text, or quick chip; the summary reads `0 saved presets`, `1 saved preset`, or `5 saved presets`; the exact empty copy shows at zero; saving, routing, applying, and hold-to-delete still work for Image, Audio (MP3 128 kbps), Video (MP4 Small), PDF (Export PNG pages 1–2), and Batch Rename; **Clear local data** removes all saved presets with no built-ins returning; closing the Queue drawer by button, scrim, Escape, and after a nested context menu returns focus to the Queue trigger before `aria-hidden`; closing the context menu, About, Licenses, and Save-as-preset dialogs by button, backdrop, Escape, and submit returns focus to the matching trigger with hidden overlays `inert`; zero `aria-hidden` console warnings across all focus sequences; in Light mode the Image, Audio / Video, and PDF drop zones compute to a `2px dashed #6B6B6B` border with zero horizontal overflow at both viewports; 8 recaptured or new PNGs have 0 colored pixels; 107 shell files are cached in `localkit-shell-v0.9.1`; zero browser runtime errors.
- **Windows launcher** — `start-localkit.bat` was checked on Windows with Python 3.14: it served `index.html`, a partial, and a module over HTTP with status 200, released the test port when stopped, and reused an existing LocalKit server on port 8080. The Node.js fallback, busy-port fallback, and automatic browser opening were not tested.

## Contributing

Issues and pull requests are welcome. Keep the app dependency-free unless a dependency clearly earns its place, preserve the local-only privacy model, keep the grayscale design system and fixed dark nav/drawer/modal surfaces intact, and preserve third-party license files when changing bundled FFmpeg files.

## License

No license has been added yet for the LocalKit project itself. Bundled FFmpeg components keep their own licenses: see [vendor/ffmpeg/README.md](vendor/ffmpeg/README.md). In particular, the HEVC core is AGPL-3.0-or-later, and the FFmpeg core binary is GPL-2.0-or-later.
