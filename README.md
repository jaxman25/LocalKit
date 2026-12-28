# LocalKit

**Private, local-first image conversion that runs entirely in your browser.**

LocalKit is a small, dependency-free web app for converting images without uploading them. Files are decoded, converted, and downloaded inside the browser tab. There is no server, no account, no telemetry, and no daily limit.

![Status](https://img.shields.io/badge/status-early%20preview-1A1A1A)
![Platform](https://img.shields.io/badge/platform-web%20%2F%20offline-333333)
![Dependencies](https://img.shields.io/badge/runtime%20dependencies-none-1A1A1A)

## Features

- **Fully local processing** — images never leave the device. Conversion uses `createImageBitmap`, `<canvas>`, and `canvas.toBlob`.
- **Three output formats** — WebP, PNG, and JPG.
- **Quality control** — adjustable quality for WebP and JPG. PNG is always lossless.
- **Batch queue** — add up to 40 images at a time, up to 40 MB each, and remove items before or after conversion.
- **Real progress and results** — the Convert button becomes a progress bar during work. Finished cards show file size savings and a download button.
- **Clear error handling** — unsupported, oversized, damaged, or undecodable files get a plain-language status.
- **Three themes** — Dark (default), Light, and AMOLED. The choice is saved in `localStorage`.
- **Hold to confirm** — clearing the whole queue requires a short hold. Normal convert and download actions need one click.
- **Reduced-motion support** — hover and press transforms are disabled when `prefers-reduced-motion` is set.
- **Keyboard-friendly controls** — native buttons, a radio-group format switch with arrow-key support, visible focus rings, and live status text.

## Quick start

No build step and no package install are needed.

1. Clone the repository:

   ```bash
   git clone https://github.com/jaxman25/LocalKit.git
   cd LocalKit
   ```

2. Open `index.html` in a modern browser.

   For the most reliable browser behavior, serve the folder over local HTTP instead:

   ```bash
   # Python 3
   python -m http.server 8080
   ```

   Then open <http://localhost:8080>.

## How to use

1. Drag images onto the drop zone, or press **Choose images**.
2. Pick an output format: **WebP**, **PNG**, or **JPG**.
3. For WebP or JPG, set the quality slider. PNG ignores the slider and shows **Lossless**.
4. Press **Convert**.
5. Use **Download** on each finished file before closing the tab.

Changing the format or quality after a conversion puts the affected files back in the queue. This prevents a download from using old settings.

## Supported files

| Direction | Formats |
| --- | --- |
| Input | PNG, JPG, WebP, GIF, BMP, AVIF |
| Output | WebP, PNG, JPG |

Notes and limits:

- Each input file must be **40 MB or smaller**.
- The queue holds up to **40 images** at a time.
- Animated GIFs convert from their **first frame** only.
- Transparent areas are kept in WebP and PNG. They become white in JPG.
- AVIF, BMP, and GIF decoding depends on what the browser supports. If a file cannot be decoded, its card shows **Failed** and the rest of the batch continues.
- Closing or reloading the tab clears the queue and the converted files.
- Downloads are created as temporary browser blob links. Actual saving depends on the browser's download settings.

## Privacy

LocalKit has no backend and no analytics. It does not collect, store, or send your files or usage data.

The only stored value is the selected theme, kept under the key `localkit-theme` in `localStorage`. The app makes no network requests at runtime.

## Design system

LocalKit uses a strict grayscale palette:

| Token | Color | Typical use |
| --- | --- | --- |
| App background | `#0B0B0B` | Page backdrop, inset drop zone |
| Card | `#1A1A1A` | Nav rail, cards, queue items |
| Surface | `#333333` | Inputs, tracks, inactive pills, badges |
| Muted | `#6B6B6B` | Borders, disabled states, secondary controls |
| Secondary | `#D9D9D9` | Supporting text, hover fills |
| Primary | `#FFFFFF` | Primary text, active states, primary CTA in dark themes |
| AMOLED background | `#000000` | AMOLED page backdrop only |

Shape and motion rules:

- Pill buttons and floating bars use `border-radius: 9999px`.
- Stacked cards use 20–28 px radii.
- Motion uses a restrained spring-like curve and stays within 150–300 ms.
- Each control has one primary micro-interaction.
- Progress and status animations only reflect real state changes.
- Hold to confirm is used only for the destructive queue-clear action.

The Light theme remaps the same palette so dark text and controls sit on white cards and a `#D9D9D9` page background.

## Project structure

```text
LocalKit/
├── index.html   # Page structure and inline SVG icon sprite
├── styles.css   # Theme tokens, layout, components, responsive and motion rules
├── app.js       # Queue state, conversion, themes, hold-to-confirm, events
├── README.md    # Project documentation
└── .gitignore
```

There is no framework, bundler, or runtime dependency. The app is plain HTML, CSS, and JavaScript.

## Browser support

Built and tested in current desktop Chrome. It should also work in current Edge, Firefox, and Safari.

Requirements:

- `createImageBitmap` (with an `<img>` fallback for decoding)
- Canvas 2D
- `canvas.toBlob` with WebP, PNG, and JPEG output
- ES2017+ JavaScript

If a browser cannot encode the selected format, LocalKit marks that file as failed and suggests another format.

## Roadmap

The next phase expands LocalKit into an application shell with:

- Left navigation rail on desktop and a bottom tab bar on mobile
- A persistent queue drawer
- Saved conversion presets
- A metadata inspector for codec, resolution, HDR, bitrate, and tags
- An offline app shell with installable PWA support for desktop and Android
- Background continuation while moving between app sections

## Contributing

Issues and pull requests are welcome. Keep the app dependency-free unless a dependency clearly earns its place, and preserve the local-only privacy model and the grayscale design system.

## License

No license has been added yet.
