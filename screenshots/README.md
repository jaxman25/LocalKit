# LocalKit v0.9.1 screenshots

Screenshots of the current LocalKit build, captured in headless Chrome from the real app, with real generated media files, real in-browser conversions, real Files & Utilities fixtures, a generated 20-page PDF for the grouped-output flow, and saved presets created through each workspace dialog.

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
| `02-tools-bottom-desktop.png` | 1440×900 | End of the grid: **Enhance**, **EXIF & Metadata** (Edit Metadata first, Media info wide), and **Files & Utilities**: Batch Rename, Duplicate Finder, Checksum (SHA-256), and Archive (Zip / 7z) are live working cards with no Soon pill; OCR is the only Files & Utilities placeholder with a **Soon** pill. |
| `02-tools-full-desktop.png` | 1440×2158 (full-page extra) | Complete desktop grid: 24 cards, **20 working tools and 4 Soon placeholders** (Document Converter, Office ↔ PDF, Trim & Remove Silence, OCR). |
| `02-tools-top-mobile.png` | 390×844 | Mobile top: hero card, Video to Audio, Convert Image. Tab bar hidden; flat secondary **‹ Tools** pill (`#1A1A1A`, 1px `#333333` border, no shadow). |
| `02-tools-middle-mobile.png` | 390×844 | Scrolled: **Convert** cards with PDF Toolkit active and no Soon pill, plus Document Converter and Office ↔ PDF Soon pills and start of Enhance. |
| `02-tools-bottom-mobile.png` | 390×844 | Scrolled to the end. The flat secondary **‹ Tools** pill sits on its soft backdrop, clear of the last OCR card. |
| `02-tools-full-mobile.png` | 390×2130 (full-page extra) | Complete mobile grid: 24 cards, 20 working and 4 Soon. |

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

_Number 13 (`13-coming-soon-pdf-toolkit-*.png`) was removed because PDF Toolkit is now a working workspace. Numbers 18–22 were added for Files & Utilities, and the 02 Tools bottom/full images were refreshed._

### 18 — Batch Rename workspace

| File | Size | What it shows |
| --- | --- | --- |
| `18-batch-rename-preview-desktop.png` | 1440×900 | Live **Original name → New name** preview with 3 changes: `rename-one.txt` → `holiday-trip-one-final001.txt`, `rename two.txt` → `holiday-trip two-final002.txt`, `rename-three.txt` → `holiday-trip-three-final003.txt`, each with a **Changed** pill and row menu. Shows Sequential numbering, Preserve extension, and Trim spaces switches, the **Apply rename** action bar, empty History, and the browser-boundary footer note. |
| `18-batch-rename-mobile.png` | 390×844 | Mobile preview table as labeled cards with zero horizontal overflow. |

### 19 — Duplicate Finder workspace

| File | Size | What it shows |
| --- | --- | --- |
| `19-duplicate-finder-desktop.png` | 1440×900 | Real size + SHA-256 scan of 4 files: **1 group**, **Reclaimed space: 64 B**, 2 extras selected, alternating `#0B0B0B`/`#1A1A1A` rows with name, path, 32 B size, short hash snippet, and Keep/Remove pills (last kept copy guarded), **Hold to remove selected** action bar, and History **Done · Scanned 4 files**. |
| `19-duplicate-finder-mobile.png` | 390×844 | Same duplicate group and actions as labeled mobile cards, zero horizontal overflow. |

### 20 — Checksum (SHA-256) workspace

| File | Size | What it shows |
| --- | --- | --- |
| `20-checksum-match-desktop.png` | 1440×900 | Expected-hash field filled with the real SHA-256 of `hash.txt`; `#333333` compare banner with white **Match** badge and “Matches hash.txt.” Full monospace `#D9D9D9` hashes on `#0B0B0B` fields with **Copy** buttons for 3 files, plus **Recompute SHA-256** CTA. |
| `20-checksum-match-mobile.png` | 390×844 | Mobile Match result and hash cards, zero horizontal overflow. |
| `20-checksum-mismatch-desktop.png` | 1440×900 | Same batch with an all-zero expected hash: white **Mismatch** badge and “No computed hash matches this value.” |

### 21 — Archive (Zip / 7z) workspace

| File | Size | What it shows |
| --- | --- | --- |
| `21-archive-pack-desktop.png` | 1440×900 | Pack mode with a folder tree (`folder/pack-one.txt`, `folder/nested/pack-two.txt`), archive name `project-files.zip`, **Keep folder paths** switch on, file list, and **Create ZIP** CTA. |
| `21-archive-pack-mobile.png` | 390×844 | Pack mode on mobile with the same file list and CTA, zero horizontal overflow. |
| `21-archive-progress-desktop.png` | 1440×900 | Real pack of 8 files in progress: **Create ZIP** morphed into Button → Progress, label **Packing files…**, live **22%** and white progress fill; captured with CPU throttling on an actual multi-file pack. |
| `21-archive-extract-desktop.png` | 1440×900 | `safe.zip` listed before extraction: 2 files, **paths safe**, `folder/hello.txt` and `root.txt` with **Safe** pills, **Keep folder names** switch, and **Extract 2 files** CTA. |
| `21-archive-extract-mobile.png` | 390×844 | Mobile archive contents list and Extract CTA, zero horizontal overflow. |
| `21-archive-unsafe-rejected-desktop.png` | 1440×900 | `unsafe.zip` with 2 files and 1 unsafe path: `../evil.txt` marked **Unsafe path**, `safe.txt` marked **Safe**, clear **Archive rejected** error card (“nothing was extracted”), and **Hold to reject unsafe archive** CTA in place of extraction. |
| `21-archive-unsafe-rejected-mobile.png` | 390×844 | Same rejected unsafe archive state on mobile, zero horizontal overflow. |

### 22 — Tools grid: Files & Utilities cards live

| File | Size | What it shows |
| --- | --- | --- |
| `22-tools-utilities-live-desktop.png` | 1440×900 | Files & Utilities section with Batch Rename, Duplicate Finder, Checksum (SHA-256), and Archive (Zip / 7z) as working cards with no Soon pill; OCR retains its **Soon** pill. |
| `22-tools-utilities-live-mobile.png` | 390×844 | Same live Files & Utilities cards on mobile with the floating **‹ Tools** pill. |

### 23 — Library with a grouped 20-file output

| File | Size | What it shows |
| --- | --- | --- |
| `23-library-grouped-desktop.png` | 1440×900 | Library with a single compact row for `icon-192.jpg` and one grouped card for `java-notes.pdf`: **Done** pill, `20 files · 2.60 MB · Export images → PNG`, white **Download all (.zip)** pill, secondary **View files (20)** disclosure. |
| `23-library-grouped-expanded-desktop.png` | 1440×900 | Same card expanded: **Hide files (20)** with 20 file rows (`java-notes-page-01.png` … `java-notes-page-20.png`), each with format, size, and a **Download** pill. |
| `23-library-grouped-mobile.png` | 390×844 | Mobile Library with the grouped card and single image row, zero horizontal overflow. |
| `23-library-grouped-expanded-mobile.png` | 390×844 | Mobile grouped card expanded to its 20 file rows. |

### 24 — Queue drawer with grouped output and ZIP download

| File | Size | What it shows |
| --- | --- | --- |
| `24-queue-drawer-grouped-desktop.png` | 1440×900 | Desktop Queue drawer with the single image job and the grouped PDF job card: **Done**, `20 files · 2.60 MB · Export images → PNG`, white **Download all (.zip)**, and **View files (20)**. |
| `24-queue-drawer-expanded-desktop.png` | 1440×900 | Drawer grouped card expanded to the 20 PNG file rows with per-file **Download** pills. |
| `24-queue-drawer-grouped-mobile.png` | 390×844 | Mobile drawer with the same grouped card and **Download all (.zip)**. |
| `24-queue-drawer-expanded-mobile.png` | 390×844 | Mobile drawer expanded, with the fixed drawer footer clear of the list. |

### 25 — Settings → Presets: empty and saved presets (no built-ins)

| File | Size | What it shows |
| --- | --- | --- |
| `25-presets-empty-desktop.png` | 1440×900 | Fresh-profile desktop Presets page: **Current setup** card (`Audio / Video`, **VIDEO**, `MP4 · H.264 · Medium`), **Saved presets** heading with `0 saved presets`, the exact empty copy `No saved presets yet. Save one from any tool.`, and no built-in section. |
| `25-presets-empty-mobile.png` | 390×844 | Same empty Saved presets state on mobile, zero horizontal overflow. |
| `25-presets-saved-desktop.png` | 1440×900 | Scrolled desktop Presets page: **Current setup** card (`Image · Convert Image`, **IMAGE**, `JPG · Quality 75%`), **Saved presets** heading with `5 saved presets`, and category groups with badges for `IMAGE` (`JPG 75`, **In use**), `AUDIO` (`MP3 mobile`), `VIDEO` (`Small MP4`), `PDF` (`PDF PNG pages`), and `UTILITY` (`Trip rename`). |
| `25-presets-saved-full-desktop.png` | 1440×1378 (full-page extra) | Whole desktop Presets page: current setup selector, all five saved category groups, and no Built-in presets section. |
| `25-presets-saved-mobile.png` | 390×844 | Scrolled mobile Presets page: **Saved presets** with `IMAGE`, `AUDIO`, and `VIDEO` cards and **Hold to delete** controls. |
| `25-presets-saved-full-mobile.png` | 390×1897 (full-page extra) | Whole mobile Presets page: current setup and all five saved categories, with no built-in presets. |

### 26 — Save-as-preset dialog in a workspace

| File | Size | What it shows |
| --- | --- | --- |
| `26-save-preset-dialog-desktop.png` | 1440×900 | Convert Image workspace with the header **Save as preset** action open: dialog shows the **IMAGE** badge, `JPG · Quality 75%` setup summary, preset-name field, **Cancel**, and **Save preset**. |
| `26-save-preset-dialog-mobile.png` | 390×844 | Same dialog on mobile, fitted inside the 390 px viewport with zero horizontal overflow. |

### 27 — Light mode upload screen with stronger drop-zone border

| File | Size | What it shows |
| --- | --- | --- |
| `27-light-dropzone-desktop.png` | 1440×900 | Light theme with the `#D9D9D9` canvas and white cards: Convert Image upload screen, **Drop images here** inside a 2px dashed `#6B6B6B` drop zone, header **Save as preset** button, and the saved `JPG 75` quick preset chip. |
| `27-light-dropzone-mobile.png` | 390×844 | Same Light-mode upload screen on mobile with the crisp 2px dashed `#6B6B6B` border and zero horizontal overflow. |

## Checks run with this capture set

- **Files & Utilities operations (72/72 passed):** headless Chrome at 1440×900 with real local fixture files and real downloaded blobs. Covered: Batch Rename preview pattern/suffix/sequence/case/trim/extension, Search Expand, row menu, Apply producing renamed downloaded copies and Library outputs, Undo, and Hold to Confirm overwrite; Duplicate Finder size + SHA-256 scan with skeleton handoff, alternating rows, Toggle Squash, last-keep guard, row menu, Hold to Confirm removal with reclaimed-space summary; Checksum real SHA-256 vectors, monospace hash fields, Copy toast, Match and Mismatch banners, batch filtering and menu; Archive folder pack to a valid ZIP signature, ZIP extraction and content check, 7z listing and extraction, progress CTA on a real pack, unsafe `../` and absolute-path listing checks, hold-to-reject with clear error card and no extraction of unsafe entries; Utility context copy in the queue sheet and Home empty state; Library outputs, History, and Settings reset clearing utility state; zero console or runtime errors.
- **Smoke and tool coverage (22/22 passed):** 24 cards in master order; 4 Soon pills remain (Document Converter, Office ↔ PDF, Trim & Remove Silence, OCR); all four utility cards open their workspaces; zero horizontal overflow on desktop and mobile.
- **Capture, overflow and layout regressions (14/14 capture, 9/9 layout passed):** zero horizontal overflow at 1440×900 and 390×844 on every utility workspace, Tools, and Home; mobile tables use labeled cards; PDF, Convert Image, AV, and Inspector views still load; Home PDF queue stays anchored 16 px (desktop) / 12 px (mobile) below the top bar with the empty state hidden and the pill clear of cards; reduced-motion transitions are effectively instant; zero console errors.
- **PDF operations (54/54 passed):** headless Chrome at 1440×900 with real local PDFs (`sample.pdf` 4 pages, `second.pdf` 2 pages, an encrypted fixture produced by the app, `big.pdf` 10 pages) and two PNGs checked by reloading each output blob with the vendored pdf-lib. Covered: Tools card active with no Soon pill (8 Soon pills remained at v0.7); PDF header/subtitle and five tabs; Pages thumbnail count, `#1A1A1A` cards, selected `#D9D9D9`/`#0B0B0B`, active white outline, `#6B6B6B` drag handle, rotate 90°, drag reorder, hold delete, origin-aware page menu with hold delete, Save edited PDF (3 pages with rotation), Extract selected (1 page); Merge drag reorder and custom ranges (4 pages); Split custom ranges (2 outputs, 2 and 1 pages) and one PDF per page (4 outputs) with live name previews; AES-256 Add password (encrypted flag set, secret opens, wrong password rejected), encrypted file load into the workspace, hold-to-confirm **Remove password** (normal click ignored; output loads without a password, 4 pages); tiled watermark at 30%; strong compression; Photos to PDF (2 pages, under 5 MB); PNG export (2 outputs, real PNG signature); 11 jobs reflected in top-bar counter, drawer PDF cards/download pills, Home card, Library (16/16 outputs with Download pills), and History; hold clear queue resets PDF jobs and counter and switches Home/drawer copy to “Add PDFs from the PDF Toolkit.” / **Go to PDF Toolkit** / **Open PDF Toolkit** routing to `pdf`; Settings **Clear local data** clears PDF jobs, docs, images, and history; existing Image and Audio/Video workspaces still load; zero console or runtime errors.
- **Clean-profile layout, persistence and capture (68/68 passed):** Tools grid showed PDF Toolkit without Soon (8 Soon pills at v0.7); hard refresh restores a finished PDF job into Home, Queue drawer, and Library; service worker cache `localkit-shell-v0.7.0` is present; active compression shows real progress in the CTA and drawer; Home hides the empty state, anchors the PDF card 16 px below the top bar on desktop and 12 px on mobile, and the floating pill does not overlap the card; zero horizontal overflow at 1440×900 and 390×844 on Tools, every PDF tab, Library, Home, and Tools mobile middle; every new or updated PNG has exactly 0 colored pixels and the expected dimensions.
- **Retained earlier checks:** the prior module screenshot sets (Home, Library, Settings, AV, Image, PDF, queue states) remain unchanged apart from the updated 02 Tools grid images and the new 18–22 set. Earlier runs checked real FFmpeg conversions, queue drawer behavior, hard-refresh first paint, and zero stray colors across all retained PNGs.
- **v0.9 grouped outputs and typed presets (86/86 passed):** fresh headless Chrome profile at 1440×900 and emulated 390×844 with a generated 20-page `java-notes.pdf` and `icons/icon-192.png`. Covered: PDF **Export pages → PNG** grouped into one Library card and one Queue drawer card with **Done**, `20 files · 2.60 MB · Export images → PNG`, **Download all (.zip)**, and **View files (20)**; expansion showed 20 file rows with 20 **Download** pills; **Download all (.zip)** in Library and in the drawer showed the `Zipping …%` Button-to-Progress state and produced a valid ZIP with 20 named non-zero PNG entries and no unsafe paths; one converted image stayed a standard compact row; saving and applying presets from Image, Audio (MP3 128 kbps), Video (MP4 Small), PDF (Export PNG pages 1–2), and Batch Rename routed to each workspace with the matching `Applying "…" preset in …` toast and restored settings; category badges/groups, **Saved presets** heading, the exact empty-state copy, **Current setup** selector following the last active workspace, hold-to-delete, Hold to clear queue, and **Clear local data** removing saved presets; Home queue cards kept their top spacing and mobile fit; zero horizontal overflow at every checked state; zero browser runtime errors; all 106 shell files cached by `localkit-shell-v0.9.0`; every new PNG checked with 0 colored pixels.
- **v0.9.1 cleanup (66/66 passed):** fresh headless Chrome profile at 1440×900 and emulated 390×844. Covered: Presets empty state has only **Saved presets**, the exact empty copy, `0 saved presets` summary, and no built-in section, tag, badge, text, or quick chip; Settings row reads `0 saved presets`; saving and applying Image (JPG 75), Audio (MP3 128 kbps), Video (MP4 Small), PDF (Export PNG pages 1–2), and Batch Rename presets still works; summary reaches `5 saved presets`; hold-to-delete still removes a temporary preset; **Clear local data** removes all saved presets and leaves the clean empty state with no built-ins returning; closing the Queue drawer by button, scrim, Escape, and after a nested context menu returns focus to the Queue trigger before `aria-hidden` and marks the drawer `inert`; closing the context menu, About, Licenses, and Save-as-preset dialogs by button, backdrop, Escape, and submit returns focus to the matching trigger with hidden overlays `inert`; zero `aria-hidden` console warnings; Light-mode Image, Audio / Video, and PDF drop zones compute to `2px dashed #6B6B6B` with zero horizontal overflow at both viewports; 8 recaptured or new PNGs have 0 colored pixels; 107 shell files are cached by `localkit-shell-v0.9.1`; zero runtime errors.
The v0.9.1 cleanup removed the built-in presets from the first v0.9 build; see the v0.9.1 bullet above.
- **Dimensions and palette:** all 92 PNGs checked. 83 are exactly 1440×900 or 390×844. 9 are full-page extras (`02-tools-full-desktop`, `02-tools-full-mobile`, `04-settings-full-desktop`, `04-settings-full-mobile`, `10-convert-image-full-desktop`, `10-convert-image-full-mobile`, `14-pdf-pages-full-desktop`, `25-presets-saved-full-desktop`, `25-presets-saved-full-mobile`). Every pixel in every PNG has R = G = B (0 colored pixels); the 8 recaptured or new PNGs in the v0.9.1 set (`25-presets-empty-*`, updated `25-presets-saved-*`, `27-light-dropzone-*`) were verified after capture.

## Capture notes

- Scrolled views are detail views of the same page.
- PDF and Files & Utilities flows used a fresh browser profile with cleared origin storage before the progress/Library/Home flow, so counters reset between runs.
- Fixtures: PDFs `sample.pdf` (4 pages: One, Two, Three, Four), `second.pdf` (2 pages: Alpha, Beta), `encrypted.pdf` (AES-256 output of the app), and `big.pdf` (10 pages with a grayscale embedded image); images `icon-192.png` and `icon-512.png` are grayscale app icons. The v0.9 grouped-output run generated `java-notes.pdf` (20 pages, 19,312 bytes) with pdf-lib and saved the presets `JPG 75`, `MP3 mobile`, `Small MP4`, `PDF PNG pages`, and `Trip rename`. The v0.9.1 recapture used those five saved presets and a queued `icon-192.png`; the Light shots were taken in the Light theme with the same saved presets. Files & Utilities fixtures: `rename-one.txt`, `rename two.txt`, `rename-three.txt`, three identical 32-byte `dup-*.txt` files, `hash.txt` (SHA-256 `4d810e9e8017aaccc2573e3925be756cf8dae6edc80f5faaa6abc7e537c433a5`), a two-file folder tree, `safe.zip`, `unsafe.zip` (`../evil.txt`), `absolute.zip`, and a generated `arch.7z`.
- The top bar is sticky on mobile, so scrolled mobile views show it at the top while content passes under it.
- The disabled queue-sheet action pill uses flat `#333333` instead of opacity, so its pixels stay strictly gray.
- Active PDF progress and Archive ZIP progress were captured with Chrome CPU throttling on real local jobs. No fake timers, mock progress, or staged UI states were used.
- Tools cards and utilities states are real UI states. Browser limits are intentional and visible in the UI: Batch Rename, archive packs, and extracted files download copies; Duplicate Finder removes rows from the scan only; utility outputs and History live in memory for the tab. Files & Utilities screenshots use real fixture content and real downloaded outputs, not placeholders.
- Still images do not show motion. Tab Pill Glide, Toggle Squash, and Skeleton Handoff were checked through DOM state and CSS, not recorded.
