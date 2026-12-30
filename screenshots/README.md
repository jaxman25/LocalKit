# LocalKit v0.7 screenshots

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
| `01-home-empty-desktop.png` | 1440×900 | Rounded `#1A1A1A` top bar, desktop rail, softened seal badge (`#1A1A1A` fill, `#333333` ring, white icon), **Nothing queued**, **+ Open tools** pill. Captured after a hard reload. |
| `01-home-empty-mobile.png` | 390×844 | Mobile sticky top bar, seal badge, empty text, **+ Open tools** pill, 3-item bottom pill bar. |

### 02 — Tools grid, master order

| File | Size | What it shows |
| --- | --- | --- |
| `02-tools-top-desktop.png` | 1440×900 | **Your tools** with the top-left back icon. Quick actions: **Convert Audio** hero, **Video to Audio**, **Convert Image**. Then **Convert**: Video to Video, Video to GIF, **PDF Toolkit** (working, no Soon pill), Document Converter (Soon), Office ↔ PDF (Soon). |
| `02-tools-bottom-desktop.png` | 1440×900 | End of the grid: **Enhance**, **EXIF & Metadata** (Edit Metadata first, Media info wide), and **Files & Utilities** (Batch Rename, Duplicate Finder, Checksum (SHA-256), Archive (Zip / 7z), OCR). Placeholder cards carry a **Soon** pill. |
| `02-tools-full-desktop.png` | 1440×2158 (full-page extra) | Complete desktop grid: 24 cards, **16 working tools and 8 Soon placeholders**. PDF Toolkit has no Soon pill. |
| `02-tools-top-mobile.png` | 390×844 | Mobile top: hero card, Video to Audio, Convert Image. Tab bar hidden; flat secondary **‹ Tools** pill (`#1A1A1A`, 1px `#333333` border, no shadow). |
| `02-tools-middle-mobile.png` | 390×844 | Scrolled: **Convert** cards with PDF Toolkit active and no Soon pill, plus Document Converter and Office ↔ PDF Soon pills and start of Enhance. |
| `02-tools-bottom-mobile.png` | 390×844 | Scrolled to the end. The flat secondary **‹ Tools** pill sits on its soft backdrop, clear of the last OCR card. |
| `02-tools-full-mobile.png` | 390×2130 (full-page extra) | Complete mobile grid: 24 cards, 16 working and 8 Soon. |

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

### 14 — PDF Toolkit workspace

| File | Size | What it shows |
| --- | --- | --- |
| `14-pdf-pages-full-desktop.png` | 1440×1837 (full-page extra) | Whole **Pages** tab with a real 4-page PDF: header and subtitle, five-tab segmented bar with Tab Pill Glide, drop zone, document pill, page summary “4 of 4 pages kept · 1 selected”, four grayscale thumbnails in `#1A1A1A` pill cards with `#6B6B6B` drag handles, page 2 selected (`#D9D9D9` fill with `#0B0B0B` text and **Active** / **Selected** tags), rotate/extract/hold-delete row, white **Save edited PDF** CTA, and empty History. |
| `14-pdf-pages-desktop.png` | 1440×900 | Pages tab scrolled to the page cards: thumbnails, selection state, actions, CTA. |
| `14-pdf-pages-mobile.png` | 390×844 | Mobile Pages tab scrolled to the page list, zero horizontal overflow. |
| `14-pdf-merge-desktop.png` | 1440×900 | Merge tab with `sample.pdf` and `second.pdf`, drag handles, page-range fields, and **Merge PDFs** CTA. |
| `14-pdf-split-desktop.png` | 1440×900 | Split tab with document pills, split modes, ranges `1-2, 3`, output name preview chips `sample-part-1.pdf` and `sample-part-2.pdf`, and **Split PDF** CTA. |
| `14-pdf-security-desktop.png` | 1440×900 | Security tab with Add password / Remove password / Watermark / Compress actions, new-password field, AES-256 badge, and **Encrypt PDF** CTA. |
| `14-pdf-extras-desktop.png` | 1440×900 | Extras tab with Photos to PDF / Export pages actions, two queued images, page size pills (A4 / Letter / Auto), max output size field, and **Create PDF from photos** CTA (partly in view). |

### 15 — Active PDF job (real local compression)

| File | Size | What it shows |
| --- | --- | --- |
| `15-pdf-active-cta-desktop.png` | 1440×900 | Real 10-page compression in progress: Button-to-Progress CTA with active job label, live percentage, and `#6B6B6B` track with white fill; Security pills dimmed while busy. Captured with CPU throttling so the active state is visible. |
| `15-pdf-active-queue-desktop.png` | 1440×900 | Queue drawer open during the same PDF job: PDF queue card with **Converting**, progress bar, Queue counter 1, and disabled footer action **Processing PDF N%**. |

### 16 — Completed PDF in Library

| File | Size | What it shows |
| --- | --- | --- |
| `16-pdf-library-completed-desktop.png` | 1440×900 | Library after a hard refresh: `big-compressed.pdf` (PDF · 124 KB · from big.pdf) restored from IndexedDB with a Download pill; top-bar Queue counter 1. |

### 17 — Home with a queued PDF job

| File | Size | What it shows |
| --- | --- | --- |
| `17-home-pdf-queued-desktop.png` | 1440×900 | Home after a hard refresh: the empty state is fully hidden; the **PDF Toolkit** queue card is anchored at the top under the top bar, with the restored `big.pdf` job (**Done**, Compress · 71 KB → PDF), its Download pill, and **Open PDF Toolkit**. Queue counter 1. The floating **+ Open tools** pill is clear of the card. |
| `17-home-pdf-queued-mobile.png` | 390×844 | Same PDF queue card on mobile Home, anchored at the top with no overlap from the floating pill or bottom tab bar. |

_Numbers 13 (`13-coming-soon-pdf-toolkit-*.png`) were removed because PDF Toolkit is now a working workspace. The default static Coming soon partial now names Document Converter._

## Checks run with this capture set

- **PDF operations (54/54 passed):** headless Chrome at 1440×900 with real local PDFs (`sample.pdf` 4 pages, `second.pdf` 2 pages, an encrypted fixture produced by the app, `big.pdf` 10 pages) and two PNGs checked by reloading each output blob with the vendored pdf-lib. Covered: Tools card active with no Soon pill (8 Soon pills remain); PDF header/subtitle and five tabs; Pages thumbnail count, `#1A1A1A` cards, selected `#D9D9D9`/`#0B0B0B`, active white outline, `#6B6B6B` drag handle, rotate 90°, drag reorder, hold delete, origin-aware page menu with hold delete, Save edited PDF (3 pages with rotation), Extract selected (1 page); Merge drag reorder and custom ranges (4 pages); Split custom ranges (2 outputs, 2 and 1 pages) and one PDF per page (4 outputs) with live name previews; AES-256 Add password (encrypted flag set, secret opens, wrong password rejected), encrypted file load into the workspace, hold-to-confirm **Remove password** (normal click ignored; output loads without a password, 4 pages); tiled watermark at 30%; strong compression; Photos to PDF (2 pages, under 5 MB); PNG export (2 outputs, real PNG signature); 11 jobs reflected in top-bar counter, drawer PDF cards/download pills, Home card, Library (16/16 outputs with Download pills), and History; hold clear queue resets PDF jobs and counter and switches Home/drawer copy to “Add PDFs from the PDF Toolkit.” / **Go to PDF Toolkit** / **Open PDF Toolkit** routing to `pdf`; Settings **Clear local data** clears PDF jobs, docs, images, and history; existing Image and Audio/Video workspaces still load; zero console or runtime errors.
- **Clean-profile layout, persistence and capture (68/68 passed):** Tools grid shows PDF Toolkit without Soon (8 Soon pills); hard refresh restores a finished PDF job into Home, Queue drawer, and Library; service worker cache `localkit-shell-v0.7.0` is present; active compression shows real progress in the CTA and drawer; Home hides the empty state, anchors the PDF card 16 px below the top bar on desktop and 12 px on mobile, and the floating pill does not overlap the card; zero horizontal overflow at 1440×900 and 390×844 on Tools, every PDF tab, Library, Home, and Tools mobile middle; every new or updated PNG has exactly 0 colored pixels and the expected dimensions.
- **Retained earlier checks:** the prior module screenshot sets (Home, Library, Settings, AV, Image, queue states) remain unchanged apart from the updated Tools grid images. Earlier runs checked real FFmpeg conversions, queue drawer behavior, hard-refresh first paint, and zero stray colors across all retained PNGs.
- **Dimensions and palette:** all 58 PNGs checked. 51 are exactly 1440×900 or 390×844. 7 are full-page extras (`02-tools-full-desktop`, `02-tools-full-mobile`, `04-settings-full-desktop`, `04-settings-full-mobile`, `10-convert-image-full-desktop`, `10-convert-image-full-mobile`, `14-pdf-pages-full-desktop`). Every pixel in every PNG has R = G = B (0 colored pixels).

## Capture notes

- Scrolled views are detail views of the same page.
- PDF flows used a fresh browser profile with cleared origin storage before the progress/Library/Home flow, so counters reset between runs.
- Fixtures: PDFs `sample.pdf` (4 pages: One, Two, Three, Four), `second.pdf` (2 pages: Alpha, Beta), `encrypted.pdf` (AES-256 output of the app), and `big.pdf` (10 pages with a grayscale embedded image); images `icon-192.png` and `icon-512.png` are grayscale app icons.
- The top bar is sticky on mobile, so scrolled mobile views show it at the top while content passes under it.
- The disabled queue-sheet action pill uses flat `#333333` instead of opacity, so its pixels stay strictly gray.
- Active PDF progress was captured with Chrome CPU throttling on a real 10-page compression job. No fake timers, mock progress, or staged UI states were used.
- Still images do not show motion. Tab Pill Glide, Toggle Squash, and Skeleton Handoff were checked through DOM state and CSS, not recorded.
