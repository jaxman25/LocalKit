# LocalKit v0.6 screenshots

Screenshots of the current LocalKit build, captured in headless Chrome from the real app, with real generated media files and real in-browser conversions.

- Desktop viewport: **1440×900**
- Mobile viewport: **390×844** (emulated touch)
- Theme: Dark
- Text smoothing and color profile were set to grayscale for capture, so every PNG stays in the locked palette.
- `*-full-*.png` files are full-page extras taller than the viewport. Fixed overlays (tab bar, floating pills, dock) are hidden in those extra images only.

## Index

### 01 — Home empty, after hard refresh

| File | Size | What it shows |
| --- | --- | --- |
| `01-home-empty-desktop.png` | 1440×900 | Rounded `#1A1A1A` top bar, desktop rail (Shell v0.6), softened seal badge (`#1A1A1A` fill, `#333333` ring, white icon), **Nothing queued**, **+ Open tools** pill. Captured after a hard reload. |
| `01-home-empty-mobile.png` | 390×844 | Mobile sticky top bar, seal badge, empty text, **+ Open tools** pill, 3-item bottom pill bar. |

### 02 — Tools grid, master order

| File | Size | What it shows |
| --- | --- | --- |
| `02-tools-top-desktop.png` | 1440×900 | **Your tools** with the top-left back icon. Quick actions: **Convert Audio** hero, **Video to Audio**, **Convert Image**. Then **Convert**: Video to Video, Video to GIF, PDF Toolkit, Document Converter, Office ↔ PDF. |
| `02-tools-bottom-desktop.png` | 1440×900 | End of the grid: **Enhance**, **EXIF & Metadata** (Edit Metadata first, Media info wide), and **Files & Utilities** (Batch Rename, Duplicate Finder, Checksum (SHA-256), Archive (Zip / 7z), OCR). All placeholders carry a **Soon** pill. |
| `02-tools-full-desktop.png` | 1440×2158 (full-page extra) | Complete desktop grid: 24 cards, 9 with Soon pills. |
| `02-tools-top-mobile.png` | 390×844 | Mobile top: hero card, Video to Audio, Convert Image. Tab bar hidden; flat secondary **‹ Tools** pill (`#1A1A1A`, 1px `#333333` border, no shadow). |
| `02-tools-middle-mobile.png` | 390×844 | Scrolled: Convert and Enhance cards. |
| `02-tools-bottom-mobile.png` | 390×844 | Scrolled to the end. The flat secondary **‹ Tools** pill sits on its soft backdrop, clear of the last OCR card. |
| `02-tools-full-mobile.png` | 390×2130 (full-page extra) | Complete mobile grid. |

### 03 — Library empty

| File | Size | What it shows |
| --- | --- | --- |
| `03-library-empty-desktop.png` | 1440×900 | Softened seal badge, **No converted files**, “Files you convert show up here.” |
| `03-library-empty-mobile.png` | 390×844 | Same empty state above the bottom pill bar. |

### 04 — Settings

| File | Size | What it shows |
| --- | --- | --- |
| `04-settings-general-desktop.png` | 1440×900 | Storage and General rows, including Presets and Appearance. |
| `04-settings-troubleshooting-desktop.png` | 1440×900 | Queue switches, Troubleshooting, About. |
| `04-settings-full-desktop.png` | 1440×1460 (full-page extra) | Whole Settings view. |
| `04-settings-general-mobile.png` | 390×844 | Mobile Storage and General rows. |
| `04-settings-troubleshooting-mobile.png` | 390×844 | Scrolled: queue switches, Troubleshooting, About start. |
| `04-settings-about-mobile.png` | 390×844 | Scrolled to the end: Troubleshooting, About, Local data hold-to-reset row. |
| `04-settings-full-mobile.png` | 390×1644 (full-page extra) | Whole mobile Settings view. |

### 05 — Home with queued items

| File | Size | What it shows |
| --- | --- | --- |
| `05-home-queued-desktop.png` | 1440×900 | Three queued audio files in the shared Home queue card, badge **3 queued**, Queue counter 3. |
| `05-home-queued-mobile.png` | 390×844 | Two queued audio files on mobile Home. |
| `05-home-image-queued-desktop.png` | 1440×900 | One image job after a hard refresh: the **Nothing queued** empty state is fully hidden; the **Images** card sits at the top of Home under the top bar with the queued image job and **Open Convert Image**, and the top-bar Queue counter reads 1. |
| `05-home-image-queued-mobile.png` | 390×844 | Same image-only queue on mobile Home: the card is anchored at the top, the floating **+ Open tools** pill stays clear of it, and the Queue counter reads 1. |

### 06 — Audio/Video workspace: collapsed groups

| File | Size | What it shows |
| --- | --- | --- |
| `06-av-queued-settings-desktop.png` | 1440×900 | Convert Audio settings: **Format & task** and **Audio** open with real values. |
| `06-av-queued-settings-mobile.png` | 390×844 | Same view on mobile. |

### 07 — Active Audio/Video conversion (real FFmpeg)

| File | Size | What it shows |
| --- | --- | --- |
| `07-av-active-queue-desktop.png` | 1440×900 | Real video batch: **Converting** job, progress bar, badge **1 active · 2 queued**, Queue counter 3. |
| `07-av-active-cta-desktop.png` | 1440×900 | Button-to-Progress CTA (`webinar-recording.mp4`, 2%), converting note, History empty. |
| `07-av-active-queue-mobile.png` | 390×844 | Mobile converting queue, badge **1 active · 1 queued**, Queue counter 2. |
| `07-av-active-cta-mobile.png` | 390×844 | Mobile bottom: converting CTA, History, footer above the tab bar. |

### 08 — Completed queue and history (real FFmpeg audio batch)

| File | Size | What it shows |
| --- | --- | --- |
| `08-completed-queue-desktop.png` | 1440×900 | Three finished jobs with Done pills, download pills, badge **3 done**. |
| `08-completed-history-desktop.png` | 1440×900 | **All 3 jobs done** flat `#1A1A1A` status banner, History with three entries. |
| `08-completed-queue-mobile.png` | 390×844 | Two finished jobs, badge **2 done**. |
| `08-completed-history-mobile.png` | 390×844 | **All 2 jobs done** status banner, History, footer. |

### 09 — Library with converted images

| File | Size | What it shows |
| --- | --- | --- |
| `09-library-files-desktop.png` | 1440×900 | Three real converted WebP outputs with format, size, source, and Download pills. |
| `09-library-files-mobile.png` | 390×844 | Two converted images on mobile. |

### 10 — Convert Image workspace

| File | Size | What it shows |
| --- | --- | --- |
| `10-convert-image-desktop.png` | 1440×900 | Opened from the **Convert Image** card: back button, IMAGE CONVERTER · FREE header, drop zone, WebP/PNG/JPG selector, quality slider, presets, disabled CTA. |
| `10-convert-image-mobile.png` | 390×844 | Same workspace on mobile, zero horizontal overflow. |
| `10-convert-image-full-desktop.png` | 1440×1073 (full-page extra) | Whole Convert Image page. |
| `10-convert-image-full-mobile.png` | 390×1405 (full-page extra) | Whole mobile Convert Image page. |

### 11 — Image queue drawer (queued and done)

| File | Size | What it shows |
| --- | --- | --- |
| `11-image-queue-desktop.png` | 1440×900 | Context-aware sheet with three queued images. Header: WORKSPACE, Queue 3, search, close. Footer: **3 images ready to convert.**, shield + **Stays on this device.**, Hold to clear, white **Convert 3 images** pill. |
| `11-image-queue-done-desktop.png` | 1440×900 | After conversion: download pills, footer note **Done. Download each file before closing.**, flat **All 3 converted** banner. |
| `11-image-queue-mobile.png` | 390×844 | Mobile sheet with two queued images and **Convert 2 images** pill. |
| `11-image-queue-done-mobile.png` | 390×844 | Mobile sheet after conversion with two download pills. |

### 12 — Queue sheet empty state (Audio/Video vs. Image context)

| File | Size | What it shows |
| --- | --- | --- |
| `12-queue-empty-av-desktop.png` | 1440×900 | Empty queue while Audio/Video is the active tool (default on Home): centered `#1A1A1A` circular badge, **Your queue is empty**, “Add audio or video from the Convert screen.”, “Convert audio or video to get started.”, white **Go to Convert** pill. Footer: **Add files to start.**, shield + **Stays on this device.**, disabled **Go to Convert** pill in flat `#333333`. |
| `12-queue-empty-av-mobile.png` | 390×844 | Same Audio/Video empty context on mobile. |
| `12-queue-empty-image-desktop.png` | 1440×900 | Empty queue after opening **Convert Image**: “Add images from the Convert screen.” / “Convert images to get started.” / **Go to Convert** routes to Convert Image. |
| `12-queue-empty-image-mobile.png` | 390×844 | Same Image empty context on mobile. |

### 13 — Coming soon placeholder

| File | Size | What it shows |
| --- | --- | --- |
| `13-coming-soon-pdf-toolkit-desktop.png` | 1440×900 | **PDF Toolkit — Coming soon**: centered `#1A1A1A` badge, **Soon** pill (`#333333` / `#D9D9D9`), one-line description, **‹ Back to tools** button. Crumb reads PDF Toolkit; hash is `#soon-pdf-toolkit`. |
| `13-coming-soon-pdf-toolkit-mobile.png` | 390×844 | Same screen on mobile. |

## Checks run with this capture set

- **Hard refresh and first paint:** Home, Tools, Convert Image, Library, Settings, and `#soon-pdf-toolkit` at 1440 and 390 all pass a hard reload: one visible view, matching breadcrumb and hash, no error card, no footer error, no Convert Image bleed. A hard reload with the queue sheet open restores the sheet and Home.
- **Tools grid:** 24 cards in the exact required order; section titles Convert / Enhance / EXIF & Metadata / Files & Utilities; 9 Soon placeholders (9 Soon pills); all cards selectable; no Pro text or locks. Mobile dock is fixed with a gradient backdrop; the floating pill sits 20 px above the safe area and the last card clears it at full scroll.
- **Placeholders:** PDF Toolkit, Trim & Remove Silence, and OCR open the Coming soon view with the right title, icon, Soon pill, and Back to tools; PDF Toolkit survives a hard refresh; the only control is Back to tools.
- **Queue sheet context:**
  - Empty, Audio/Video active: “Add audio or video from the Convert screen.” / “Convert audio or video to get started.” / Go to Convert routes to the Audio/Video workspace.
  - Empty, Image active: “Add images from the Convert screen.” / “Convert images to get started.” / Go to Convert routes to Convert Image.
  - Empty, PDF Toolkit active: “Add PDFs from the PDF Toolkit.” / “Process PDFs to get started.” / Go to PDF Toolkit.
  - AV items only: note “2 audio/video items in the queue.”, action **Open Audio / Video** routes to the workspace.
  - Image + AV items (mixed): note “Files will appear here, even while you visit other sections.”, action **Go to active tool**.
  - Image items with Image active: **Convert 2 images** runs the real conversion; then **All 2 converted** is disabled with a check icon and the footer note updates.
  - Empty badge is `#1A1A1A`; disabled footer pill is flat `#333333` with `#D9D9D9` text; no horizontal overflow inside the sheet.
- **Unified queue state:** the top-bar counter, Home, the Queue drawer, and Library read the same queue. Image-only, AV-only, mixed, and zero queues were checked: Home hides **Nothing queued** whenever any job exists, shows the right card per job type, and brings the empty state back only at 0. After a hard refresh the restored queue matches the counter and Home, and Library lists the same converted files.
- **Dimensions and palette:** all 48 PNGs checked. 42 are exactly 1440×900 or 390×844. 6 are labeled full-page extras. Every pixel in every PNG has R = G = B (0 colored pixels).

## Capture notes

- Scrolled views are detail views of the same page.
- Each flow used a fresh browser profile, so counters reset between runs. Desktop audio batch = 3 files, mobile = 2. Desktop video batch = 3 files, mobile = 2. Desktop image batch = 3 files, mobile = 2.
- Fixtures: `podcast-intro.wav`, `voice-note.wav`, `ringtone-clip.wav`; `webinar-recording.mp4` (18 s), `product-demo.mp4` (12 s), `demo-reel.mp4` (12 s); `cover-photo.png`, `team-logo.png`, `screenshot-wide.png`. All are grayscale.
- The top bar is sticky on mobile, so scrolled mobile views show it at the top while content passes under it.
- The disabled queue-sheet action pill uses flat `#333333` instead of opacity, so its pixels stay strictly gray.
- Still images do not show motion. Tab Pill Glide, Toggle Squash, and Skeleton Handoff were checked through DOM state, not recorded.
