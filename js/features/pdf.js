/* PDF Toolkit workspace: tabs, page tools, jobs, security, extras, and history. */

import { MAX_BYTES, MAX_FILES } from '../config.js';
import { state } from '../state.js';
import { pdf } from '../pdf/state.js';
import { dom, icon, formatBytes, plural, isSupportedImage } from '../dom.js';
import { showToast } from '../ui/toast.js';
import { bindHold } from '../ui/hold.js';
import { logEvent } from './logs.js';
import { persistPdfJob, clearPersistedPdfJobs, readAllPdfRecords, restorePdfRecord } from '../storage.js';
import { renderAll } from '../main.js';
import { updateQueueViews } from './queue-view.js';
import { renderLibrary } from './library.js';
import { baseNameOf, isPdfFile, parseRanges, parseSplitParts } from '../pdf/ranges.js';

const TABS = ['pages', 'merge', 'split', 'security', 'extras'];
const TAB_LABELS = { pages: 'Pages', merge: 'Merge', split: 'Split', security: 'Security', extras: 'Extras' };
const SECURITY_ACTIONS = [
  { value: 'encrypt', label: 'Add password' },
  { value: 'decrypt', label: 'Remove password' },
  { value: 'watermark', label: 'Watermark' },
  { value: 'compress', label: 'Compress' }
];
const EXTRA_ACTIONS = [
  { value: 'photos', label: 'Photos to PDF' },
  { value: 'export', label: 'Export pages as images' }
];
const SECURITY_BADGE = { encrypt: 'AES-256', decrypt: 'Hold to confirm', watermark: 'Text stamp', compress: 'JPEG raster' };

let ui = null;
let initialized = false;
let enginePromise = null;
let pageHoldTimer = null;
let ctaHoldTimer = null;

const getEngine = () => {
  if (!enginePromise) enginePromise = import('../pdf/engine.js');
  return enginePromise;
};

const $ = (id) => document.getElementById(id);

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function syncInput(input, value) {
  if (!input) return;
  const next = String(value);
  if (input.value !== next) input.value = next;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function activeDoc() {
  return pdf.docs.find((doc) => doc.id === pdf.activeDocId) || null;
}

function totalDocPages() {
  return pdf.docs.reduce((sum, doc) => sum + (doc.pageCount || 0), 0);
}

function mergeRangeValue(doc) {
  const stored = pdf.settings.merge[doc.id];
  if (typeof stored === 'string') return stored;
  if (doc.encrypted || !doc.pageCount) return '';
  return `1-${doc.pageCount}`;
}

function cacheUi() {
  ui = {
    tabs: $('pdfTabs'),
    tabButtons: Array.from(document.querySelectorAll('[data-pdf-tab]')),
    panels: {
      pages: $('pdfPanelPages'),
      merge: $('pdfPanelMerge'),
      split: $('pdfPanelSplit'),
      security: $('pdfPanelSecurity'),
      extras: $('pdfPanelExtras')
    },
    dropCard: $('pdfDropCard'),
    dropzone: $('pdfDropzone'),
    dropTitle: $('pdfDropTitle'),
    dropSub: $('pdfDropSub'),
    fileInput: $('pdfFileInput'),

    pagesBadge: $('pdfPagesBadge'),
    docBar: $('pdfDocBar'),
    docList: $('pdfDocList'),
    pagesEmpty: $('pdfPagesEmpty'),
    pagesWrap: $('pdfPagesWrap'),
    pagesSummary: $('pdfPagesSummary'),
    pagesList: $('pdfPagesList'),
    rotateLeft: $('pdfRotateLeft'),
    rotateRight: $('pdfRotateRight'),
    rotate180: $('pdfRotate180'),
    extractBtn: $('pdfExtractBtn'),
    deletePagesBtn: $('pdfDeletePagesBtn'),
    deletePagesLabel: $('pdfDeletePagesLabel'),

    mergeBadge: $('pdfMergeBadge'),
    mergeEmpty: $('pdfMergeEmpty'),
    mergeList: $('pdfMergeList'),

    splitBadge: $('pdfSplitBadge'),
    splitDocList: $('pdfSplitDocList'),
    splitMode: $('pdfSplitMode'),
    splitRangesField: $('pdfSplitRangesField'),
    splitRanges: $('pdfSplitRanges'),
    splitPreview: $('pdfSplitPreview'),

    securityBadge: $('pdfSecurityBadge'),
    securityAction: $('pdfSecurityAction'),
    secEncrypt: $('pdfSecEncrypt'),
    secDecrypt: $('pdfSecDecrypt'),
    secWatermark: $('pdfSecWatermark'),
    secCompress: $('pdfSecCompress'),
    encryptPassword: $('pdfEncryptPassword'),
    decryptPassword: $('pdfDecryptPassword'),
    watermarkText: $('pdfWatermarkText'),
    watermarkOpacity: $('pdfWatermarkOpacity'),
    watermarkOpacityValue: $('pdfWatermarkOpacityValue'),
    watermarkPosition: $('pdfWatermarkPosition'),
    compressLevel: $('pdfCompressLevel'),

    extrasBadge: $('pdfExtrasBadge'),
    extrasAction: $('pdfExtrasAction'),
    photosSection: $('pdfPhotosSection'),
    imageChooseBtn: $('pdfImageChooseBtn'),
    imageInput: $('pdfImageInput'),
    imagesEmpty: $('pdfImagesEmpty'),
    imagesList: $('pdfImagesList'),
    pageSize: $('pdfPageSize'),
    maxMb: $('pdfMaxMb'),
    exportSection: $('pdfExportSection'),
    exportDocList: $('pdfExportDocList'),
    exportFormat: $('pdfExportFormat'),
    exportPages: $('pdfExportPages'),

    actionNote: $('pdfActionNote'),
    ctaBtn: $('pdfCtaBtn'),
    ctaIcon: $('pdfCtaIcon'),
    ctaLabel: $('pdfCtaLabel'),
    ctaJob: $('pdfCtaJob'),
    ctaPct: $('pdfCtaPct'),
    ctaFill: $('pdfCtaFill'),

    historyClearBtn: $('pdfHistoryClearBtn'),
    historyList: $('pdfHistoryList'),
    pageMenu: $('pdfPageMenu')
  };
}

/* ---------- Pills and small builders ---------- */

function renderPills(container, items, activeValue, onSelect, disabled = false) {
  if (!container) return;
  container.replaceChildren();
  let hasActive = false;
  const buttons = items.map((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'radio');
    button.dataset.value = String(item.value);
    button.textContent = item.label;
    const active = String(item.value) === String(activeValue);
    if (active) hasActive = true;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-checked', String(active));
    button.disabled = disabled || Boolean(item.disabled);
    button.tabIndex = active ? 0 : -1;
    if (!button.disabled) button.addEventListener('click', () => onSelect(item.value));
    container.append(button);
    return button;
  });
  if (!hasActive) {
    const first = buttons.find((button) => !button.disabled);
    if (first) first.tabIndex = 0;
  }
}

function renderDocPills(container, onSelect) {
  if (!container) return;
  if (!pdf.docs.length) {
    container.replaceChildren(make('span', 'field-help', 'No PDFs yet. Add one from the Pages tab.'));
    return;
  }
  renderPills(
    container,
    pdf.docs.map((doc) => ({ value: doc.id, label: doc.encrypted ? `${doc.name} (locked)` : doc.name })),
    pdf.activeDocId,
    (value) => selectDoc(Number(value))
  );
}

function makeGrip(label) {
  const grip = make('span', 'pdf-grip');
  grip.draggable = true;
  grip.title = label || 'Drag to reorder';
  grip.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 6; i += 1) grip.append(make('i'));
  return grip;
}

function setEmptyMessage(container, title, text) {
  if (!container) return;
  const p = container.querySelector('p');
  if (!p) return;
  const strong = document.createElement('strong');
  strong.textContent = title;
  p.replaceChildren(strong, document.createElement('br'), document.createTextNode(text));
}

/* ---------- Documents and thumbnails ---------- */

function selectDoc(id) {
  if (!pdf.docs.some((doc) => doc.id === id)) return;
  pdf.activeDocId = id;
  ensureThumbs(activeDoc());
  renderAll();
}

function updateThumbInDom(docId, sourceIndex, url) {
  document.querySelectorAll(`[data-pdf-thumb="${docId}-${sourceIndex}"]`).forEach((wrap) => {
    wrap.classList.toggle('is-loaded', Boolean(url));
    wrap.querySelector('img')?.remove();
    if (url) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = '';
      wrap.append(img);
    }
  });
}

function ensureThumbs(doc) {
  if (!doc || doc.encrypted || !doc.pageCount) return null;
  if (doc.thumbsLoading) return doc.thumbsLoading;
  doc.thumbsLoading = (async () => {
    try {
      const eng = await getEngine();
      doc.pdfjsDoc = doc.pdfjsDoc || await eng.openPdfjs(doc.bytes);
      const jsdoc = await doc.pdfjsDoc;
      for (let pageNo = 1; pageNo <= doc.pageCount; pageNo += 1) {
        const key = pageNo - 1;
        if (typeof doc.thumbs[key] === 'string' && doc.thumbs[key] !== 'pending') continue;
        doc.thumbs[key] = 'pending';
        try {
          const url = await eng.renderThumb(null, pageNo, { doc: jsdoc, maxWidth: 110, maxHeight: 140 });
          doc.thumbs[key] = url;
          updateThumbInDom(doc.id, key, url);
        } catch {
          doc.thumbs[key] = 'error';
          updateThumbInDom(doc.id, key, null);
        }
      }
    } catch {
      doc.thumbsLoading = null;
    }
  })();
  return doc.thumbsLoading;
}

async function handlePdfFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const accepted = files.filter(isPdfFile);
  const skipped = files.length - accepted.length;
  let added = 0;
  let tooLarge = 0;
  let full = 0;
  for (const file of accepted) {
    if (pdf.docs.length >= MAX_FILES) { full += 1; continue; }
    if (file.size > MAX_BYTES) { tooLarge += 1; continue; }
    const id = pdf.nextDocId;
    pdf.nextDocId += 1;
    const doc = {
      id,
      name: file.name,
      size: file.size,
      bytes: new Uint8Array(await file.arrayBuffer()),
      pageCount: 0,
      sizes: [],
      encrypted: false,
      error: null,
      pages: [],
      selected: new Set(),
      activePage: null,
      thumbs: {},
      thumbsLoading: null,
      pdfjsDoc: null
    };
    try {
      const eng = await getEngine();
      const info = await eng.loadPdfInfo(file);
      doc.pageCount = info.pageCount;
      doc.sizes = info.sizes;
      doc.encrypted = info.encrypted;
      if (info.encrypted) doc.error = 'Password protected. Use Security → Remove password to unlock.';
      doc.pages = Array.from({ length: info.pageCount }, (_, index) => ({ index, rotation: 0 }));
      doc.activePage = info.pageCount ? 0 : null;
    } catch (error) {
      doc.error = error && error.message ? error.message : 'Could not read this PDF.';
    }
    pdf.docs.push(doc);
    if (!doc.encrypted && doc.pageCount) {
      pdf.settings.merge[id] = `1-${doc.pageCount}`;
    } else {
      pdf.settings.merge[id] = '';
    }
    if (!pdf.activeDocId) {
      pdf.activeDocId = id;
      if (!pdf.settings.split.ranges && doc.pageCount) pdf.settings.split.ranges = `1-${doc.pageCount}`;
    }
    added += 1;
    ensureThumbs(doc);
  }
  const notes = [];
  if (added) notes.push(`Added ${plural(added, 'PDF', 'PDFs')}.`);
  if (skipped) notes.push(`${plural(skipped, 'file was', 'files were')} skipped (not a PDF).`);
  if (tooLarge) notes.push(`${plural(tooLarge, 'file is', 'files are')} over 40 MB.`);
  if (full) notes.push('The document list is full.');
  if (notes.length) showToast(notes.join(' '));
  if (added) logEvent(`PDF files added: ${added}`);
  renderAll();
}

/* ---------- Pages tab ---------- */

function pageThumbNode(doc, item) {
  const wrap = make('span', 'pdf-page-thumb');
  wrap.dataset.pdfThumb = `${doc.id}-${item.index}`;
  const cached = doc.thumbs[item.index];
  if (typeof cached === 'string' && cached !== 'pending' && cached !== 'error') {
    wrap.classList.add('is-loaded');
    const img = document.createElement('img');
    img.src = cached;
    img.alt = '';
    if (item.rotation) img.style.transform = `rotate(${item.rotation}deg) scale(${item.rotation % 180 ? 0.72 : 1})`;
    wrap.append(img);
  } else if (cached === 'error') {
    wrap.append(icon('file-text', 22));
  } else {
    wrap.append(make('span', 'skeleton pdf-thumb-skeleton'));
  }
  return wrap;
}

function renderPages() {
  const doc = activeDoc();
  const totalPages = doc ? doc.pageCount : 0;
  ui.pagesBadge.textContent = plural(totalPages, 'page', 'pages');
  renderDocPills(ui.docList, null);
  ui.docBar.hidden = pdf.docs.length === 0;

  const usable = Boolean(doc && !doc.encrypted && doc.pageCount);
  ui.pagesEmpty.hidden = usable;
  ui.pagesWrap.hidden = !usable;

  if (!usable) {
    if (!doc) {
      setEmptyMessage(ui.pagesEmpty, 'No PDFs yet.', 'Drop a PDF above to see page thumbnails and tools.');
    } else if (doc.encrypted) {
      setEmptyMessage(ui.pagesEmpty, 'Password protected.', 'Use Security → Remove password to unlock this file for page tools.');
    } else {
      setEmptyMessage(ui.pagesEmpty, 'Could not read this PDF.', doc.error || 'The file may be damaged.');
    }
    return;
  }

  const selectedCount = doc.selected.size;
  const kept = doc.pages.length;
  let summary = `${doc.name} · ${kept} of ${doc.pageCount} ${kept === 1 ? 'page' : 'pages'} kept · ${selectedCount} selected`;
  if (pdf.docs.length > 1) summary += ` · ${pdf.docs.length} documents, ${totalDocPages()} pages total`;
  ui.pagesSummary.textContent = summary;

  const fragment = document.createDocumentFragment();
  doc.pages.forEach((item) => {
    const card = make('article', 'pdf-page-card');
    card.dataset.pdfPageIndex = String(item.index);
    card.dataset.pdfDocId = String(doc.id);
    card.setAttribute('role', 'listitem');
    const selected = doc.selected.has(item.index);
    const active = doc.activePage === item.index;
    card.classList.toggle('is-selected', selected);
    card.classList.toggle('is-active', active);

    const grip = makeGrip('Drag to reorder page');
    grip.dataset.dragHandle = 'page';

    const main = make('button', 'pdf-page-main');
    main.type = 'button';
    main.dataset.pdfPageToggle = String(item.index);
    main.setAttribute('aria-pressed', String(selected));
    const size = doc.sizes[item.index];
    const metaParts = [`Original page ${item.index + 1}`];
    if (size) metaParts.push(`${Math.round(size.width)}×${Math.round(size.height)} pt`);
    if (item.rotation) metaParts.push(`Rotated ${item.rotation}°`);
    const tags = make('span', 'pdf-page-tags');
    if (active) tags.append(make('span', 'pdf-tag', 'Active'));
    if (selected) tags.append(make('span', 'pdf-tag', 'Selected'));
    if (item.rotation) tags.append(make('span', 'pdf-tag', `${item.rotation}°`));
    main.append(
      make('span', 'pdf-page-name', `Page ${item.index + 1}`),
      make('span', 'pdf-page-meta', metaParts.join(' · ')),
      tags
    );

    const menu = document.createElement('button');
    menu.type = 'button';
    menu.className = 'icon-btn pdf-page-menu-btn';
    menu.dataset.pdfPageMenu = String(item.index);
    menu.setAttribute('aria-haspopup', 'menu');
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-label', `Actions for page ${item.index + 1}`);
    menu.title = 'Page actions';
    menu.append(icon('more', 17));

    card.append(grip, pageThumbNode(doc, item), main, menu);
    fragment.append(card);
  });
  ui.pagesList.replaceChildren(fragment);

  const busy = pdf.processing;
  ui.rotateLeft.disabled = busy;
  ui.rotateRight.disabled = busy;
  ui.rotate180.disabled = busy;
  ui.extractBtn.disabled = busy || selectedCount === 0;
  ui.deletePagesBtn.disabled = busy || selectedCount === 0 || selectedCount >= kept;
}

function rotatePage(doc, sourceIndex, delta) {
  const item = doc.pages.find((page) => page.index === sourceIndex);
  if (!item) return;
  item.rotation = (((item.rotation + delta) % 360) + 360) % 360;
}

function rotateSelected(delta) {
  const doc = activeDoc();
  if (!doc || doc.encrypted || pdf.processing) return;
  const targets = doc.selected.size
    ? doc.pages.filter((page) => doc.selected.has(page.index))
    : doc.pages.filter((page) => page.index === doc.activePage);
  if (!targets.length) return;
  targets.forEach((item) => rotatePage(doc, item.index, delta));
  renderPdf();
}

function deleteSelectedPages() {
  const doc = activeDoc();
  if (!doc || doc.encrypted || pdf.processing) return;
  if (!doc.selected.size || doc.selected.size >= doc.pages.length) return;
  doc.pages = doc.pages.filter((page) => !doc.selected.has(page.index));
  doc.selected.clear();
  if (!doc.pages.some((page) => page.index === doc.activePage)) {
    doc.activePage = doc.pages.length ? doc.pages[0].index : null;
  }
  renderPdf();
}

function extractSelectedPages() {
  const doc = activeDoc();
  if (!doc || doc.encrypted || doc.selected.size === 0) return;
  if (pdf.processing) { showToast('Wait for the current PDF job to finish.'); return; }
  const pages = doc.pages
    .filter((page) => doc.selected.has(page.index))
    .map((page) => ({ index: page.index, rotation: page.rotation }));
  startJob({
    taskLabel: 'Extract pages',
    sourceName: doc.name,
    inputSize: doc.size,
    runner: async (onProgress) => {
      const eng = await getEngine();
      const bytes = await eng.editPdfPages(doc.bytes, pages, onProgress);
      return [{ name: `${baseNameOf(doc.name)}-selected.pdf`, bytes, format: 'pdf' }];
    }
  });
}

/* ---------- Merge / Split ---------- */

function renderMerge() {
  ui.mergeBadge.textContent = plural(pdf.docs.length, 'document', 'documents');
  ui.mergeEmpty.hidden = pdf.docs.length > 0;
  const fragment = document.createDocumentFragment();
  pdf.docs.forEach((doc) => {
    const row = make('div', 'pdf-doc-row');
    row.dataset.pdfDocId = String(doc.id);
    row.setAttribute('role', 'listitem');
    const grip = makeGrip('Drag to change merge order');
    const thumb = make('span', 'pdf-doc-thumb');
    const thumbUrl = doc.thumbs[0];
    if (typeof thumbUrl === 'string' && thumbUrl !== 'pending' && thumbUrl !== 'error') {
      const img = document.createElement('img');
      img.src = thumbUrl;
      img.alt = '';
      thumb.append(img);
    } else {
      thumb.append(icon('file-text', 19));
    }
    const main = make('div', 'pdf-doc-main');
    main.append(
      make('span', 'pdf-doc-name', doc.name),
      make('span', 'pdf-doc-meta', `${doc.encrypted ? 'Password protected' : plural(doc.pageCount, 'page', 'pages')} · ${formatBytes(doc.size)}`)
    );
    const rangeField = make('label', 'pdf-range-field');
    rangeField.append(make('span', 'field-label', 'Pages'));
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-input';
    input.dataset.mergeRange = String(doc.id);
    input.value = mergeRangeValue(doc);
    input.placeholder = doc.encrypted ? 'Locked' : '1-3, 5';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.disabled = doc.encrypted || pdf.processing;
    input.setAttribute('aria-label', `Pages from ${doc.name}`);
    rangeField.append(input);
    row.append(grip, thumb, main, rangeField);
    fragment.append(row);
  });
  ui.mergeList.replaceChildren(...fragment.childNodes);
}

function splitPreviewModel() {
  const doc = activeDoc();
  if (!doc || doc.encrypted || !doc.pageCount) return { error: null, names: [] };
  const { mode, ranges } = pdf.settings.split;
  const base = baseNameOf(doc.name);
  if (mode === 'explode') {
    return {
      error: null,
      names: Array.from({ length: doc.pageCount }, (_, i) => `${base}-page-${String(i + 1).padStart(2, '0')}.pdf`)
    };
  }
  try {
    const parts = parseSplitParts(ranges, doc.pageCount);
    return { error: null, names: parts.map((part) => `${base}-${part.label}.pdf`) };
  } catch (error) {
    return { error: error.message, names: [] };
  }
}

function renderSplitPreview() {
  const doc = activeDoc();
  const preview = splitPreviewModel();
  ui.splitPreview.replaceChildren();
  if (!doc) {
    ui.splitPreview.append(make('span', 'pdf-name-chip', 'Add a PDF to preview output names.'));
    return;
  }
  if (doc.encrypted) {
    ui.splitPreview.append(make('span', 'pdf-name-chip pdf-name-chip--error', 'Unlock the password on the Security tab first.'));
    return;
  }
  if (preview.error) {
    ui.splitPreview.append(make('span', 'pdf-name-chip pdf-name-chip--error', preview.error));
    return;
  }
  const shown = preview.names.slice(0, 12);
  shown.forEach((name) => ui.splitPreview.append(make('span', 'pdf-name-chip', name)));
  if (preview.names.length > shown.length) {
    ui.splitPreview.append(make('span', 'pdf-name-chip', `+${preview.names.length - shown.length} more`));
  }
}

function renderSplit() {
  const doc = activeDoc();
  const mode = pdf.settings.split.mode;
  ui.splitBadge.textContent = mode === 'explode' ? 'One per page' : 'Custom ranges';
  renderDocPills(ui.splitDocList, null);
  renderPills(ui.splitMode, [
    { value: 'ranges', label: 'Custom ranges' },
    { value: 'explode', label: 'One PDF per page' }
  ], mode, (value) => {
    pdf.settings.split.mode = value;
    renderAll();
  }, pdf.processing);
  ui.splitRangesField.hidden = mode === 'explode';
  syncInput(ui.splitRanges, pdf.settings.split.ranges);
  ui.splitRanges.disabled = pdf.processing || !doc || doc.encrypted;
  if (doc && !pdf.settings.split.ranges && doc.pageCount) {
    pdf.settings.split.ranges = `1-${doc.pageCount}`;
    syncInput(ui.splitRanges, pdf.settings.split.ranges);
  }
  renderSplitPreview();
}

/* ---------- Security ---------- */

function renderSecurity() {
  const sec = pdf.settings.security;
  ui.securityBadge.textContent = SECURITY_BADGE[sec.action] || 'AES-256';
  renderPills(ui.securityAction, SECURITY_ACTIONS, sec.action, (value) => {
    sec.action = value;
    renderAll();
  }, pdf.processing);
  ui.secEncrypt.hidden = sec.action !== 'encrypt';
  ui.secDecrypt.hidden = sec.action !== 'decrypt';
  ui.secWatermark.hidden = sec.action !== 'watermark';
  ui.secCompress.hidden = sec.action !== 'compress';

  syncInput(ui.encryptPassword, sec.password);
  syncInput(ui.decryptPassword, sec.currentPassword);
  ui.encryptPassword.disabled = pdf.processing;
  ui.decryptPassword.disabled = pdf.processing;

  syncInput(ui.watermarkText, sec.watermarkText);
  syncInput(ui.watermarkOpacity, sec.opacity);
  ui.watermarkText.disabled = pdf.processing;
  ui.watermarkOpacity.disabled = pdf.processing;
  ui.watermarkOpacity.style.setProperty('--range-progress', `${((sec.opacity - 5) / 55) * 100}%`);
  ui.watermarkOpacityValue.textContent = `${sec.opacity}%`;
  renderPills(ui.watermarkPosition, [
    { value: 'center', label: 'Center' },
    { value: 'corner', label: 'Corner' },
    { value: 'tile', label: 'Tile' }
  ], sec.position, (value) => {
    sec.position = value;
    renderAll();
  }, pdf.processing);

  renderPills(ui.compressLevel, [
    { value: 'light', label: 'Light' },
    { value: 'medium', label: 'Balanced' },
    { value: 'strong', label: 'Strong' }
  ], sec.compressLevel, (value) => {
    sec.compressLevel = value;
    renderAll();
  }, pdf.processing);
}

/* ---------- Extras ---------- */

function addPdfImages(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  let added = 0;
  let skipped = 0;
  let tooLarge = 0;
  files.forEach((file) => {
    if (pdf.images.length >= MAX_FILES) { skipped += 1; return; }
    if (!isSupportedImage(file)) { skipped += 1; return; }
    if (file.size > MAX_BYTES) { tooLarge += 1; return; }
    pdf.images.push({
      id: pdf.nextImageId,
      file,
      name: file.name,
      size: file.size,
      url: URL.createObjectURL(file)
    });
    pdf.nextImageId += 1;
    added += 1;
  });
  const notes = [];
  if (added) notes.push(`Added ${plural(added, 'image', 'images')}.`);
  if (skipped) notes.push(`${plural(skipped, 'file was', 'files were')} skipped.`);
  if (tooLarge) notes.push(`${plural(tooLarge, 'file is', 'files are')} over 40 MB.`);
  if (notes.length) showToast(notes.join(' '));
  renderAll();
}

function renderExtras() {
  const ex = pdf.settings.extras;
  ui.extrasBadge.textContent = ex.action === 'photos' ? 'Photos' : 'Page images';
  renderPills(ui.extrasAction, EXTRA_ACTIONS, ex.action, (value) => {
    ex.action = value;
    renderAll();
  }, pdf.processing);
  ui.photosSection.hidden = ex.action !== 'photos';
  ui.exportSection.hidden = ex.action !== 'export';

  ui.imagesEmpty.hidden = pdf.images.length > 0;
  const fragment = document.createDocumentFragment();
  pdf.images.forEach((image) => {
    const row = make('div', 'pdf-doc-row pdf-image-row');
    row.dataset.pdfImageId = String(image.id);
    row.setAttribute('role', 'listitem');
    const grip = makeGrip('Drag to change page order');
    const thumb = make('span', 'pdf-doc-thumb');
    const img = document.createElement('img');
    img.src = image.url;
    img.alt = '';
    thumb.append(img);
    const main = make('div', 'pdf-doc-main');
    main.append(
      make('span', 'pdf-doc-name', image.name),
      make('span', 'pdf-doc-meta', formatBytes(image.size))
    );
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'icon-btn pdf-row-remove';
    remove.dataset.pdfImageRemove = String(image.id);
    remove.setAttribute('aria-label', `Remove ${image.name}`);
    remove.title = 'Remove image';
    remove.disabled = pdf.processing;
    remove.append(icon('x', 16));
    row.append(grip, thumb, main, remove);
    fragment.append(row);
  });
  ui.imagesList.replaceChildren(...fragment.childNodes);

  ui.imageChooseBtn.disabled = pdf.processing;
  renderPills(ui.pageSize, [
    { value: 'a4', label: 'A4' },
    { value: 'letter', label: 'Letter' },
    { value: 'auto', label: 'Auto' }
  ], ex.pageSize, (value) => {
    ex.pageSize = value;
    renderAll();
  }, pdf.processing);
  syncInput(ui.maxMb, ex.maxMb);
  ui.maxMb.disabled = pdf.processing;

  renderDocPills(ui.exportDocList, null);
  renderPills(ui.exportFormat, [
    { value: 'png', label: 'PNG' },
    { value: 'jpg', label: 'JPG' }
  ], ex.exportFormat, (value) => {
    ex.exportFormat = value;
    renderAll();
  }, pdf.processing);
  syncInput(ui.exportPages, ex.exportPages);
  ui.exportPages.disabled = pdf.processing;
}

/* ---------- History ---------- */

function renderHistory() {
  ui.historyClearBtn.hidden = pdf.history.length === 0;
  if (!pdf.history.length) {
    ui.historyList.replaceChildren(make('li', 'av-history-empty', 'No PDF jobs yet. Finished, failed, and extracted files show up here.'));
    return;
  }
  const labels = { done: 'Done', error: 'Failed', queued: 'Queued', converting: 'Working' };
  const fragment = document.createDocumentFragment();
  pdf.history.forEach((record) => {
    const item = make('li', `av-history-item is-${record.status}`);
    const when = new Date(record.at);
    const timeText = Number.isFinite(when.getTime())
      ? when.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '';
    const copy = make('span', 'av-history-copy');
    copy.append(
      make('strong', 'av-history-title', record.title),
      make('span', 'av-history-meta', [record.detail, timeText].filter(Boolean).join(' · '))
    );
    item.append(make('span', 'av-history-status', labels[record.status] || 'Job'), copy);
    fragment.append(item);
  });
  ui.historyList.replaceChildren(fragment);
}

/* ---------- CTA model ---------- */

function getCtaModel() {
  const doc = activeDoc();
  const busyNote = 'Wait for the current PDF job to finish.';
  if (pdf.processing) {
    return { label: 'Working…', icon: 'arrow-right', disabled: true, note: busyNote, hold: false, taskLabel: '', sourceName: '', runner: null };
  }

  if (pdf.activeTab === 'pages') {
    if (!doc) return { label: 'Save edited PDF', icon: 'arrow-right', disabled: true, note: 'Add a PDF to get started.', hold: false, runner: null };
    if (doc.encrypted) return { label: 'Save edited PDF', icon: 'arrow-right', disabled: true, note: 'Remove the password on the Security tab first.', hold: false, runner: null };
    if (!doc.pages.length) return { label: 'Save edited PDF', icon: 'arrow-right', disabled: true, note: 'Keep at least one page.', hold: false, runner: null };
    const pages = doc.pages.map((page) => ({ index: page.index, rotation: page.rotation }));
    const changed = pages.some((page, i) => page.index !== i || page.rotation !== 0);
    return {
      label: 'Save edited PDF',
      icon: 'check',
      disabled: false,
      note: changed
        ? `${doc.pages.length} pages ready. Saves a copy; the original PDF stays unchanged.`
        : `${plural(doc.pages.length, 'page', 'pages')} ready. Rotate, delete, or drag pages, then save a copy.`,
      hold: false,
      taskLabel: 'Pages',
      sourceName: doc.name,
      inputSize: doc.size,
      runner: async (onProgress) => {
        const eng = await getEngine();
        const bytes = await eng.editPdfPages(doc.bytes, pages, onProgress);
        return [{ name: `${baseNameOf(doc.name)}-edited.pdf`, bytes, format: 'pdf' }];
      }
    };
  }

  if (pdf.activeTab === 'merge') {
    if (pdf.docs.length < 2) {
      return { label: 'Merge PDFs', icon: 'layers', disabled: true, note: 'Add at least two PDFs to merge.', hold: false, runner: null };
    }
    const entries = [];
    let problem = null;
    for (const item of pdf.docs) {
      if (item.encrypted) { problem = `Unlock ${item.name} on the Security tab first.`; break; }
      const ranges = mergeRangeValue(item);
      try {
        parseRanges(ranges, item.pageCount);
      } catch (error) {
        problem = `${item.name}: ${error.message}`;
        break;
      }
      entries.push({ bytes: item.bytes, ranges });
    }
    if (problem) return { label: 'Merge PDFs', icon: 'layers', disabled: true, note: problem, hold: false, runner: null };
    const sourceName = pdf.docs.map((item) => item.name).join(', ');
    const inputSize = pdf.docs.reduce((sum, item) => sum + item.size, 0);
    return {
      label: 'Merge PDFs',
      icon: 'layers',
      disabled: false,
      note: `${plural(pdf.docs.length, 'document', 'documents')} in the merge order. Pages use each row's page ranges.`,
      hold: false,
      taskLabel: 'Merge',
      sourceName,
      inputSize,
      runner: async (onProgress) => {
        const eng = await getEngine();
        const bytes = await eng.mergePdfs(entries, onProgress);
        return [{ name: `${baseNameOf(pdf.docs[0].name)}-merged.pdf`, bytes, format: 'pdf' }];
      }
    };
  }

  if (pdf.activeTab === 'split') {
    if (!doc) return { label: pdf.settings.split.mode === 'explode' ? 'Split into single pages' : 'Split PDF', icon: 'cut', disabled: true, note: 'Add a PDF to split.', hold: false, runner: null };
    if (doc.encrypted) return { label: 'Split PDF', icon: 'cut', disabled: true, note: 'Remove the password on the Security tab first.', hold: false, runner: null };
    const preview = splitPreviewModel();
    if (preview.error) return { label: 'Split PDF', icon: 'cut', disabled: true, note: preview.error, hold: false, runner: null };
    const mode = pdf.settings.split.mode;
    const ranges = pdf.settings.split.ranges;
    const label = mode === 'explode' ? 'Split into single pages' : 'Split PDF';
    return {
      label,
      icon: 'cut',
      disabled: false,
      note: mode === 'explode'
        ? `Creates ${plural(doc.pageCount, 'separate PDF', 'separate PDFs')}, one for each page.`
        : `Creates ${plural(preview.names.length, 'PDF', 'PDFs')} from ${doc.name}.`,
      hold: false,
      taskLabel: 'Split',
      sourceName: doc.name,
      inputSize: doc.size,
      runner: async (onProgress) => {
        const eng = await getEngine();
        return eng.splitPdf(doc.bytes, { mode, ranges, baseName: baseNameOf(doc.name) }, onProgress);
      }
    };
  }

  if (pdf.activeTab === 'security') {
    const sec = pdf.settings.security;
    const base = doc ? baseNameOf(doc.name) : 'document';
    const baseModel = { hold: false, taskLabel: 'Security', sourceName: doc ? doc.name : 'PDF', inputSize: doc ? doc.size : 0 };
    if (!doc) return { ...baseModel, label: 'Encrypt PDF', icon: 'shield', disabled: true, note: 'Add a PDF to get started.', runner: null };
    if (doc.encrypted && sec.action !== 'decrypt') {
      return { ...baseModel, label: 'Encrypt PDF', icon: 'shield', disabled: true, note: 'This PDF is already password protected. Remove the password first.', runner: null };
    }
    if (sec.action === 'encrypt') {
      if (!sec.password) return { ...baseModel, label: 'Encrypt PDF', icon: 'shield', disabled: true, note: 'Enter a new password to encrypt this PDF.', runner: null };
      return {
        ...baseModel,
        label: 'Encrypt PDF',
        icon: 'shield',
        disabled: false,
        note: 'Saves a password-protected copy with AES-256 encryption. Keep the password safe.',
        taskLabel: 'Password',
        runner: async () => {
          const eng = await getEngine();
          const bytes = await eng.encryptPdf(doc.bytes, sec.password);
          return [{ name: `${base}-protected.pdf`, bytes, format: 'pdf' }];
        }
      };
    }
    if (sec.action === 'decrypt') {
      if (!sec.currentPassword) return { ...baseModel, label: 'Hold to remove password', icon: 'shield', disabled: true, note: 'Enter the current password, then hold the button to confirm.', hold: true, runner: null };
      return {
        ...baseModel,
        label: 'Hold to remove password',
        icon: 'shield',
        disabled: false,
        note: 'Removes password protection permanently from a new copy. Hold the primary button to confirm.',
        hold: true,
        taskLabel: 'Remove password',
        runner: async () => {
          const eng = await getEngine();
          const bytes = await eng.decryptPdf(doc.bytes, sec.currentPassword);
          return [{ name: `${base}-unlocked.pdf`, bytes, format: 'pdf' }];
        }
      };
    }
    if (sec.action === 'watermark') {
      if (!sec.watermarkText.trim()) return { ...baseModel, label: 'Add watermark', icon: 'edit', disabled: true, note: 'Enter watermark text.', runner: null };
      return {
        ...baseModel,
        label: 'Add watermark',
        icon: 'edit',
        disabled: false,
        note: `Adds “${sec.watermarkText.trim()}” on every page at ${sec.opacity}% opacity (${sec.position}).`,
        taskLabel: 'Watermark',
        runner: async (onProgress) => {
          const eng = await getEngine();
          const bytes = await eng.addWatermark(doc.bytes, {
            text: sec.watermarkText.trim(),
            opacity: sec.opacity / 100,
            position: sec.position
          }, onProgress);
          return [{ name: `${base}-watermarked.pdf`, bytes, format: 'pdf' }];
        }
      };
    }
    return {
      ...baseModel,
      label: 'Compress PDF',
      icon: 'compress',
      disabled: false,
      note: `Rasterizes pages to JPEG at the ${sec.compressLevel} level. Text PDFs can grow; scanned PDFs usually get smaller.`,
      taskLabel: 'Compress',
      runner: async (onProgress) => {
        const eng = await getEngine();
        const bytes = await eng.compressPdf(doc.bytes, { level: sec.compressLevel }, onProgress);
        return [{ name: `${base}-compressed.pdf`, bytes, format: 'pdf' }];
      }
    };
  }

  // Extras
  const ex = pdf.settings.extras;
  if (ex.action === 'photos') {
    if (!pdf.images.length) {
      return { label: 'Create PDF from photos', icon: 'image', disabled: true, note: 'Add images to make a PDF.', hold: false, runner: null };
    }
    const sourceName = pdf.images.length === 1 ? pdf.images[0].name : `${pdf.images.length} images`;
    const inputSize = pdf.images.reduce((sum, image) => sum + image.size, 0);
    return {
      label: 'Create PDF from photos',
      icon: 'image',
      disabled: false,
      note: `${plural(pdf.images.length, 'image', 'images')} · ${ex.pageSize === 'a4' ? 'A4' : ex.pageSize === 'letter' ? 'Letter' : 'Auto size'} · max ${ex.maxMb} MB.`,
      hold: false,
      taskLabel: 'Photos to PDF',
      sourceName,
      inputSize,
      runner: async (onProgress) => {
        const eng = await getEngine();
        const bytes = await eng.photosToPdf(pdf.images.map((image) => image.file), { pageSize: ex.pageSize, maxMb: ex.maxMb }, onProgress);
        return [{ name: 'photos.pdf', bytes, format: 'pdf' }];
      }
    };
  }
  if (!doc) return { label: 'Export pages as images', icon: 'image', disabled: true, note: 'Add a PDF to export pages.', hold: false, runner: null };
  if (doc.encrypted) return { label: 'Export pages as images', icon: 'image', disabled: true, note: 'Remove the password on the Security tab first.', hold: false, runner: null };
  let pages = null;
  if (ex.exportPages.trim()) {
    try {
      pages = parseRanges(ex.exportPages, doc.pageCount);
    } catch (error) {
      return { label: 'Export pages as images', icon: 'image', disabled: true, note: error.message, hold: false, runner: null };
    }
  }
  const count = pages ? pages.length : doc.pageCount;
  const format = ex.exportFormat;
  return {
    label: 'Export pages as images',
    icon: 'image',
    disabled: false,
    note: `Exports ${plural(count, 'page', 'pages')} from ${doc.name} as ${format === 'jpg' ? 'JPG' : 'PNG'} files.`,
    hold: false,
    taskLabel: 'Export images',
    sourceName: doc.name,
    inputSize: doc.size,
    runner: async (onProgress) => {
      const eng = await getEngine();
      return eng.exportPagesAsImages(doc.bytes, { format, pages, baseName: baseNameOf(doc.name) }, onProgress);
    }
  };
}

function renderCta() {
  if (!ui) return;
  const btn = ui.ctaBtn;
  const running = pdf.processing && pdf.run ? pdf.jobs.find((job) => job.id === pdf.run.jobId) : null;
  if (running) {
    const pct = Math.round(clamp(running.progress, 0, 1) * 100);
    btn.classList.add('is-converting');
    btn.classList.remove('is-done', 'is-holding');
    btn.disabled = false;
    btn.setAttribute('aria-busy', 'true');
    btn.setAttribute('aria-disabled', 'true');
    ui.ctaJob.textContent = running.sourceName || running.taskLabel;
    ui.ctaPct.textContent = `${pct}%`;
    ui.ctaFill.style.width = `${pct}%`;
    ui.actionNote.textContent = `Working on ${running.taskLabel.toLowerCase()} for ${running.sourceName}. Keep this tab open.`;
    return;
  }
  const model = getCtaModel();
  btn.classList.remove('is-converting', 'is-done');
  if (!pdf.holding) btn.classList.remove('is-holding');
  btn.disabled = Boolean(model.disabled);
  btn.setAttribute('aria-busy', 'false');
  btn.setAttribute('aria-disabled', String(Boolean(model.disabled)));
  ui.ctaLabel.textContent = pdf.holding ? 'Keep holding…' : model.label;
  ui.ctaIcon.setAttribute('href', `#icon-${model.icon || 'arrow-right'}`);
  ui.actionNote.textContent = model.note;
}

/* ---------- Job runner ---------- */

function normalizeOutputs(raw, model) {
  const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.outputs) ? raw.outputs : [raw]);
  return list.filter(Boolean).map((item, index) => {
    const format = String(item.format || 'pdf').toLowerCase().replace('jpeg', 'jpg');
    const mime = format === 'pdf' ? 'application/pdf' : format === 'png' ? 'image/png' : 'image/jpeg';
    const bytes = item.bytes instanceof Uint8Array ? item.bytes : (item.bytes instanceof ArrayBuffer ? new Uint8Array(item.bytes) : null);
    const blob = item.blob || new Blob(bytes ? [bytes] : [], { type: mime });
    const ext = format === 'jpg' ? 'jpg' : format;
    const fallback = `${String(model.taskLabel || 'pdf').toLowerCase().replace(/\s+/g, '-')}-${index + 1}.${ext}`;
    return {
      blob,
      name: item.name || fallback,
      format: ext,
      size: blob.size,
      url: URL.createObjectURL(blob)
    };
  });
}

function pushHistory(job) {
  const outputText = job.outputs.length === 1
    ? job.outputs[0].name
    : `${job.outputs.length} files`;
  const totalSize = job.outputs.reduce((sum, output) => sum + (output.size || 0), 0);
  const detail = job.status === 'error'
    ? `${job.taskLabel} · ${job.error || 'Failed'}`
    : `${job.taskLabel} · ${formatBytes(totalSize)}${job.outputs.length > 1 ? ` · ${job.outputs.map((o) => o.name).slice(0, 2).join(', ')}${job.outputs.length > 2 ? '…' : ''}` : ''}`;
  pdf.history.unshift({
    id: job.id,
    title: `${job.sourceName} → ${outputText}`,
    status: job.status,
    at: Date.now(),
    detail
  });
  if (pdf.history.length > 40) pdf.history.length = 40;
}

async function startJob(model) {
  if (pdf.processing) { showToast('Wait for the current PDF job to finish.'); return; }
  if (!model || !model.runner) return;
  const job = {
    id: pdf.nextId,
    taskLabel: model.taskLabel,
    sourceName: model.sourceName,
    inputLabel: model.inputLabel || '',
    inputSize: model.inputSize || 0,
    createdAt: Date.now(),
    status: 'converting',
    progress: 0.02,
    outputs: [],
    error: null
  };
  pdf.nextId += 1;
  pdf.jobs.push(job);
  pdf.processing = true;
  pdf.run = { jobId: job.id, total: 1, finished: 0 };
  logEvent(`PDF job: ${job.taskLabel} (${job.sourceName})`);
  renderAll();

  const tick = (progress) => {
    job.progress = clamp(Number(progress) || 0, 0.02, 0.99);
    renderCta();
    updateQueueViews();
    renderLibrary();
  };

  try {
    const raw = await model.runner(tick);
    job.outputs = normalizeOutputs(raw, model);
    if (!job.outputs.length) throw new Error('The job finished without an output file.');
    job.status = 'done';
    job.progress = 1;
    pushHistory(job);
    persistPdfJob(job);
    logEvent(`PDF done: ${job.taskLabel} (${job.outputs.length} outputs)`);
    pdf.processing = false;
    pdf.run = null;
    renderAll();
    showToast(`${job.taskLabel} done. Download it from the queue or Library.`);
  } catch (error) {
    job.status = 'error';
    job.progress = 0;
    job.error = error && error.message ? error.message : 'The PDF job failed.';
    pushHistory(job);
    persistPdfJob(job);
    logEvent(`PDF failed: ${job.taskLabel}`);
    pdf.processing = false;
    pdf.run = null;
    renderAll();
    showToast(job.error);
  }
}

function runCta() {
  if (pdf.processing) return;
  if (pdf.activeTab === 'security' && pdf.settings.security.action === 'decrypt') return;
  const model = getCtaModel();
  if (model.disabled || !model.runner) return;
  startJob(model);
}

/* ---------- Per-page origin-aware menu ---------- */

function closePageMenu(restoreFocus = false) {
  if (!ui || !ui.pageMenu) return;
  if (pageHoldTimer) { window.clearTimeout(pageHoldTimer); pageHoldTimer = null; }
  const trigger = pdf.docMenu && pdf.docMenu.trigger;
  pdf.docMenu = null;
  ui.pageMenu.classList.remove('is-open');
  ui.pageMenu.setAttribute('aria-hidden', 'true');
  ui.pageMenu.replaceChildren();
  if (trigger) {
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus && trigger.isConnected) trigger.focus({ preventScroll: true });
  }
}

function openPageMenu(sourceIndex, trigger) {
  const doc = activeDoc();
  if (!doc || doc.encrypted) return;
  closePageMenu(false);
  const menu = ui.pageMenu;
  const item = (action, label, iconName) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'context-item';
    button.setAttribute('role', 'menuitem');
    button.dataset.pdfPageAction = action;
    button.dataset.pdfPageIndex = String(sourceIndex);
    button.append(icon(iconName, 17));
    const span = document.createElement('span');
    span.textContent = label;
    button.append(span);
    return button;
  };
  menu.append(
    item('rotate-right', 'Rotate 90° right', 'chevron-right'),
    item('rotate-180', 'Rotate 180°', 'arrow-right'),
    item('rotate-left', 'Rotate 90° left', 'chevron-left'),
    item('extract', 'Extract this page', 'layers')
  );
  const sep = make('div', 'context-sep');
  sep.setAttribute('role', 'separator');
  const hold = document.createElement('button');
  hold.type = 'button';
  hold.className = 'context-item pdf-menu-hold';
  hold.setAttribute('role', 'menuitem');
  hold.dataset.pdfPageDelete = String(sourceIndex);
  const fill = make('span', 'pdf-menu-fill');
  fill.setAttribute('aria-hidden', 'true');
  const label = make('span', 'pdf-menu-label', 'Hold to delete page');
  hold.append(icon('x', 17), fill, label);
  menu.append(sep, hold);

  pdf.docMenu = { sourceIndex, trigger, label, hold };
  trigger.setAttribute('aria-expanded', 'true');
  menu.classList.remove('is-open');
  menu.style.left = '0px';
  menu.style.top = '0px';
  const menuRect = menu.getBoundingClientRect();
  const triggerRect = trigger.getBoundingClientRect();
  const margin = 8;
  let left = triggerRect.right - menuRect.width;
  left = Math.max(margin, Math.min(left, window.innerWidth - menuRect.width - margin));
  let top = triggerRect.bottom + margin;
  let originY = 'top';
  if (top + menuRect.height > window.innerHeight - margin) {
    top = triggerRect.top - menuRect.height - margin;
    originY = 'bottom';
    if (top < margin) top = margin;
  }
  const originX = Math.abs(left + menuRect.width - triggerRect.right) <= 24 ? 'right' : 'left';
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
  menu.style.transformOrigin = `${originX} ${originY}`;
  menu.setAttribute('aria-hidden', 'false');
  window.requestAnimationFrame(() => {
    if (pdf.docMenu && pdf.docMenu.sourceIndex === sourceIndex) {
      menu.classList.add('is-open');
      const first = menu.querySelector('.context-item');
      if (first) first.focus({ preventScroll: true });
    }
  });
}

function resetMenuHold() {
  if (pageHoldTimer) { window.clearTimeout(pageHoldTimer); pageHoldTimer = null; }
  if (!pdf.docMenu || !pdf.docMenu.hold) return;
  pdf.docMenu.hold.classList.remove('is-holding');
  pdf.docMenu.label.textContent = 'Hold to delete page';
}

function deletePageFromMenu(sourceIndex) {
  const doc = activeDoc();
  if (!doc) return;
  if (doc.pages.length <= 1) { showToast('Keep at least one page.'); return; }
  doc.pages = doc.pages.filter((page) => page.index !== sourceIndex);
  doc.selected.delete(sourceIndex);
  if (doc.activePage === sourceIndex) doc.activePage = doc.pages.length ? doc.pages[0].index : null;
  closePageMenu(false);
  renderPdf();
}

/* ---------- Drag reorder ---------- */

function clearDragClasses(container) {
  container.querySelectorAll('.is-dragover').forEach((el) => el.classList.remove('is-dragover'));
}

function bindReorder(container, type) {
  if (!container) return;
  container.addEventListener('dragstart', (event) => {
    const grip = event.target instanceof Element ? event.target.closest('.pdf-grip') : null;
    if (!grip) { event.preventDefault(); return; }
    const row = grip.closest(type === 'doc' ? '.pdf-doc-row' : (type === 'image' ? '.pdf-image-row' : '.pdf-page-card'));
    if (!row) return;
    if (type === 'page') {
      pdf.drag = { type, docId: Number(row.dataset.pdfDocId), source: Number(row.dataset.pdfPageIndex) };
    } else if (type === 'doc') {
      pdf.drag = { type, id: Number(row.dataset.pdfDocId) };
    } else {
      pdf.drag = { type, id: Number(row.dataset.pdfImageId) };
    }
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', 'reorder');
    }
  });
  container.addEventListener('dragover', (event) => {
    if (!pdf.drag || pdf.drag.type !== type) return;
    const selector = type === 'doc' ? '.pdf-doc-row' : (type === 'image' ? '.pdf-image-row' : '.pdf-page-card');
    const row = event.target instanceof Element ? event.target.closest(selector) : null;
    if (!row) return;
    if (type === 'page' && Number(row.dataset.pdfDocId) !== pdf.drag.docId) return;
    event.preventDefault();
    clearDragClasses(container);
    row.classList.add('is-dragover');
  });
  container.addEventListener('dragleave', (event) => {
    if (!container.contains(event.relatedTarget)) clearDragClasses(container);
  });
  container.addEventListener('drop', (event) => {
    if (!pdf.drag || pdf.drag.type !== type) return;
    const selector = type === 'doc' ? '.pdf-doc-row' : (type === 'image' ? '.pdf-image-row' : '.pdf-page-card');
    const row = event.target instanceof Element ? event.target.closest(selector) : null;
    if (!row) return;
    event.preventDefault();
    clearDragClasses(container);
    if (type === 'page') {
      const doc = activeDoc();
      if (!doc || Number(row.dataset.pdfDocId) !== pdf.drag.docId) { pdf.drag = null; return; }
      const targetSource = Number(row.dataset.pdfPageIndex);
      const from = doc.pages.findIndex((page) => page.index === pdf.drag.source);
      const to = doc.pages.findIndex((page) => page.index === targetSource);
      if (from >= 0 && to >= 0 && from !== to) {
        const [moved] = doc.pages.splice(from, 1);
        doc.pages.splice(to, 0, moved);
      }
    } else if (type === 'doc') {
      const from = pdf.docs.findIndex((doc) => doc.id === pdf.drag.id);
      const to = pdf.docs.findIndex((doc) => doc.id === Number(row.dataset.pdfDocId));
      if (from >= 0 && to >= 0 && from !== to) {
        const [moved] = pdf.docs.splice(from, 1);
        pdf.docs.splice(to, 0, moved);
      }
    } else {
      const from = pdf.images.findIndex((image) => image.id === pdf.drag.id);
      const to = pdf.images.findIndex((image) => image.id === Number(row.dataset.pdfImageId));
      if (from >= 0 && to >= 0 && from !== to) {
        const [moved] = pdf.images.splice(from, 1);
        pdf.images.splice(to, 0, moved);
      }
    }
    pdf.drag = null;
    renderAll();
  });
  container.addEventListener('dragend', () => {
    pdf.drag = null;
    clearDragClasses(container);
  });
}

/* ---------- CTA hold-to-confirm ---------- */

function cancelCtaHold() {
  if (ctaHoldTimer) { window.clearTimeout(ctaHoldTimer); ctaHoldTimer = null; }
  if (!pdf.holding) return;
  pdf.holding = false;
  if (ui) {
    ui.ctaBtn.classList.remove('is-holding');
    renderCta();
  }
}

function startCtaHold(event) {
  if (event && event.type === 'pointerdown' && event.button !== 0) return;
  if (!ui || pdf.processing || !ui.ctaBtn || ui.ctaBtn.disabled) return;
  if (pdf.activeTab !== 'security' || pdf.settings.security.action !== 'decrypt') return;
  if (pdf.holding) return;
  pdf.holding = true;
  ui.ctaBtn.classList.add('is-holding');
  ui.ctaLabel.textContent = 'Keep holding…';
  ctaHoldTimer = window.setTimeout(() => {
    ctaHoldTimer = null;
    pdf.holding = false;
    ui.ctaBtn.classList.remove('is-holding');
    const model = getCtaModel();
    if (!model.disabled && model.runner) startJob(model);
  }, 650);
}

/* ---------- Render ---------- */

function renderPdf() {
  if (!ui) return;
  const tab = TABS.includes(pdf.activeTab) ? pdf.activeTab : 'pages';
  pdf.activeTab = tab;
  const tabIndex = TABS.indexOf(tab);
  ui.tabs.style.setProperty('--seg-index', String(tabIndex));
  ui.tabButtons.forEach((button) => {
    const active = button.dataset.pdfTab === tab;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
  });
  TABS.forEach((name) => {
    const panel = ui.panels[name];
    if (panel) panel.hidden = name !== tab;
  });
  ui.dropCard.hidden = tab === 'extras';
  renderPages();
  renderMerge();
  renderSplit();
  renderSecurity();
  renderExtras();
  renderHistory();
  renderCta();
}

function renderPdfProgress() {
  if (!ui) return;
  renderCta();
  updateQueueViews();
  renderLibrary();
}

/* ---------- Events ---------- */

function selectTab(next, focus = false) {
  if (!TABS.includes(next) || next === pdf.activeTab) return;
  closePageMenu(false);
  pdf.activeTab = next;
  renderPdf();
  if (focus) {
    const button = ui.tabButtons.find((item) => item.dataset.pdfTab === next);
    if (button) button.focus({ preventScroll: true });
  }
}

function bindEvents() {
  ui.tabButtons.forEach((button) => {
    button.addEventListener('click', () => selectTab(button.dataset.pdfTab));
  });
  ui.tabs.addEventListener('keydown', (event) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    let index = TABS.indexOf(pdf.activeTab);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') index = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') index = (index + 1) % TABS.length;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = TABS.length - 1;
    selectTab(TABS[index], true);
  });

  ui.dropzone.addEventListener('click', () => ui.fileInput.click());
  ui.fileInput.addEventListener('change', () => {
    handlePdfFiles(ui.fileInput.files);
    ui.fileInput.value = '';
  });
  ['dragenter', 'dragover'].forEach((type) => {
    ui.dropzone.addEventListener(type, (event) => {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      ui.dropzone.classList.add('is-dragover');
    });
  });
  ui.dropzone.addEventListener('dragleave', (event) => {
    if (!ui.dropzone.contains(event.relatedTarget)) ui.dropzone.classList.remove('is-dragover');
  });
  ui.dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    ui.dropzone.classList.remove('is-dragover');
    if (event.dataTransfer && event.dataTransfer.files) handlePdfFiles(event.dataTransfer.files);
  });

  ui.pagesList.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const menuBtn = target.closest('[data-pdf-page-menu]');
    if (menuBtn) {
      event.preventDefault();
      event.stopPropagation();
      const source = Number(menuBtn.dataset.pdfPageMenu);
      if (pdf.docMenu && pdf.docMenu.sourceIndex === source) closePageMenu(true);
      else openPageMenu(source, menuBtn);
      return;
    }
    const toggle = target.closest('[data-pdf-page-toggle]');
    if (!toggle) return;
    const doc = activeDoc();
    if (!doc || pdf.processing) return;
    const source = Number(toggle.dataset.pdfPageToggle);
    doc.activePage = source;
    if (doc.selected.has(source)) doc.selected.delete(source);
    else doc.selected.add(source);
    renderPdf();
  });

  ui.mergeList.addEventListener('input', (event) => {
    const input = event.target instanceof Element ? event.target.closest('[data-merge-range]') : null;
    if (!input) return;
    pdf.settings.merge[Number(input.dataset.mergeRange)] = input.value;
    renderCta();
  });

  ui.splitRanges.addEventListener('input', () => {
    pdf.settings.split.ranges = ui.splitRanges.value;
    renderSplitPreview();
    renderCta();
  });

  ui.rotateLeft.addEventListener('click', () => rotateSelected(-90));
  ui.rotateRight.addEventListener('click', () => rotateSelected(90));
  ui.rotate180.addEventListener('click', () => rotateSelected(180));
  ui.extractBtn.addEventListener('click', extractSelectedPages);
  bindHold(ui.deletePagesBtn, ui.deletePagesLabel, 'Hold to delete selected', deleteSelectedPages);

  ui.encryptPassword.addEventListener('input', () => {
    pdf.settings.security.password = ui.encryptPassword.value;
    renderCta();
  });
  ui.decryptPassword.addEventListener('input', () => {
    pdf.settings.security.currentPassword = ui.decryptPassword.value;
    renderCta();
  });
  ui.watermarkText.addEventListener('input', () => {
    pdf.settings.security.watermarkText = ui.watermarkText.value;
    renderCta();
  });
  ui.watermarkOpacity.addEventListener('input', () => {
    const value = clamp(Number(ui.watermarkOpacity.value) || 18, 5, 60);
    pdf.settings.security.opacity = value;
    ui.watermarkOpacityValue.textContent = `${value}%`;
    ui.watermarkOpacity.style.setProperty('--range-progress', `${((value - 5) / 55) * 100}%`);
    renderCta();
  });

  ui.imageChooseBtn.addEventListener('click', () => ui.imageInput.click());
  ui.imageInput.addEventListener('change', () => {
    addPdfImages(ui.imageInput.files);
    ui.imageInput.value = '';
  });
  ui.imagesList.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-pdf-image-remove]') : null;
    if (!target || pdf.processing) return;
    const id = Number(target.dataset.pdfImageRemove);
    const image = pdf.images.find((item) => item.id === id);
    if (image && image.url) URL.revokeObjectURL(image.url);
    pdf.images = pdf.images.filter((item) => item.id !== id);
    renderAll();
  });
  ui.maxMb.addEventListener('input', () => {
    const raw = Number(ui.maxMb.value);
    pdf.settings.extras.maxMb = Number.isFinite(raw) && raw > 0 ? clamp(raw, 1, 100) : 10;
    renderCta();
  });
  ui.exportPages.addEventListener('input', () => {
    pdf.settings.extras.exportPages = ui.exportPages.value;
    renderCta();
  });

  ui.ctaBtn.addEventListener('click', (event) => {
    if (ui.ctaBtn.classList.contains('is-converting')) return;
    if (pdf.activeTab === 'security' && pdf.settings.security.action === 'decrypt') {
      event.preventDefault();
      return;
    }
    runCta();
  });
  ui.ctaBtn.addEventListener('pointerdown', startCtaHold);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => {
    ui.ctaBtn.addEventListener(type, cancelCtaHold);
  });
  ui.ctaBtn.addEventListener('blur', cancelCtaHold);
  ui.ctaBtn.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    if (pdf.activeTab === 'security' && pdf.settings.security.action === 'decrypt') {
      event.preventDefault();
      if (!event.repeat) startCtaHold(event);
    }
  });
  ui.ctaBtn.addEventListener('keyup', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    if (pdf.activeTab === 'security' && pdf.settings.security.action === 'decrypt') {
      event.preventDefault();
      cancelCtaHold();
    }
  });

  ui.historyClearBtn.addEventListener('click', () => {
    pdf.history = [];
    renderPdf();
  });

  /* Page menu interactions */
  ui.pageMenu.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-pdf-page-action]') : null;
    if (!target) return;
    const doc = activeDoc();
    if (!doc) return;
    const source = Number(target.dataset.pdfPageIndex);
    const action = target.dataset.pdfPageAction;
    if (action === 'extract') {
      doc.selected = new Set([source]);
      doc.activePage = source;
      closePageMenu(false);
      extractSelectedPages();
      return;
    }
    const delta = action === 'rotate-right' ? 90 : action === 'rotate-180' ? 180 : -90;
    rotatePage(doc, source, delta);
    closePageMenu(false);
    renderPdf();
  });
  ui.pageMenu.addEventListener('pointerdown', (event) => {
    const hold = event.target instanceof Element ? event.target.closest('[data-pdf-page-delete]') : null;
    if (!hold || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    if (!pdf.docMenu || pdf.docMenu.hold !== hold || hold.classList.contains('is-holding')) return;
    const source = Number(hold.dataset.pdfPageDelete);
    hold.classList.add('is-holding');
    pdf.docMenu.label.textContent = 'Keep holding…';
    pageHoldTimer = window.setTimeout(() => {
      pageHoldTimer = null;
      deletePageFromMenu(source);
    }, 650);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => {
    ui.pageMenu.addEventListener(type, (event) => {
      const hold = event.target instanceof Element ? event.target.closest('[data-pdf-page-delete]') : null;
      if (hold) resetMenuHold();
    });
  });
  ui.pageMenu.addEventListener('click', (event) => {
    const hold = event.target instanceof Element ? event.target.closest('[data-pdf-page-delete]') : null;
    if (hold) event.preventDefault();
  });
  ui.pageMenu.addEventListener('keydown', (event) => {
    const hold = event.target instanceof Element ? event.target.closest('[data-pdf-page-delete]') : null;
    if (!hold) return;
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (event.repeat || !pdf.docMenu) return;
      const source = Number(hold.dataset.pdfPageDelete);
      hold.classList.add('is-holding');
      pdf.docMenu.label.textContent = 'Keep holding…';
      pageHoldTimer = window.setTimeout(() => {
        pageHoldTimer = null;
        deletePageFromMenu(source);
      }, 650);
    }
  });
  ui.pageMenu.addEventListener('keyup', (event) => {
    const hold = event.target instanceof Element ? event.target.closest('[data-pdf-page-delete]') : null;
    if (hold && (event.key === ' ' || event.key === 'Enter')) {
      event.preventDefault();
      resetMenuHold();
    }
  });

  document.addEventListener('pointerdown', (event) => {
    if (!pdf.docMenu) return;
    const target = event.target;
    if (ui.pageMenu.contains(target)) return;
    if (target instanceof Element && target.closest('button[data-pdf-page-menu]')) return;
    closePageMenu(false);
  }, true);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && pdf.docMenu) {
      event.preventDefault();
      closePageMenu(true);
    }
  });
  window.addEventListener('resize', () => { if (pdf.docMenu) closePageMenu(false); });
  window.addEventListener('scroll', () => { if (pdf.docMenu) closePageMenu(false); }, true);

  bindReorder(ui.pagesList, 'page');
  bindReorder(ui.mergeList, 'doc');
  bindReorder(ui.imagesList, 'image');
}

function initPdf() {
  if (initialized) return;
  cacheUi();
  bindEvents();
  renderPdf();
}

/* ---------- Preset capture and apply ---------- */

function capturePdfSetup() {
  const tab = TABS.includes(pdf.activeTab) ? pdf.activeTab : 'pages';
  const split = pdf.settings.split;
  const sec = pdf.settings.security;
  const ex = pdf.settings.extras;
  const security = {
    action: SECURITY_ACTIONS.some((item) => item.value === sec.action) ? sec.action : 'watermark',
    watermarkText: String(sec.watermarkText || 'Confidential').slice(0, 80),
    opacity: clamp(Number(sec.opacity) || 18, 5, 60),
    position: ['center', 'corner', 'tile'].includes(sec.position) ? sec.position : 'center',
    compressLevel: ['light', 'medium', 'strong'].includes(sec.compressLevel) ? sec.compressLevel : 'medium'
  };
  const extras = {
    action: ex.action === 'export' ? 'export' : 'photos',
    pageSize: ['a4', 'letter', 'auto'].includes(ex.pageSize) ? ex.pageSize : 'a4',
    maxMb: clamp(Number(ex.maxMb) || 10, 1, 100),
    exportFormat: ex.exportFormat === 'jpg' ? 'jpg' : 'png',
    exportPages: String(ex.exportPages || '')
  };
  let summary;
  if (tab === 'merge') {
    summary = 'Merge · Combine PDFs';
  } else if (tab === 'split') {
    summary = split.mode === 'explode' ? 'Split · One PDF per page' : 'Split · Custom ranges';
  } else if (tab === 'security') {
    if (security.action === 'encrypt') summary = 'Add password · AES-256';
    else if (security.action === 'decrypt') summary = 'Remove password · Hold to confirm';
    else if (security.action === 'watermark') summary = `Watermark · ${security.position} · ${security.opacity}%`;
    else summary = `Compress · JPEG raster · ${security.compressLevel}`;
  } else if (tab === 'extras') {
    summary = extras.action === 'export'
      ? `Export images · ${extras.exportFormat.toUpperCase()}${extras.exportPages.trim() ? ` · pages ${extras.exportPages.trim()}` : ''}`
      : `Photos to PDF · ${extras.pageSize.toUpperCase()} · max ${extras.maxMb} MB`;
  } else {
    summary = 'Pages · Organize pages';
  }
  return {
    category: 'pdf',
    summary,
    icon: 'PDF',
    settings: {
      activeTab: tab,
      split: { mode: split.mode === 'explode' ? 'explode' : 'ranges', ranges: String(split.ranges || '') },
      security,
      extras
    }
  };
}

function applyPdfSetup(preset) {
  const source = preset && preset.settings;
  if (!source || typeof source !== 'object') return false;
  const nextTab = TABS.includes(source.activeTab) ? source.activeTab : 'pages';
  if (source.split && typeof source.split === 'object') {
    pdf.settings.split.mode = source.split.mode === 'explode' ? 'explode' : 'ranges';
    if (typeof source.split.ranges === 'string') pdf.settings.split.ranges = source.split.ranges.slice(0, 120);
  }
  if (source.security && typeof source.security === 'object') {
    const sec = pdf.settings.security;
    const sourceSec = source.security;
    if (SECURITY_ACTIONS.some((item) => item.value === sourceSec.action)) sec.action = sourceSec.action;
    if (typeof sourceSec.watermarkText === 'string') sec.watermarkText = sourceSec.watermarkText.slice(0, 80);
    if (Number.isFinite(Number(sourceSec.opacity))) sec.opacity = clamp(Number(sourceSec.opacity), 5, 60);
    if (['center', 'corner', 'tile'].includes(sourceSec.position)) sec.position = sourceSec.position;
    if (['light', 'medium', 'strong'].includes(sourceSec.compressLevel)) sec.compressLevel = sourceSec.compressLevel;
    sec.password = '';
    sec.currentPassword = '';
  }
  if (source.extras && typeof source.extras === 'object') {
    const ex = pdf.settings.extras;
    const sourceEx = source.extras;
    if (sourceEx.action === 'export' || sourceEx.action === 'photos') ex.action = sourceEx.action;
    if (['a4', 'letter', 'auto'].includes(sourceEx.pageSize)) ex.pageSize = sourceEx.pageSize;
    if (Number.isFinite(Number(sourceEx.maxMb))) ex.maxMb = clamp(Number(sourceEx.maxMb), 1, 100);
    if (sourceEx.exportFormat === 'jpg' || sourceEx.exportFormat === 'png') ex.exportFormat = sourceEx.exportFormat;
    if (typeof sourceEx.exportPages === 'string') ex.exportPages = sourceEx.exportPages.slice(0, 120);
  }
  pdf.activeTab = nextTab;
  state.activeToolId = 'pdf-toolkit';
  return true;
}

/* ---------- Persistence and queue clearing ---------- */

async function restorePdfJobsFromDatabase() {
  let records = [];
  try {
    records = await readAllPdfRecords();
  } catch {
    records = [];
  }
  records.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || (a.id || 0) - (b.id || 0));
  records.forEach((record) => {
    const job = restorePdfRecord(record);
    if (!job || pdf.jobs.some((item) => item.id === job.id)) return;
    pdf.jobs.push(job);
    pdf.nextId = Math.max(pdf.nextId, job.id + 1);
    if (job.status === 'done' || job.status === 'error') pushHistory(job);
  });
}

function clearPdfJobs() {
  pdf.jobs.forEach((job) => {
    (job.outputs || []).forEach((output) => {
      if (output.url) URL.revokeObjectURL(output.url);
    });
  });
  pdf.jobs = [];
  clearPersistedPdfJobs();
  renderAll();
}

function resetPdfData() {
  pdf.jobs.forEach((job) => {
    (job.outputs || []).forEach((output) => {
      if (output.url) URL.revokeObjectURL(output.url);
    });
  });
  pdf.jobs = [];
  pdf.history = [];
  pdf.docs = [];
  pdf.images = [];
  pdf.activeDocId = null;
  pdf.nextDocId = 1;
  pdf.nextImageId = 1;
  pdf.docMenu = null;
  clearPersistedPdfJobs();
  renderAll();
}

export {
  initPdf,
  renderPdf,
  renderPdfProgress,
  restorePdfJobsFromDatabase,
  clearPdfJobs,
  resetPdfData,
  handlePdfFiles,
  capturePdfSetup,
  applyPdfSetup
};
