# LocalKit

**A private, local-first image workspace that runs entirely in your browser.**

LocalKit converts images, saves conversion presets, and inspects file metadata without uploading anything. Files are read, decoded, converted, and downloaded inside the browser tab. There is no server, no account, no telemetry, and no daily limit.

![Status](https://img.shields.io/badge/status-v0.2%20preview-1A1A1A)
![Platform](https://img.shields.io/badge/platform-web%20%2F%20offline%20PWA-333333)
![Dependencies](https://img.shields.io/badge/runtime%20dependencies-none-1A1A1A)

## What you get

- **Fully local processing** — images never leave the device. Conversion uses `createImageBitmap`, `<canvas>`, and `canvas.toBlob`.
- **Application shell** — a left navigation rail on desktop, a floating bottom tab bar on mobile, and three work views: Convert, Inspector, and Presets.
- **Queue drawer** — a right-side drawer with stacked pill cards, search, per-file context menus, and real conversion status.
- **Persistent queue** — original files, finished outputs, status, and drawer state can survive a reload through IndexedDB.
- **Background continuation** — conversion keeps running while you switch views, open settings, close the drawer, or search the queue.
- **Saved presets** — three built-in presets plus your own. A preset stores an output format and quality level.
- **Metadata Inspector** — codec, resolution, HDR indication, bitrate for animated files, file size, and embedded tags read from file headers.
- **Installable offline app** — a web app manifest and service worker cache the app shell. After the first load over HTTP(S), LocalKit opens and works offline.
- **Free for everyone** — every feature is available with no Pro tier, no upgrade prompts, no daily limits, and no tracking.
- **Three themes** — Dark (default), Light, and AMOLED.
- **No false progress** — progress reflects only real conversion state. Skeleton states appear only while thumbnails, metadata, or restored jobs are genuinely loading.
- **Reduced-motion support** — animation and transitions are removed when `prefers-reduced-motion` is set.

### Honest scope of the cross-platform app

LocalKit is an **installable Progressive Web App**, not a native `.exe`, `.dmg`, or Android APK. It runs in current browsers on Windows, macOS, Linux, and Android, and it can be installed to its own window from a supported browser over HTTPS (or `localhost`). Offline caching and installation need that secure context. LocalKit must be served over HTTP(S): it loads HTML partials and native ES modules at startup, so opening `index.html` directly from disk (`file://`) does not work.

## Features in detail

### Conversion

- **Output formats:** WebP, PNG, JPG.
- **Quality control:** adjustable for WebP and JPG. PNG is always lossless and disables the slider.
- **Input formats:** PNG, JPG, WebP, GIF, BMP, AVIF.
- **Batch limits:** up to 40 queued images, each 40 MB or smaller. Extra or unsupported files are skipped with a plain-language notice.
- **Changing settings:** changing format, quality, or preset after a conversion puts affected files back in the queue and removes stale downloads, so a download never uses old settings.
- **Errors:** damaged, oversized, unsupported, or undecodable files get a failed card with a reason while the rest of the batch continues.
- **Retry:** failed files can be retried from the card menu or the Convert button.
- **Downloads:** each finished card offers a download link with a filename based on the original name and the new format.

### Presets

Built in:

| Preset | Format | Quality |
| --- | --- | --- |
| Web ready | WebP | 80 |
| Share-friendly JPG | JPG | 85 |
| Lossless PNG | PNG | Lossless |

- The current conversion setup can be saved as a custom preset with a name up to 32 characters.
- Custom presets are stored in `localStorage` and appear on the Convert screen and in the Presets view.
- A preset that matches the current setup is marked **In use**.
- Built-in presets cannot be deleted. Deleting a custom preset requires holding its delete control.
- Presets are settings only. They do not automatically start a conversion.

### Metadata Inspector

The Inspector reads the files in the queue. Selecting a file shows:

- **Codec** — container and bit-depth/channel details when available from the header.
- **Resolution** — width and height, with a megapixel count.
- **HDR** — `SDR`, `HDR · PQ`, `HDR · HLG`, `Extended range`, or `Unknown`, based on color-transfer fields in the header. This is a header-level indication, not a full color-managed analysis.
- **Bitrate** — derived from file size and animation duration for animated GIF and WebP. Still images show `—` because bitrate does not apply without a duration.
- **File size** — original input size.
- **Output target** — the format the next Convert action will use.
- **Tags** — up to 10 embedded tags, such as PNG text chunks and JPEG EXIF fields (camera, orientation, exposure, capture date, and similar).

Parsing is best-effort and done locally from the file header. Supported readers include PNG, JPEG/EXIF, WebP, GIF, BMP, and AVIF/ISO BMFF. If a field is missing from the header, LocalKit shows an honest fallback instead of inventing a value.

### Queue drawer and search

- Open the drawer from the **Queue** button in the top bar. On desktop it slides in from the right; on mobile it fills the screen with an 8 px inset.
- The search control expands inline on click or focus. Typing filters cards by filename, format, status, error, output name, codec, HDR label, dimensions, and tag names and values.
- Search collapses and clears on blur. It also collapses on `Escape`, which returns focus to the search button. It never expands automatically on page load.
- Each card has an origin-aware menu with only the actions that apply: **Inspect**, **Download** when finished, **Retry** when failed, and **Remove**.
- Clearing the whole queue requires pressing and holding **Hold to clear** for about 0.65 s. A quick click does nothing.
- The queue count stays visible in the top bar and on the mobile queue button. While converting, the trigger shows a real progress fill.

### Persistence and background continuation

Two settings control the convenience features:

- **Keep queue after reload** — stores the queue in IndexedDB (`localkit-db`, store `jobs`): the original file, output blob for finished files, status, error text, and creation time. On reload, thumbnails are regenerated from the stored files, metadata is read again, and outputs are restored as blob links. Turning this off clears stored jobs immediately.
- **Open queue after adding files** — opens the drawer when files are added. Turn it off to stay on the current view.

What **background continuation** means here:

- A conversion batch runs file by file in the page. You can switch between Convert, Inspector, and Presets, open and close settings, open or close the drawer, search the queue, remove items, and the batch continues.
- Finished work is saved as it completes, so a reload or offline relaunch can restore completed outputs.
- It does **not** mean native OS background execution. If the tab or installed app window is closed, reloaded mid-conversion, or suspended by the operating system, an in-progress batch stops. Unfinished jobs restored from storage return as **Queued**, not resumed automatically.

### Themes and fixed dark surfaces

- **Dark** uses a `#0B0B0B` canvas with `#1A1A1A` cards.
- **Light** uses a `#D9D9D9` canvas with white cards and dark ink.
- **AMOLED** uses a true `#000000` canvas with `#1A1A1A` cards.
- The navigation rail, bottom tab bar, queue drawer, settings modal, and context menu keep their fixed dark reference look in every theme.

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
2. Use the browser's install control (for example, the install icon in the address bar in Chrome or Edge) or **Settings → Install LocalKit** when the browser offers an install prompt.
3. On Android Chrome, choose **Install app** or **Add to Home screen**.
4. After installation, launch LocalKit from the app icon. The shell is cached, so the workspace opens offline.

The app shell cache is versioned in `sw.js`. Its `SHELL_FILES` list names every file needed offline: the shell, styles, HTML partials, JavaScript modules, manifest, and icons. When you add, rename, or remove any of those files, update `SHELL_FILES` and bump `CACHE_NAME` so installed copies pick up the new files. Queue files and outputs are stored separately in IndexedDB.

## How to use

1. Drag images onto the drop zone, or press **Choose images**.
2. Pick an output format: **WebP**, **PNG**, or **JPG**. Use a quick preset chip if one fits.
3. For WebP or JPG, set the quality slider. PNG shows **Lossless** and ignores the slider.
4. Open the **Queue** drawer from the top bar to review files, search, inspect, or remove items.
5. Press **Convert** on the Convert screen or inside the drawer.
6. Download each finished file from its card, or use the card menu's **Download** action.
7. Open the **Inspector** view to read codec, resolution, HDR, bitrate, and embedded tags.
8. Save useful setups as presets in the **Presets** view. Delete a custom preset by holding its delete control.

## Storage and privacy

LocalKit has no backend and no analytics. It makes no requests to third-party services at runtime and loads no third-party fonts or scripts. Everything it needs is part of the app shell.

Data stored in the browser:

| Storage | Key / database | Contents |
| --- | --- | --- |
| `localStorage` | `localkit-theme` | Selected theme |
| `localStorage` | `localkit-settings-v1` | Format, quality, persistence toggle, auto-open toggle |
| `localStorage` | `localkit-presets-v1` | Custom presets |
| `localStorage` | `localkit-queue-open-v1` | Whether the queue drawer was open |
| IndexedDB | `localkit-db` → `jobs` | Queued files and finished outputs, when **Keep queue after reload** is on |
| Cache Storage | `localkit-shell-v0.3.0` | App shell files (HTML, CSS, partials, modules, icons) for offline use |

- **Settings → Clear local data** removes saved queue files, custom presets, and preferences, and resets the theme to Dark. It requires holding the reset control. Files already downloaded to your device are never touched.
- Browser storage is best-effort. If IndexedDB is unavailable or quota is exceeded, the queue keeps working in memory and persistence is skipped. Large queues can reach browser or device storage limits.
- Nothing is uploaded, synced, or shared. Whatever is in the queue is only as private as the browser profile and device you use.

## Design system

LocalKit uses a strict grayscale palette:

| Token | Color | Typical use |
| --- | --- | --- |
| App background | `#0B0B0B` | Dark page backdrop, inset drop zone, queue cards |
| Card / rail / drawer / modal | `#1A1A1A` | Nav rail, bottom tab bar, cards, queue drawer, settings modal |
| Surface | `#333333` | Inputs, tracks, inactive pills, badges, dividers |
| Muted | `#6B6B6B` | Inactive nav items, borders, disabled states, secondary controls |
| Secondary | `#D9D9D9` | Supporting text, hover fills |
| Primary | `#FFFFFF` | Primary text, active pill, toggle knobs, primary CTA in dark themes |
| AMOLED background | `#000000` | AMOLED page backdrop only |

### Navigation

- **Desktop:** a left rail on `#1A1A1A`, with the Convert / Inspector / Presets / Settings items stacked vertically.
- **Mobile:** a floating bottom tab bar on `#1A1A1A`, inset 8 px from the screen edges, with icon-and-label tabs.
- The active item is a `#FFFFFF` pill with `#0B0B0B` icon and text. Inactive items are `#6B6B6B`.

### Queue drawer and settings modal

- The queue drawer is a right-side `#1A1A1A` surface with stacked pill cards built from the layered `#0B0B0B → #1A1A1A → #333333 → #6B6B6B → #D9D9D9 → #FFFFFF` palette.
- The settings modal uses a `#1A1A1A` surface, `#333333` dividers, and `#FFFFFF` toggle knobs.

### Micro-interactions

- **Tab Pill Glide** — the active-tab pill slides with a 200 ms spring-like transform. Only the pill moves; labels change color with it.
- **Search Expand** — the queue search opens inline when clicked or focused, closes on blur, and never auto-expands on load.
- **Origin-Aware Context Menu** — a card menu opens from its `…` trigger, with transform origin at the matching edge, and stays inside the viewport. It closes on an outside pointer press, `Escape`, scroll, or resize. It opens on click only, not on hover, and has no hover chains.
- **Skeleton Handoff** — skeleton placeholders appear only for real asynchronous work: thumbnails while an image loads, metadata while headers are being read, and two static skeleton cards while a saved queue is being restored. They hand off to real content once it exists. Skeletons use static gradients, not looping shimmer animations.

Motion stays within roughly 150–300 ms and uses a spring-like easing curve. Each control has one primary micro-interaction. Hold-to-confirm is used only for destructive actions: clearing the queue, deleting a custom preset, and clearing local data.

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
│   ├── settings.html
│   ├── overlays.html
│   ├── components/
│   │   ├── nav-items.html      # Shared by desktop rail and mobile bottom bar
│   │   └── convert-button.html # Shared by Convert view and drawer footer
│   └── views/
│       ├── convert.html
│       ├── inspector.html
│       └── presets.html
├── styles/
│   ├── index.css               # Imports the modules in order
│   ├── tokens.css
│   ├── base.css
│   ├── shell.css
│   ├── convert.css
│   ├── inspector.css
│   ├── presets.css
│   ├── drawer.css
│   ├── overlays.css
│   └── responsive.css
├── js/
│   ├── boot.js                 # Fetches partials, inserts them, then imports main.js
│   ├── main.js                 # Boot, shared renderAll, events, persistence wiring
│   ├── config.js
│   ├── state.js
│   ├── dom.js
│   ├── storage.js
│   ├── pwa.js
│   ├── features/
│   │   ├── converter.js
│   │   ├── inspector.js
│   │   ├── presets.js
│   │   ├── queue.js
│   │   ├── queue-view.js
│   │   └── settings.js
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
│       ├── drawer.js
│       ├── hold.js
│       ├── navigation.js
│       ├── theme.js
│       └── toast.js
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

There is no framework, bundler, or runtime dependency. HTML partials are plain fragments fetched by `js/boot.js` and inserted into `<template data-include>` slots. Styles are native CSS `@import` modules. Scripts are native ES modules loaded without a build step. Each file stays small and focused, and the service worker caches the complete file list.

## Browser support

Built and tested in current desktop Chrome, including a mobile-sized touch viewport.

Requirements:

- HTTP(S) serving (not `file://`) for fetched HTML partials and native ES modules
- Native ES modules and `fetch`
- `createImageBitmap` (with an `<img>` fallback for decoding)
- Canvas 2D and `canvas.toBlob` with WebP, PNG, and JPEG output
- Optional: service workers, `caches`, IndexedDB, and `beforeinstallprompt` for offline installation and queue persistence

If a browser cannot encode the selected format, LocalKit marks that file as failed and suggests another format. If a browser does not support IndexedDB, the queue still works for the current tab and the persistence setting explains that storage is unavailable.

## Known limits and not-yet-verified areas

- **PWA only, no native installers** — no Electron, Tauri, or Android wrapper exists. Installation depends on the browser's PWA support.
- **Background work is page-bound** — conversion continues across app views while the page stays open. It does not continue after the tab or app window is closed, nor while the browser or operating system suspends it.
- **Animated inputs** — animated GIF and WebP report animation metadata and bitrate, but conversion exports the first frame only. Animated WebP output is not produced.
- **Transparency** — kept in WebP and PNG; transparent areas become white in JPG.
- **Metadata is read-only and header-based** — LocalKit does not edit metadata. Some files omit fields or use variants that the header readers do not parse; the Inspector then shows `—` or `Unknown`.
- **HDR is an indication** — it comes from header color-transfer fields where present, not from pixel analysis or display profiling.
- **AVIF decoding** depends on the browser version.
- **Downloads** use temporary browser blob links. Actual saving follows the browser's download settings; the automated checks verified the generated download links and filenames, not files written to disk.
- **Tested scope** — 53 automated checks in headless Chrome covered the desktop layout at 1440 × 1000 and a 390 × 844 touch viewport: partial insertion and shared components, style and module loading, service-worker pre-cache of all 55 shell files, themes, navigation, drawer, search, context menu, presets, metadata parsing with PNG/JPEG-EXIF/GIF/BMP fixtures, conversion, error handling, reload persistence, offline reload through the service worker, and reset. Firefox, Safari, physical Android devices, real OS-level app installation, the native install prompt, and screen-reader navigation were not tested.
- **Storage quota** — large queues or many large outputs may exceed browser storage limits; persistence is skipped if the browser refuses the write.
- **Windows launcher** — `start-localkit.bat` was checked on Windows with Python 3.14: it served `index.html`, a partial, and a module over HTTP with status 200, released the test port when stopped, and reused an existing LocalKit server on port 8080. The Node.js fallback, busy-port fallback, and automatic browser opening were not tested.

## Contributing

Issues and pull requests are welcome. Keep the app dependency-free unless a dependency clearly earns its place, preserve the local-only privacy model, and keep the grayscale design system and fixed dark nav/drawer/modal surfaces intact.

## License

No license has been added yet.
