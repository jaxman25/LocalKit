/* Files & Utilities workspaces: Batch Rename, Duplicate Finder, Checksum, Archive. */

import { dom, icon, formatBytes, plural } from '../dom.js';
import { bindHold } from '../ui/hold.js';
import { showToast } from '../ui/toast.js';
import { logEvent } from './logs.js';
import { updateQueueViews } from './queue-view.js';
import { renderLibrary } from './library.js';
import { utils, UTILITY_META, UTILITY_TOOL_IDS } from '../utils/state.js';
import { state } from '../state.js';
import {
  sha256Hex,
  shortHash,
  createZip,
  readZip,
  extractZip,
  read7z,
  extract7z,
  isUnsafeArchivePath,
  normalizeArchivePath,
  UNSAFE_ARCHIVE_MESSAGE,
  MAX_UTIL_FILES,
  MAX_UTIL_BYTES,
  yieldFrame
} from '../utils/engine.js';

let ui = null;
let lastTool = null;
let menuState = { trigger: null };
let renamePlanCache = null;

const $ = (id) => document.getElementById(id);

function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

function setSwitch(button, on) {
  if (!button) return;
  button.classList.toggle('is-on', Boolean(on));
  button.setAttribute('aria-checked', String(Boolean(on)));
}

function switchOn(button) {
  return Boolean(button && button.classList.contains('is-on'));
}

function splitName(name) {
  const value = String(name || '');
  const dot = value.lastIndexOf('.');
  if (dot <= 0) return { base: value, ext: '' };
  return { base: value.slice(0, dot), ext: value.slice(dot + 1) };
}

function formatName(name) {
  return splitName(name).ext.toUpperCase() || 'FILE';
}

function sanitizeFileName(value, fallback) {
  let name = String(value || '').trim();
  name = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-');
  if (!name || name === '.' || name === '..') name = fallback || 'file';
  return name;
}

function sanitizeZipName(value) {
  let name = sanitizeFileName(value, 'archive.zip');
  if (!/\.zip$/i.test(name)) name += '.zip';
  return name;
}

function currentFilter(input) {
  return input ? input.value.trim().toLowerCase() : '';
}

function filterRows(tbody, query) {
  if (!tbody) return 0;
  let visible = 0;
  tbody.querySelectorAll('tr[data-search]').forEach((row) => {
    const show = !query || (row.dataset.search || '').includes(query);
    row.hidden = !show;
    if (show) visible += 1;
  });
  const empty = tbody.querySelector('tr.utils-filter-empty');
  if (empty) empty.hidden = !(query && visible === 0);
  return visible;
}

function renderEmptyRow(tbody, text, colSpan) {
  const row = make('tr', 'utils-empty-row');
  const cell = make('td', 'utils-table-empty', text);
  cell.colSpan = colSpan;
  row.append(cell);
  tbody.append(row);
}

function renderSkeletonRows(tbody, rows, columns) {
  const fragment = document.createDocumentFragment();
  for (let r = 0; r < rows; r += 1) {
    const tr = make('tr', 'utils-skeleton-row');
    for (let c = 0; c < columns; c += 1) {
      const td = make('td');
      const line = make('span', `skeleton utils-skeleton-line${c === columns - 1 ? ' utils-skeleton-line--short' : ''}`);
      td.append(line);
      tr.append(td);
    }
    fragment.append(tr);
  }
  tbody.replaceChildren(fragment);
}

function timeLabel(at) {
  try {
    return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

/* ---------- Outputs, history, library ---------- */

function addOutput({ name, blob, format, source, kind = 'file-text', tool, groupId = '', groupSource = '', groupLabel = '', zipName = '' }) {
  const output = {
    id: utils.nextOutputId,
    name,
    blob,
    size: blob.size,
    url: URL.createObjectURL(blob),
    format: format || formatName(name),
    source: source || '',
    kind,
    tool: tool || utils.activeTool,
    groupId,
    groupSource,
    groupLabel,
    zipName,
    at: Date.now()
  };
  utils.nextOutputId += 1;
  utils.outputs.push(output);
  return output;
}

function removeOutputs(ids) {
  const remove = new Set(ids || []);
  utils.outputs = utils.outputs.filter((output) => {
    if (!remove.has(output.id)) return true;
    try { URL.revokeObjectURL(output.url); } catch {}
    return false;
  });
}

function buildOutputLinks(container, outputs) {
  if (!container) return;
  container.replaceChildren();
  outputs.forEach((output) => {
    const link = document.createElement('a');
    link.className = 'btn btn--small btn--primary utils-download';
    link.href = output.url;
    link.download = output.name;
    link.title = `Download ${output.name}`;
    link.append(icon('download', 14), document.createTextNode(output.name));
    container.append(link);
  });
}

function pushHistory({ title, status = 'done', detail = '' }) {
  utils.history.unshift({
    id: utils.nextHistoryId,
    title,
    status,
    detail,
    at: Date.now()
  });
  utils.nextHistoryId += 1;
  if (utils.history.length > 40) utils.history.length = 40;
  renderHistory();
}

function renderHistory() {
  if (!ui || !ui.historyList) return;
  ui.historyClearBtn.hidden = utils.history.length === 0;
  if (!utils.history.length) {
    ui.historyList.replaceChildren(make('li', 'av-history-empty', 'No utility actions yet. Finished actions show up here.'));
    return;
  }
  const labels = { done: 'Done', error: 'Failed' };
  const fragment = document.createDocumentFragment();
  utils.history.forEach((record) => {
    const item = make('li', `av-history-item is-${record.status === 'error' ? 'error' : 'done'}`);
    const copy = make('span', 'av-history-copy');
    copy.append(
      make('strong', 'av-history-title', record.title),
      make('span', 'av-history-meta', [record.detail, timeLabel(record.at)].filter(Boolean).join(' · '))
    );
    item.append(make('span', 'av-history-status', labels[record.status] || 'Done'), copy);
    fragment.append(item);
  });
  ui.historyList.replaceChildren(fragment);
}

async function copyText(text, successMessage = 'Copied.') {
  const value = String(text || '');
  if (!value) return;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(value);
      showToast(successMessage);
      return;
    }
  } catch {}
  try {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.append(area);
    area.focus();
    area.select();
    area.setSelectionRange(0, value.length);
    const ok = document.execCommand('copy');
    area.remove();
    showToast(ok ? successMessage : 'Could not copy. Select the text and copy it.');
  } catch {
    showToast('Could not copy. Select the text and copy it.');
  }
}

/* ---------- Origin-aware row menu ---------- */

function closeUtilsMenu(restoreFocus = true) {
  if (!ui || !ui.menu) return;
  const trigger = menuState.trigger;
  menuState = { trigger: null };
  ui.menu.classList.remove('is-open');
  ui.menu.setAttribute('aria-hidden', 'true');
  if (trigger) {
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus && trigger.isConnected) trigger.focus({ preventScroll: true });
  }
}

function openUtilsMenu(trigger, items) {
  if (!ui || !ui.menu) return;
  closeUtilsMenu(false);
  const fragment = document.createDocumentFragment();
  items.forEach((item) => {
    if (item.separator) {
      const sep = make('div', 'context-sep');
      sep.setAttribute('role', 'separator');
      fragment.append(sep);
      return;
    }
    const button = make('button', `context-item${item.quiet ? ' context-item--quiet' : ''}`);
    button.type = 'button';
    button.setAttribute('role', 'menuitem');
    if (item.icon) button.append(icon(item.icon, 17));
    button.append(make('span', '', item.label));
    button.addEventListener('click', () => {
      closeUtilsMenu(false);
      item.action();
    });
    fragment.append(button);
  });
  ui.menu.replaceChildren(fragment);
  menuState = { trigger, openedAt: Date.now() };
  trigger.setAttribute('aria-expanded', 'true');
  ui.menu.classList.remove('is-open');
  ui.menu.style.left = '0px';
  ui.menu.style.top = '0px';
  const menuRect = ui.menu.getBoundingClientRect();
  const triggerRect = trigger.getBoundingClientRect();
  const margin = 8;
  const width = menuRect.width;
  const height = menuRect.height;
  let left = triggerRect.right - width;
  left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));
  let top = triggerRect.bottom + margin;
  let originY = 'top';
  if (top + height > window.innerHeight - margin) {
    top = triggerRect.top - height - margin;
    originY = 'bottom';
    if (top < margin) top = margin;
  }
  const originX = Math.abs(left + width - triggerRect.right) <= 24 ? 'right' : 'left';
  ui.menu.style.left = `${Math.round(left)}px`;
  ui.menu.style.top = `${Math.round(top)}px`;
  ui.menu.style.transformOrigin = `${originX} ${originY}`;
  ui.menu.setAttribute('aria-hidden', 'false');
  window.requestAnimationFrame(() => {
    if (menuState.trigger !== trigger) return;
    ui.menu.classList.add('is-open');
    const first = ui.menu.querySelector('.context-item');
    if (first) first.focus({ preventScroll: true });
  });
}

/* ---------- File intake ---------- */

function readDirectoryEntries(reader) {
  return new Promise((resolve, reject) => {
    const all = [];
    const readBatch = () => {
      reader.readEntries((batch) => {
        if (!batch.length) {
          resolve(all);
          return;
        }
        all.push(...batch);
        readBatch();
      }, reject);
    };
    readBatch();
  });
}

async function readDroppedEntry(entry, prefix = '') {
  if (!entry) return [];
  if (entry.isFile) {
    const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
    return [{ file, path: prefix ? `${prefix}/${entry.name}` : entry.name }];
  }
  if (entry.isDirectory) {
    const reader = entry.createReader();
    const entries = await readDirectoryEntries(reader);
    const base = prefix ? `${prefix}/${entry.name}` : entry.name;
    const out = [];
    for (const child of entries) out.push(...await readDroppedEntry(child, base));
    return out;
  }
  return [];
}

async function collectDroppedFiles(dataTransfer) {
  const rawItems = [];
  if (dataTransfer.items && dataTransfer.items.length) {
    for (let i = 0; i < dataTransfer.items.length; i += 1) {
      const item = dataTransfer.items[i];
      if (item.kind !== 'file') continue;
      let entry = null;
      try { entry = item.webkitGetAsEntry ? item.webkitGetAsEntry() : null; } catch {}
      rawItems.push({ item, entry });
    }
  }
  if (rawItems.some((entry) => entry.entry)) {
    const out = [];
    for (const { item, entry } of rawItems) {
      if (entry) out.push(...await readDroppedEntry(entry));
      else {
        const file = item.getAsFile();
        if (file) out.push({ file, path: file.webkitRelativePath || file.name });
      }
    }
    if (out.length) return out;
  }
  return Array.from(dataTransfer.files || []).map((file) => ({ file, path: file.webkitRelativePath || file.name }));
}

function makeFileItem(file, path) {
  const item = {
    id: utils.nextFileId,
    file,
    name: file.name,
    path: path || file.webkitRelativePath || file.name,
    size: file.size,
    type: file.type || '',
    lastModified: file.lastModified || Date.now()
  };
  utils.nextFileId += 1;
  return item;
}

function normalizeIncoming(incoming) {
  const list = [];
  for (const raw of incoming || []) {
    const file = raw instanceof File ? raw : raw && raw.file;
    if (!file) continue;
    list.push({ file, path: raw instanceof File ? (file.webkitRelativePath || file.name) : (raw.path || file.webkitRelativePath || file.name) });
  }
  return list;
}

function addIncoming(targetFiles, incoming) {
  const normalized = normalizeIncoming(incoming);
  const skippedLarge = [];
  const accepted = [];
  for (const entry of normalized) {
    if (entry.file.size > MAX_UTIL_BYTES) {
      skippedLarge.push(entry.file.name);
      continue;
    }
    accepted.push(entry);
  }
  const remaining = Math.max(0, MAX_UTIL_FILES - targetFiles.length);
  const take = accepted.slice(0, remaining);
  const added = take.map((entry) => makeFileItem(entry.file, entry.path));
  targetFiles.push(...added);
  if (skippedLarge.length) showToast(`${skippedLarge.length} file${skippedLarge.length === 1 ? '' : 's'} skipped: the limit is 40 MB each.`);
  if (accepted.length > remaining) showToast(`Only ${MAX_UTIL_FILES} files can be added at a time.`);
  return added.length;
}

function bindDropzone(zone, card, onFiles) {
  if (!zone) return;
  ['dragenter', 'dragover'].forEach((type) => {
    zone.addEventListener(type, (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      zone.classList.add('is-dragover');
    });
  });
  zone.addEventListener('dragleave', (event) => {
    if (!zone.contains(event.relatedTarget)) zone.classList.remove('is-dragover');
  });
  zone.addEventListener('drop', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    zone.classList.remove('is-dragover');
    const incoming = await collectDroppedFiles(event.dataTransfer);
    if (incoming.length) onFiles(incoming);
  });
}

/* ---------- Batch Rename ---------- */

function getRenameOptions() {
  const caseButton = ui.rename.caseGroup.querySelector('.is-active');
  return {
    prefix: ui.rename.prefix.value,
    suffix: ui.rename.suffix.value,
    find: ui.rename.find.value,
    replace: ui.rename.replace.value,
    start: Math.max(1, parseInt(ui.rename.start.value, 10) || 1),
    numbering: switchOn(ui.rename.numberingToggle),
    preserveExt: switchOn(ui.rename.preserveToggle),
    trim: switchOn(ui.rename.trimToggle),
    caseMode: caseButton ? caseButton.dataset.renameCase : 'keep'
  };
}

function buildRenamePlan() {
  const options = getRenameOptions();
  const files = utils.rename.files;
  const plan = files.map((item, index) => {
    const split = splitName(item.name);
    const base = options.preserveExt ? split.base : item.name;
    const ext = options.preserveExt ? split.ext : '';
    let text = base;
    if (options.find) text = text.split(options.find).join(options.replace);
    let next = `${options.prefix}${text}${options.suffix}`;
    if (options.numbering) next += String(options.start + index).padStart(3, '0');
    if (options.caseMode === 'lower') next = next.toLowerCase();
    else if (options.caseMode === 'upper') next = next.toUpperCase();
    if (options.trim) next = next.trim();
    if (options.preserveExt && ext) next = `${next}${next ? '.' : ''}${ext}`;
    let invalid = '';
    if (!next && !(options.preserveExt && ext)) invalid = 'Empty name';
    else if (/[\\/:*?"<>|\u0000-\u001f]/.test(next)) invalid = 'Invalid character';
    else if (next === '.' || next === '..' || /[. ]$/.test(next)) invalid = 'Name ends with dot or space';
    return { item, index, name: next, invalid, status: invalid ? 'Invalid' : (next === item.name ? 'Unchanged' : 'Changed'), conflict: false };
  });

  const counts = new Map();
  plan.forEach((entry) => {
    if (entry.invalid) return;
    const key = entry.name.toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  plan.forEach((entry) => {
    if (entry.invalid) return;
    const key = entry.name.toLowerCase();
    const repeats = counts.get(key) > 1;
    const hitsOther = files.some((other) => other !== entry.item && other.name.toLowerCase() === key);
    if (repeats || hitsOther) {
      entry.conflict = true;
      entry.status = 'Overwrite';
    }
  });
  renamePlanCache = plan;
  return plan;
}

function renderRenamePreview() {
  if (!ui) return;
  const files = utils.rename.files;
  const plan = buildRenamePlan();
  const changed = plan.filter((entry) => !entry.invalid && entry.status === 'Overwrite' || entry.status === 'Changed').filter((entry) => entry.name !== entry.item.name);
  const conflicts = plan.filter((entry) => entry.conflict);
  const invalids = plan.filter((entry) => entry.invalid);
  const query = currentFilter(ui.rename.searchInput);

  ui.rename.badge.textContent = plural(files.length, 'file', 'files');
  ui.rename.previewBadge.textContent = plural(changed.length, 'change', 'changes');
  ui.rename.previewNote.textContent = files.length
    ? `${plural(changed.length, 'name', 'names')} will change${conflicts.length ? ` · ${plural(conflicts.length, 'overwrite', 'overwrites')}` : ''}${invalids.length ? ` · ${plural(invalids.length, 'invalid name', 'invalid names')}` : ''}.`
    : 'Add files to see the new names.';

  const tbody = ui.rename.body;
  tbody.replaceChildren();
  if (!files.length) {
    renderEmptyRow(tbody, 'Add files to preview new names.', 4);
  } else {
    const fragment = document.createDocumentFragment();
    plan.forEach((entry) => {
      const tr = make('tr');
      tr.dataset.search = `${entry.item.name} ${entry.name} ${entry.status}`.toLowerCase();
      const original = make('td', 'utils-name-cell');
      original.dataset.label = 'Original';
      original.append(make('span', 'utils-file-name', entry.item.name));
      if (entry.item.path && entry.item.path !== entry.item.name) original.append(make('small', 'utils-file-path', entry.item.path));
      const next = make('td', 'utils-name-cell');
      next.dataset.label = 'New name';
      next.append(make('span', 'utils-file-name', entry.name || '—'));
      const statusCell = make('td');
      statusCell.dataset.label = 'Status';
      const tagClass = entry.invalid ? 'is-invalid' : entry.conflict ? 'is-conflict' : entry.name === entry.item.name ? 'is-unchanged' : 'is-changed';
      statusCell.append(make('span', `utils-tag ${tagClass}`, entry.invalid ? 'Invalid' : entry.status));
      const actionCell = make('td', 'utils-cell-action');
      actionCell.dataset.label = 'Actions';
      const menuBtn = make('button', 'icon-btn utils-row-menu-btn');
      menuBtn.type = 'button';
      menuBtn.dataset.utilsMenu = 'rename';
      menuBtn.dataset.index = String(entry.index);
      menuBtn.setAttribute('aria-haspopup', 'menu');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.setAttribute('aria-label', `Actions for ${entry.item.name}`);
      menuBtn.append(icon('more', 16));
      actionCell.append(menuBtn);
      tr.append(original, next, statusCell, actionCell);
      fragment.append(tr);
    });
    tbody.append(fragment);
    const filterEmpty = make('tr', 'utils-filter-empty');
    filterEmpty.hidden = true;
    const cell = make('td', 'utils-table-empty', 'No names match this filter.');
    cell.colSpan = 4;
    filterEmpty.append(cell);
    tbody.append(filterEmpty);
    filterRows(tbody, query);
  }

  const busy = utils.rename.busy;
  const last = utils.rename.last;
  ui.rename.undoBtn.hidden = !last || busy;
  ui.rename.undoBtn.disabled = busy;
  ui.rename.overwriteHold.disabled = busy;
  ui.rename.applyBtn.disabled = busy || !changed.length || Boolean(invalids.length) || Boolean(conflicts.length);
  ui.rename.applyBtn.hidden = Boolean(conflicts.length) && !busy;
  ui.rename.overwriteHold.hidden = !conflicts.length || busy;

  if (busy) {
    ui.rename.actionNote.textContent = 'Creating renamed copies…';
  } else if (!files.length) {
    ui.rename.actionNote.textContent = 'Add files to preview new names.';
  } else if (invalids.length) {
    ui.rename.actionNote.textContent = `Fix ${plural(invalids.length, 'invalid name', 'invalid names')} before applying.`;
  } else if (conflicts.length) {
    ui.rename.actionNote.textContent = `${plural(conflicts.length, 'new name', 'new names')} already exist or repeat. Hold to confirm overwrite.`;
    ui.rename.overwriteLabel.textContent = 'Hold to overwrite';
  } else if (!changed.length) {
    ui.rename.actionNote.textContent = 'No names change yet. Try a prefix, suffix, or numbering.';
  } else {
    ui.rename.actionNote.textContent = `${plural(changed.length, 'file', 'files')} will download with new names. Originals stay as they are.`;
  }

  if (last && !busy) {
    ui.rename.result.hidden = false;
    ui.rename.resultTitle.textContent = 'Renamed copies ready';
    ui.rename.resultBadge.textContent = plural(last.outputs.length, 'file', 'files');
    ui.rename.resultNote.textContent = 'Download the renamed copies below. Undo restores the original names in this list.';
    buildOutputLinks(ui.rename.resultLinks, last.outputs);
  } else if (!busy && !last) {
    ui.rename.result.hidden = true;
  }
  return plan;
}

function resetRenameResult() {
  ui.rename.result.hidden = true;
  ui.rename.resultLinks.replaceChildren();
}

async function applyRename(overwriteConfirmed) {
  if (utils.rename.busy) return;
  const plan = buildRenamePlan();
  if (plan.some((entry) => entry.invalid)) return;
  const conflicts = plan.filter((entry) => entry.conflict);
  if (conflicts.length && !overwriteConfirmed) return;
  const changing = plan.filter((entry) => entry.name !== entry.item.name && !entry.invalid);
  if (!changing.length) {
    showToast('No names change yet.');
    return;
  }
  utils.rename.busy = true;
  renderRenamePreview();
  try {
    const outputs = [];
    const snapshot = [];
    const batchId = `rename-${Date.now().toString(36)}-${utils.nextOutputId}`;
    for (const entry of changing) {
      const bytes = await entry.item.file.arrayBuffer();
      const blob = new Blob([bytes], { type: entry.item.type || 'application/octet-stream' });
      const output = addOutput({
        name: entry.name,
        blob,
        format: formatName(entry.name),
        source: entry.item.name,
        kind: 'file-text',
        tool: 'batch-rename',
        groupId: batchId,
        groupSource: 'Batch Rename',
        groupLabel: 'Renamed copies'
      });
      outputs.push(output);
      snapshot.push({ item: entry.item, name: entry.item.name, path: entry.item.path });
      entry.item.name = entry.name;
      const slash = entry.item.path.lastIndexOf('/');
      entry.item.path = slash >= 0 ? `${entry.item.path.slice(0, slash + 1)}${entry.name}` : entry.name;
    }
    utils.rename.last = { outputs, snapshot, at: Date.now() };
    pushHistory({
      title: `Renamed ${plural(changing.length, 'file', 'files')}`,
      status: 'done',
      detail: `${conflicts.length ? 'Overwrite confirmed' : 'Pattern applied'} · ${outputs.map((out) => out.name).slice(0, 2).join(', ')}${outputs.length > 2 ? '…' : ''}`
    });
    logEvent(`Utilities: batch rename (${changing.length} files)`);
    utils.rename.busy = false;
    resetRenamePattern();
    renderRenamePreview();
    renderLibrary();
    showToast(`${plural(changing.length, 'renamed copy', 'renamed copies')} ready to download.`);
  } catch (error) {
    utils.rename.busy = false;
    pushHistory({ title: 'Batch rename failed', status: 'error', detail: error && error.message || 'Could not create renamed copies.' });
    renderRenamePreview();
    showToast(error && error.message || 'Could not create renamed copies.');
  }
}

function resetRenamePattern() {
  ui.rename.prefix.value = '';
  ui.rename.suffix.value = '';
  ui.rename.find.value = '';
  ui.rename.replace.value = '';
  ui.rename.start.value = '1';
  ui.rename.caseGroup.querySelectorAll('button[data-rename-case]').forEach((button) => {
    const active = button.dataset.renameCase === 'keep';
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-checked', String(active));
  });
  setSwitch(ui.rename.numberingToggle, true);
  setSwitch(ui.rename.preserveToggle, true);
  setSwitch(ui.rename.trimToggle, true);
}

function undoLastRename() {
  const last = utils.rename.last;
  if (!last || utils.rename.busy) return;
  last.snapshot.forEach((entry) => {
    entry.item.name = entry.name;
    entry.item.path = entry.path;
  });
  removeOutputs(last.outputs.map((output) => output.id));
  utils.rename.last = null;
  resetRenameResult();
  pushHistory({ title: `Undid rename for ${plural(last.snapshot.length, 'file', 'files')}`, status: 'done', detail: 'Original names restored' });
  logEvent('Utilities: undo batch rename');
  renderRenamePreview();
  renderLibrary();
  showToast('Last rename undone.');
}

function handleRenameFiles(incoming) {
  if (!addIncoming(utils.rename.files, incoming)) return;
  renderRenamePreview();
}

/* ---------- Duplicate Finder ---------- */

function dupesSelectedSummary() {
  let count = 0;
  let bytes = 0;
  const groups = utils.dupes.groups || [];
  groups.forEach((group) => {
    group.members.forEach((member) => {
      if (!member.item.keep) {
        count += 1;
        bytes += member.item.size || 0;
      }
    });
  });
  return { count, bytes };
}

async function scanForDuplicates() {
  const token = (utils.dupes.token || 0) + 1;
  utils.dupes.token = token;
  utils.dupes.scanning = true;
  utils.dupes.scanned = false;
  utils.dupes.groups = [];
  utils.dupes.removedCount = 0;
  utils.dupes.reclaimed = 0;
  utils.dupes.query = '';
  if (ui.dupes.searchInput) ui.dupes.searchInput.value = '';
  utils.dupes.files.forEach((item) => { item.hash = ''; item.keep = true; });
  renderDupes();
  const files = utils.dupes.files.slice();
  try {
    const bySize = new Map();
    files.forEach((item) => {
      if (!bySize.has(item.size)) bySize.set(item.size, []);
      bySize.get(item.size).push(item);
    });
    const candidates = [];
    for (const sameSize of bySize.values()) if (sameSize.length > 1) candidates.push(...sameSize);
    const byHash = new Map();
    let done = 0;
    for (const item of candidates) {
      if (token !== utils.dupes.token) return;
      const bytes = new Uint8Array(await item.file.arrayBuffer());
      const hash = await sha256Hex(bytes);
      item.hash = hash;
      done += 1;
      if (ui && ui.dupes.actionNote) ui.dupes.actionNote.textContent = `Hashing matching sizes: file ${done} of ${candidates.length}…`;
      await yieldFrame();
      if (token !== utils.dupes.token) return;
      const key = `${item.size}:${hash}`;
      if (!byHash.has(key)) byHash.set(key, []);
      byHash.get(key).push(item);
    }
    const groups = [];
    let groupId = 1;
    for (const members of byHash.values()) {
      if (members.length < 2) continue;
      members.forEach((item, index) => { item.keep = index === 0; });
      groups.push({
        id: groupId,
        size: members[0].size,
        hash: members[0].hash,
        members: members.map((item) => ({ item }))
      });
      groupId += 1;
    }
    if (token !== utils.dupes.token) return;
    utils.dupes.groups = groups;
    utils.dupes.scanning = false;
    utils.dupes.scanned = true;
    pushHistory({
      title: `Scanned ${plural(files.length, 'file', 'files')}`,
      status: 'done',
      detail: groups.length ? `${plural(groups.length, 'duplicate group', 'duplicate groups')} found` : 'No duplicates found'
    });
    logEvent(`Utilities: duplicate scan (${files.length} files, ${groups.length} groups)`);
    renderDupes();
  } catch (error) {
    if (token !== utils.dupes.token) return;
    utils.dupes.scanning = false;
    utils.dupes.scanned = true;
    utils.dupes.groups = [];
    pushHistory({ title: 'Duplicate scan failed', status: 'error', detail: error && error.message || 'Could not scan these files.' });
    renderDupes();
    showToast(error && error.message || 'Could not scan these files.');
  }
}

function toggleDupeChoice(fileId) {
  const item = utils.dupes.files.find((entry) => entry.id === fileId);
  if (!item) return;
  const group = utils.dupes.groups.find((entry) => entry.members.some((member) => member.item === item));
  if (!group) return;
  if (item.keep) {
    const keepCount = group.members.filter((member) => member.item.keep).length;
    if (keepCount <= 1) {
      showToast('Keep at least one copy in each group.');
      return;
    }
    item.keep = false;
  } else {
    item.keep = true;
  }
  renderDupes();
}

function removeSelectedDuplicates() {
  if (utils.dupes.scanning) return;
  const selected = [];
  utils.dupes.groups.forEach((group) => group.members.forEach((member) => {
    if (!member.item.keep) selected.push(member.item);
  }));
  if (!selected.length) return;
  const ids = new Set(selected.map((item) => item.id));
  const bytes = selected.reduce((sum, item) => sum + (item.size || 0), 0);
  utils.dupes.files = utils.dupes.files.filter((item) => !ids.has(item.id));
  utils.dupes.groups = [];
  utils.dupes.removedCount += selected.length;
  utils.dupes.reclaimed += bytes;
  pushHistory({
    title: `Removed ${plural(selected.length, 'duplicate', 'duplicates')}`,
    status: 'done',
    detail: `${formatBytes(bytes)} reclaimed from this scan`
  });
  logEvent(`Utilities: removed ${selected.length} duplicates (${bytes} bytes from scan)`);
  renderDupes();
  showToast(`${plural(selected.length, 'duplicate', 'duplicates')} removed from this scan. Names stay on disk.`);
}

function renderDupes() {
  if (!ui) return;
  const state = utils.dupes;
  const files = state.files;
  const scanning = state.scanning;
  const scanned = state.scanned;
  const groups = state.groups || [];
  const selected = dupesSelectedSummary();

  ui.dupes.badge.textContent = scanning ? 'Scanning…' : scanned ? (groups.length ? plural(groups.length, 'group', 'groups') : (state.removedCount ? 'Cleaned' : 'No duplicates')) : 'Not scanned';
  ui.dupes.searchBtn.disabled = scanning;

  if (!files.length && !scanning) {
    ui.dupes.empty.hidden = false;
    ui.dupes.resultsWrap.hidden = true;
    ui.dupes.removeHold.disabled = true;
    ui.dupes.actionNote.textContent = 'Add files or a folder to scan for duplicates.';
    return;
  }

  ui.dupes.empty.hidden = true;
  ui.dupes.resultsWrap.hidden = false;
  const tbody = ui.dupes.body;
  const query = currentFilter(ui.dupes.searchInput);

  if (scanning) {
    ui.dupes.summary.hidden = true;
    ui.dupes.filterNote.textContent = 'Scanning by size and SHA-256…';
    ui.dupes.badge.textContent = 'Scanning…';
    renderSkeletonRows(tbody, 4, 6);
    ui.dupes.removeHold.disabled = true;
    ui.dupes.actionNote.textContent = 'Comparing file sizes, then hashing matching files locally…';
    return;
  }

  // Summary card
  ui.dupes.summary.hidden = false;
  if (state.removedCount > 0) {
    ui.dupes.summaryTitle.textContent = `Reclaimed space: ${formatBytes(state.reclaimed)}`;
    ui.dupes.summaryText.textContent = `${plural(state.removedCount, 'duplicate', 'duplicates')} removed from this scan. Browser apps cannot erase files on disk; remove them from the original folder if needed.`;
  } else if (groups.length) {
    ui.dupes.summaryTitle.textContent = `Reclaimed space: ${formatBytes(selected.bytes)}`;
    ui.dupes.summaryText.textContent = `${plural(selected.count, 'extra copy', 'extra copies')} selected for removal across ${plural(groups.length, 'group', 'groups')}. Keep at least one copy in each group.`;
  } else {
    ui.dupes.summaryTitle.textContent = 'No duplicates found';
    ui.dupes.summaryText.textContent = `Scanned ${plural(files.length, 'file', 'files')} by size and SHA-256. Nothing to reclaim.`;
  }

  tbody.replaceChildren();
  if (!groups.length) {
    renderEmptyRow(tbody, state.removedCount ? 'No duplicates remain in this scan.' : 'No duplicate files found.', 6);
    ui.dupes.filterNote.textContent = state.removedCount ? `${plural(state.removedCount, 'duplicate', 'duplicates')} removed` : '0 duplicate groups';
    ui.dupes.removeHold.disabled = true;
    ui.dupes.actionNote.textContent = state.removedCount
      ? `Reclaimed ${formatBytes(state.reclaimed)} from this scan. Nothing was deleted from disk.`
      : `Scanned ${plural(files.length, 'file', 'files')}. No identical files found.`;
    return;
  }

  const fragment = document.createDocumentFragment();
  let rowIndex = 0;
  groups.forEach((group) => {
    group.members.forEach((member) => {
      const item = member.item;
      const tr = make('tr', rowIndex % 2 ? 'utils-row--alt' : '');
      tr.dataset.search = `group ${group.id} ${item.name} ${item.path} ${item.hash}`.toLowerCase();
      tr.dataset.dupeRow = String(item.id);
      const groupCell = make('td', 'utils-group-cell', `#${group.id}`);
      groupCell.dataset.label = 'Group';
      const fileCell = make('td', 'utils-name-cell');
      fileCell.dataset.label = 'File';
      const fileLine = make('span', 'utils-name-line');
      fileLine.append(make('span', 'utils-file-name', item.name));
      const menuBtn = make('button', 'icon-btn utils-row-menu-btn');
      menuBtn.type = 'button';
      menuBtn.dataset.utilsMenu = 'dupe';
      menuBtn.dataset.fileId = String(item.id);
      menuBtn.setAttribute('aria-haspopup', 'menu');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.setAttribute('aria-label', `Actions for ${item.name}`);
      menuBtn.append(icon('more', 16));
      fileLine.append(menuBtn);
      fileCell.append(fileLine);
      const pathCell = make('td', 'utils-path-cell', item.path);
      pathCell.dataset.label = 'Path';
      pathCell.title = item.path;
      const sizeCell = make('td', 'utils-nowrap', formatBytes(item.size));
      sizeCell.dataset.label = 'Size';
      const hashCell = make('td');
      hashCell.dataset.label = 'SHA-256';
      const hashCode = make('code', 'utils-hash-snippet', shortHash(item.hash, 16));
      hashCode.title = item.hash || '';
      hashCell.append(hashCode);
      const choiceCell = make('td');
      choiceCell.dataset.label = 'Choice';
      const choice = make('button', `utils-choice ${item.keep ? 'is-keep' : 'is-remove'}`);
      choice.type = 'button';
      choice.dataset.dupeChoice = String(item.id);
      choice.setAttribute('aria-label', `${item.name}: ${item.keep ? 'keep' : 'remove'}`);
      choice.append(icon(item.keep ? 'check' : 'x', 13), document.createTextNode(item.keep ? 'Keep' : 'Remove'));
      choiceCell.append(choice);
      tr.append(groupCell, fileCell, pathCell, sizeCell, hashCell, choiceCell);
      fragment.append(tr);
      rowIndex += 1;
    });
  });
  tbody.append(fragment);
  const filterEmpty = make('tr', 'utils-filter-empty');
  filterEmpty.hidden = true;
  const emptyCell = make('td', 'utils-table-empty', 'No duplicates match this filter.');
  emptyCell.colSpan = 6;
  filterEmpty.append(emptyCell);
  tbody.append(filterEmpty);
  filterRows(tbody, query);

  ui.dupes.filterNote.textContent = `${plural(groups.length, 'duplicate group', 'duplicate groups')} · ${plural(selected.count, 'copy', 'copies')} marked Remove`;
  ui.dupes.removeHold.disabled = selected.count === 0;
  ui.dupes.actionNote.textContent = selected.count
    ? `${plural(selected.count, 'duplicate', 'duplicates')} selected · ${formatBytes(selected.bytes)} can be reclaimed. Hold to remove from this scan.`
    : 'Mark at least one duplicate as Remove, then hold the remove button.';
}

function handleDupesFiles(incoming) {
  if (!addIncoming(utils.dupes.files, incoming)) return;
  scanForDuplicates();
}

/* ---------- Checksum ---------- */

function updateCompareBanner() {
  if (!ui) return;
  const expected = (ui.checksum.expected.value || '').trim().toLowerCase();
  const results = utils.checksum.results || [];
  if (!expected || !results.length || utils.checksum.hashing) {
    ui.checksum.compareBanner.hidden = true;
    return;
  }
  const match = results.find((result) => result.hash && result.hash.toLowerCase() === expected);
  const valid = /^[a-f0-9]{64}$/.test(expected);
  ui.checksum.compareBanner.hidden = false;
  ui.checksum.compareBadge.textContent = match ? 'Match' : 'Mismatch';
  ui.checksum.compareBanner.classList.toggle('is-match', Boolean(match));
  ui.checksum.compareBanner.classList.toggle('is-mismatch', !match);
  ui.checksum.compareText.textContent = match
    ? `Matches ${match.name}.`
    : valid
      ? 'No computed hash matches this value.'
      : 'Expected hash must be 64 hexadecimal characters.';
}

async function computeChecksums() {
  if (!utils.checksum.files.length) return;
  const token = (utils.checksum.token || 0) + 1;
  utils.checksum.token = token;
  utils.checksum.hashing = true;
  utils.checksum.results = [];
  utils.checksum.hashedCount = 0;
  renderChecksum();
  const files = utils.checksum.files.slice();
  try {
    const results = [];
    for (let i = 0; i < files.length; i += 1) {
      if (token !== utils.checksum.token) return;
      const item = files[i];
      const bytes = new Uint8Array(await item.file.arrayBuffer());
      const hash = await sha256Hex(bytes);
      if (token !== utils.checksum.token) return;
      results.push({ id: item.id, name: item.name, path: item.path, size: item.size, hash, error: null });
      utils.checksum.hashedCount = i + 1;
      if (ui && !ui.checksum.actionNote.hidden) ui.checksum.actionNote.textContent = `Hashing file ${i + 1} of ${files.length} locally…`;
      await yieldFrame();
    }
    if (token !== utils.checksum.token) return;
    utils.checksum.results = results;
    utils.checksum.hashing = false;
    pushHistory({
      title: `Computed SHA-256 for ${plural(results.length, 'file', 'files')}`,
      status: 'done',
      detail: results.length === 1 ? shortHash(results[0].hash, 24) : 'Batch checksum list ready'
    });
    logEvent(`Utilities: checksum (${results.length} files)`);
    renderChecksum();
  } catch (error) {
    if (token !== utils.checksum.token) return;
    utils.checksum.hashing = false;
    pushHistory({ title: 'Checksum failed', status: 'error', detail: error && error.message || 'Could not hash these files.' });
    renderChecksum();
    showToast(error && error.message || 'Could not hash these files.');
  }
}

function renderChecksum() {
  if (!ui) return;
  const state = utils.checksum;
  const files = state.files;
  const results = state.results || [];
  const hashing = state.hashing;
  const hasResults = !hashing && results.length > 0;

  ui.checksum.badge.textContent = plural(files.length, 'file', 'files');
  ui.checksum.listBadge.textContent = hashing ? 'Hashing…' : plural(results.length, 'result', 'results');
  ui.checksum.searchBtn.disabled = hashing;
  ui.checksum.computeBtn.disabled = !files.length || hashing;
  ui.checksum.computeLabel.textContent = hashing ? 'Hashing…' : (files.length && results.length ? 'Recompute SHA-256' : 'Compute SHA-256');

  if (!files.length) {
    ui.checksum.empty.hidden = false;
    ui.checksum.resultsWrap.hidden = true;
    ui.checksum.actionNote.textContent = 'Add files to compute SHA-256.';
    ui.checksum.compareBanner.hidden = true;
    return;
  }

  ui.checksum.empty.hidden = true;
  ui.checksum.resultsWrap.hidden = false;
  const tbody = ui.checksum.body;
  if (hashing) {
    ui.checksum.filterNote.textContent = `Hashing ${state.hashedCount} of ${files.length}…`;
    ui.checksum.actionNote.textContent = `Hashing file ${Math.min(state.hashedCount + 1, files.length)} of ${files.length} locally. Keep this tab open.`;
    renderSkeletonRows(tbody, Math.min(3, files.length), 4);
    ui.checksum.compareBanner.hidden = true;
    return;
  }

  tbody.replaceChildren();
  if (!hasResults) {
    renderEmptyRow(tbody, 'No hashes computed yet. Press Compute SHA-256.', 4);
    ui.checksum.filterNote.textContent = '0 results';
    ui.checksum.actionNote.textContent = 'Add files to compute SHA-256.';
    return;
  }

  const fragment = document.createDocumentFragment();
  results.forEach((result) => {
    const tr = make('tr');
    tr.dataset.search = `${result.name} ${result.path} ${result.hash}`.toLowerCase();
    tr.dataset.checksumRow = String(result.id);
    const fileCell = make('td', 'utils-name-cell');
    fileCell.dataset.label = 'File';
    const line = make('span', 'utils-name-line');
    line.append(make('span', 'utils-file-name', result.name));
    const menuBtn = make('button', 'icon-btn utils-row-menu-btn');
    menuBtn.type = 'button';
    menuBtn.dataset.utilsMenu = 'checksum';
    menuBtn.dataset.fileId = String(result.id);
    menuBtn.setAttribute('aria-haspopup', 'menu');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', `Actions for ${result.name}`);
    menuBtn.append(icon('more', 16));
    line.append(menuBtn);
    fileCell.append(line);
    if (result.path && result.path !== result.name) fileCell.append(make('small', 'utils-file-path', result.path));
    const sizeCell = make('td', 'utils-nowrap', formatBytes(result.size));
    sizeCell.dataset.label = 'Size';
    const hashCell = make('td');
    hashCell.dataset.label = 'SHA-256';
    const code = make('code', 'utils-hash', result.hash);
    hashCell.append(code);
    const copyCell = make('td', 'utils-cell-action');
    copyCell.dataset.label = 'Copy';
    const copyBtn = make('button', 'btn btn--small btn--soft utils-copy-btn');
    copyBtn.type = 'button';
    copyBtn.dataset.copyHash = result.hash;
    copyBtn.append(icon('copy', 13), document.createTextNode('Copy'));
    copyCell.append(copyBtn);
    tr.append(fileCell, sizeCell, hashCell, copyCell);
    fragment.append(tr);
  });
  tbody.append(fragment);
  const filterEmpty = make('tr', 'utils-filter-empty');
  filterEmpty.hidden = true;
  const cell = make('td', 'utils-table-empty', 'No hashes match this filter.');
  cell.colSpan = 4;
  filterEmpty.append(cell);
  tbody.append(filterEmpty);
  const visible = filterRows(tbody, currentFilter(ui.checksum.searchInput));
  ui.checksum.filterNote.textContent = `${plural(visible, 'file', 'files')} hashed locally`;
  ui.checksum.actionNote.textContent = `${plural(results.length, 'SHA-256 hash', 'SHA-256 hashes')} computed locally. Paste an expected hash above to compare.`;
  updateCompareBanner();
}

function handleChecksumFiles(incoming) {
  if (!addIncoming(utils.checksum.files, incoming)) return;
  computeChecksums();
}

/* ---------- Archive ---------- */

function archiveMode() {
  return utils.archive.mode === 'extract' ? 'extract' : 'pack';
}

function currentArchiveListing() {
  return utils.archive.listing;
}

function archiveUnsafeCount() {
  const listing = utils.archive.listing;
  if (!listing) return 0;
  return (listing.unsafe || []).length || (listing.files || []).filter((entry) => entry.unsafe || isUnsafeArchivePath(entry.path)).length;
}

function renderArchiveResult() {
  if (!ui) return;
  const result = utils.archive.result;
  if (!result) {
    ui.archive.result.hidden = true;
    ui.archive.resultLinks.replaceChildren();
    return;
  }
  ui.archive.result.hidden = false;
  ui.archive.resultTitle.textContent = result.title;
  ui.archive.resultBadge.textContent = plural(result.outputs.length, 'file', 'files');
  ui.archive.resultNote.textContent = result.note;
  buildOutputLinks(ui.archive.resultLinks, result.outputs);
}

function renderArchiveError() {
  if (!ui) return;
  const error = utils.archive.error;
  if (!error) {
    ui.archive.errorCard.hidden = true;
    return;
  }
  ui.archive.errorCard.hidden = false;
  ui.archive.errorTitle.textContent = error.title || 'Archive rejected';
  ui.archive.errorText.textContent = error.message || '';
}

function renderArchiveCta() {
  if (!ui) return;
  const state = utils.archive;
  const busy = state.packing || state.extracting;
  const btn = ui.archive.ctaBtn;
  if (busy) {
    const pct = Math.round(Math.max(0, Math.min(1, state.progress || 0)) * 100);
    ui.archive.actionNote.textContent = `${state.jobLabel || 'Working'}… Keep this tab open while files stay in this tab.`;
    btn.classList.add('is-converting');
    btn.classList.remove('is-done');
    btn.disabled = false;
    btn.setAttribute('aria-busy', 'true');
    btn.setAttribute('aria-disabled', 'true');
    ui.archive.ctaJob.textContent = state.jobLabel || 'Working';
    ui.archive.ctaPct.textContent = `${pct}%`;
    ui.archive.ctaFill.style.width = `${Math.max(2, pct)}%`;
    return;
  }
  btn.classList.remove('is-converting', 'is-done');
  btn.setAttribute('aria-busy', 'false');
  ui.archive.ctaFill.style.width = '0%';
  const mode = archiveMode();
  ui.archive.modeBadge.textContent = mode === 'extract' ? 'ZIP / 7z extract' : 'ZIP pack';
  if (mode === 'pack') {
    const files = state.files;
    const name = sanitizeZipName(ui.archive.nameInput.value || 'archive.zip');
    btn.setAttribute('aria-disabled', String(!files.length));
    btn.disabled = !files.length;
    ui.archive.ctaIcon.setAttribute('href', '#icon-archive');
    ui.archive.ctaLabel.textContent = 'Create ZIP';
    ui.archive.actionNote.textContent = files.length
      ? `${plural(files.length, 'file', 'files')} will be packed into ${name}.`
      : 'Add files or a folder to pack.';
    return;
  }
  const listing = currentArchiveListing();
  const unsafe = archiveUnsafeCount();
  if (!state.archive) {
    btn.disabled = true;
    btn.setAttribute('aria-disabled', 'true');
    ui.archive.ctaIcon.setAttribute('href', '#icon-download');
    ui.archive.ctaLabel.textContent = 'Extract files';
    ui.archive.actionNote.textContent = 'Choose a .zip or .7z archive to list its contents.';
    return;
  }
  if (!listing) {
    btn.disabled = true;
    btn.setAttribute('aria-disabled', 'true');
    ui.archive.ctaIcon.setAttribute('href', '#icon-download');
    ui.archive.ctaLabel.textContent = 'Extract files';
    ui.archive.actionNote.textContent = 'Reading archive contents…';
    return;
  }
  const count = (listing.files || []).length;
  btn.disabled = !count || unsafe > 0;
  btn.setAttribute('aria-disabled', String(!count || unsafe > 0));
  ui.archive.ctaIcon.setAttribute('href', '#icon-download');
  ui.archive.ctaLabel.textContent = `Extract ${plural(count, 'file', 'files')}`;
  if (unsafe > 0) {
    ui.archive.actionNote.textContent = `${plural(unsafe, 'unsafe path', 'unsafe paths')} found. Extraction is blocked; hold the reject button to confirm. Nothing is written.`;
  } else {
    ui.archive.actionNote.textContent = `${plural(count, 'file', 'files')} ready to extract. Extracted files download separately and open in Library.`;
  }
}

function renderArchive() {
  if (!ui) return;
  const state = utils.archive;
  const mode = archiveMode();
  ui.archive.modeGroup.querySelectorAll('button[data-archive-mode]').forEach((button) => {
    const active = button.dataset.archiveMode === mode;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-checked', String(active));
    button.tabIndex = active ? 0 : -1;
  });

  const isExtract = mode === 'extract';
  ui.archive.packDrop.hidden = isExtract;
  ui.archive.extractDrop.hidden = !isExtract;
  ui.archive.packCard.hidden = isExtract;
  ui.archive.extractCard.hidden = !isExtract;

  if (!isExtract) {
    const files = state.files;
    ui.archive.packBadge.textContent = plural(files.length, 'file', 'files');
    ui.archive.filesEmpty.hidden = files.length > 0;
    ui.archive.fileList.hidden = files.length === 0;
    const fragment = document.createDocumentFragment();
    files.forEach((item, index) => {
      const li = make('li', 'utils-file-row');
      li.dataset.packFile = String(item.id);
      const num = make('span', 'utils-file-index', String(index + 1).padStart(2, '0'));
      const copy = make('span', 'utils-file-copy');
      const showPath = switchOn(ui.archive.keepPaths) && item.path ? item.path : item.name;
      copy.append(make('strong', 'utils-file-name', showPath), make('small', 'utils-file-path', `${item.name} · ${formatBytes(item.size)}`));
      const remove = make('button', 'icon-btn');
      remove.type = 'button';
      remove.dataset.removePackFile = String(item.id);
      remove.setAttribute('aria-label', `Remove ${item.name} from archive`);
      remove.append(icon('x', 15));
      li.append(num, copy, remove);
      fragment.append(li);
    });
    ui.archive.fileList.replaceChildren(fragment);
    ui.archive.archiveBadge.textContent = 'No archive';
    renderArchiveError();
  } else {
    const archive = state.archive;
    const listing = state.listing;
    const unsafe = archiveUnsafeCount();
    if (!archive) {
      ui.archive.archiveBadge.textContent = state.loading ? 'Reading…' : 'No archive';
      ui.archive.meta.textContent = state.loading
        ? `Reading ${state.loading.name}…`
        : 'Choose a .zip or .7z file to list its contents. Extraction is blocked if any path is absolute or contains ../.';
      ui.archive.contentsEmpty.hidden = false;
      ui.archive.contentsWrap.hidden = true;
      ui.archive.searchBtn.disabled = true;
      renderArchiveError();
      renderArchiveCta();
      return;
    }
    ui.archive.archiveBadge.textContent = state.loading ? 'Reading…' : (listing ? plural((listing.files || []).length, 'file', 'files') : 'Reading…');
    ui.archive.meta.textContent = state.loading
      ? `Reading ${archive.name}…`
      : listing
        ? `${archive.name} · ${formatBytes(archive.size)} · ${plural((listing.files || []).length, 'file', 'files')} · ${listing.format === '7z' ? '7z' : 'ZIP'}${unsafe ? ` · ${plural(unsafe, 'unsafe path', 'unsafe paths')}` : ' · paths safe'}`
        : `Reading ${archive.name}…`;
    ui.archive.contentsEmpty.hidden = Boolean(state.loading || listing);
    ui.archive.contentsWrap.hidden = !state.loading && !listing;
    ui.archive.searchBtn.disabled = Boolean(state.loading || !listing);
    if (state.loading) {
      renderSkeletonRows(ui.archive.body, 3, 3);
      ui.archive.filterNote.textContent = 'Reading archive…';
      renderArchiveError();
      renderArchiveCta();
      return;
    }
    if (!listing) return;
    const tbody = ui.archive.body;
    tbody.replaceChildren();
    const files = listing.files || [];
    if (!files.length) {
      renderEmptyRow(tbody, 'This archive contains no files.', 3);
      ui.archive.filterNote.textContent = '0 files';
    } else {
      const fragment = document.createDocumentFragment();
      files.forEach((entry) => {
        const bad = entry.unsafe || isUnsafeArchivePath(entry.path);
        const tr = make('tr');
        tr.dataset.search = `${entry.path} ${bad ? 'unsafe' : 'safe'}`.toLowerCase();
        tr.dataset.archivePath = entry.path;
        const pathCell = make('td', 'utils-name-cell');
        pathCell.dataset.label = 'Path';
        pathCell.append(make('code', 'utils-archive-path', entry.path));
        const sizeCell = make('td', 'utils-nowrap', formatBytes(entry.size || 0));
        sizeCell.dataset.label = 'Size';
        const checkCell = make('td');
        checkCell.dataset.label = 'Check';
        checkCell.append(make('span', `utils-tag ${bad ? 'is-invalid' : 'is-unchanged'}`, bad ? 'Unsafe path' : 'Safe'));
        tr.append(pathCell, sizeCell, checkCell);
        fragment.append(tr);
      });
      tbody.append(fragment);
      const filterEmpty = make('tr', 'utils-filter-empty');
      filterEmpty.hidden = true;
      const cell = make('td', 'utils-table-empty', 'No archive entries match this filter.');
      cell.colSpan = 3;
      filterEmpty.append(cell);
      tbody.append(filterEmpty);
      const visible = filterRows(tbody, currentFilter(ui.archive.searchInput));
      ui.archive.filterNote.textContent = `${plural(visible, 'file', 'files')} listed${unsafe ? ` · ${plural(unsafe, 'unsafe path', 'unsafe paths')}` : ''}`;
    }
    renderArchiveError();
  }

  const busy = state.packing || state.extracting;
  const unsafe = isExtract ? archiveUnsafeCount() : 0;
  const showUnsafeHold = isExtract && Boolean(state.listing) && unsafe > 0 && !busy;
  ui.archive.unsafeHold.hidden = !showUnsafeHold;
  ui.archive.unsafeHold.disabled = busy;
  ui.archive.ctaBtn.hidden = showUnsafeHold;
  renderArchiveCta();
  renderArchiveResult();
}

async function loadArchiveFile(file) {
  if (!file) return;
  const lower = String(file.name || '').toLowerCase();
  const ext = lower.endsWith('.zip') ? 'zip' : lower.endsWith('.7z') ? '7z' : '';
  utils.archive.error = null;
  utils.archive.result = null;
  if (!ext) {
    utils.archive.archive = null;
    utils.archive.listing = null;
    utils.archive.error = { title: 'Unsupported archive', message: 'Choose a .zip or .7z file. Other archive types are not supported.' };
    renderArchive();
    renderLibrary();
    return;
  }
  if (file.size > 512 * 1024 * 1024) {
    utils.archive.archive = null;
    utils.archive.listing = null;
    utils.archive.error = { title: 'Archive too large', message: 'Choose an archive smaller than 512 MB.' };
    renderArchive();
    return;
  }
  const archive = { name: file.name, size: file.size, ext, bytes: null };
  utils.archive.archive = archive;
  utils.archive.listing = null;
  utils.archive.loading = archive;
  renderArchive();
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    archive.bytes = bytes;
    const listing = ext === 'zip' ? readZip(bytes) : await read7z(bytes);
    if (utils.archive.archive !== archive) return;
    utils.archive.listing = listing;
    utils.archive.loading = null;
    utils.archive.error = null;
    const unsafe = (listing.unsafe || []).length;
    pushHistory({
      title: `Listed ${file.name}`,
      status: 'done',
      detail: `${plural((listing.files || []).length, 'file', 'files')}${unsafe ? ` · ${plural(unsafe, 'unsafe path', 'unsafe paths')}` : ' · paths safe'}`
    });
    logEvent(`Utilities: archive list (${file.name}, ${(listing.files || []).length} files)`);
    renderArchive();
  } catch (error) {
    if (utils.archive.archive !== archive) return;
    utils.archive.loading = null;
    utils.archive.listing = null;
    utils.archive.error = { title: 'Could not read archive', message: error && error.message || 'This archive could not be read.' };
    pushHistory({ title: `Could not read ${file.name}`, status: 'error', detail: error && error.message || 'Archive error' });
    renderArchive();
    showToast(error && error.message || 'This archive could not be read.');
  }
}

function rejectUnsafeArchive() {
  const archive = utils.archive.archive;
  if (!archive || !utils.archive.listing) return;
  const unsafe = archiveUnsafeCount();
  if (!unsafe) return;
  utils.archive.error = {
    title: 'Archive rejected',
    message: UNSAFE_ARCHIVE_MESSAGE
  };
  utils.archive.result = null;
  pushHistory({
    title: `Rejected ${archive.name}`,
    status: 'error',
    detail: `${plural(unsafe, 'unsafe path', 'unsafe paths')} · nothing extracted`
  });
  logEvent(`Utilities: unsafe archive rejected (${unsafe} paths)`);
  renderArchive();
  renderLibrary();
  showToast('Unsafe archive rejected. Nothing was extracted.');
}

async function packArchive() {
  const state = utils.archive;
  if (state.packing || state.extracting) return;
  if (!state.files.length) return;
  const zipName = sanitizeZipName(ui.archive.nameInput.value || 'archive.zip');
  ui.archive.nameInput.value = zipName;
  const keepPaths = switchOn(ui.archive.keepPaths);
  const entries = state.files.map((item) => ({
    path: keepPaths ? (normalizeArchivePath(item.path || item.name) || sanitizeFileName(item.name)) : sanitizeFileName(item.name),
    blob: item.file,
    lastModified: item.lastModified,
    name: item.name
  }));
  state.packing = true;
  utils.processing = true;
  state.progress = 0.02;
  state.jobLabel = 'Packing files';
  state.error = null;
  state.result = null;
  renderArchive();
  try {
    const bytes = await createZip(entries, (progress) => {
      state.progress = Math.min(0.99, Number(progress) || 0);
      renderArchiveCta();
    });
    const blob = new Blob([bytes], { type: 'application/zip' });
    const output = addOutput({
      name: zipName,
      blob,
      format: 'ZIP',
      source: 'Archive (Zip / 7z)',
      kind: 'archive',
      tool: 'archive'
    });
    state.result = {
      title: 'ZIP archive ready',
      note: `${zipName} contains ${plural(entries.length, 'file', 'files')}. Download it below or from Library.`,
      outputs: [output]
    };
    state.packing = false;
    utils.processing = false;
    state.progress = 1;
    pushHistory({
      title: `Packed ${plural(entries.length, 'file', 'files')}`,
      status: 'done',
      detail: `${zipName} · ${formatBytes(blob.size)}`
    });
    logEvent(`Utilities: ZIP pack (${entries.length} files, ${blob.size} bytes)`);
    renderArchive();
    renderLibrary();
    showToast('ZIP archive ready to download.');
  } catch (error) {
    state.packing = false;
    utils.processing = false;
    state.progress = 0;
    state.error = { title: 'Could not create ZIP', message: error && error.message || 'Packing failed.' };
    pushHistory({ title: 'ZIP pack failed', status: 'error', detail: error && error.message || 'Packing failed.' });
    renderArchive();
    showToast(error && error.message || 'Could not create ZIP.');
  }
}

async function extractArchive() {
  const state = utils.archive;
  if (state.packing || state.extracting) return;
  const archive = state.archive;
  const listing = state.listing;
  if (!archive || !listing) return;
  if (archiveUnsafeCount() > 0) {
    rejectUnsafeArchive();
    return;
  }
  state.extracting = true;
  utils.processing = true;

  state.progress = 0.02;
  state.jobLabel = 'Extracting files';
  state.error = null;
  state.result = null;
  renderArchive();
  try {
    const keepStructure = switchOn(ui.archive.keepStructure);
    const onProgress = (progress) => {
      state.progress = Math.min(0.99, Number(progress) || 0);
      renderArchiveCta();
    };
    const extracted = archive.ext === 'zip'
      ? await extractZip(archive.bytes, onProgress)
      : await extract7z(archive.bytes, onProgress);
    if (archiveUnsafeCountFrom(extracted.entries || []) > 0) throw new Error(UNSAFE_ARCHIVE_MESSAGE);
    const outputs = [];
    const used = new Set();
    const batchId = `extract-${Date.now().toString(36)}-${utils.nextOutputId}`;
    for (const file of extracted.files) {
      let name = keepStructure ? file.path : file.path.split('/').pop();
      name = sanitizeFileName(name, 'file');
      if (!keepStructure) {
        let candidate = name;
        let n = 2;
        while (used.has(candidate.toLowerCase())) {
          const split = splitName(name);
          candidate = `${split.base}-${n}${split.ext ? `.${split.ext}` : ''}`;
          n += 1;
        }
        name = candidate;
      }
      used.add(name.toLowerCase());
      const blob = new Blob([file.bytes], { type: 'application/octet-stream' });
      outputs.push(addOutput({
        name,
        blob,
        format: formatName(name),
        source: archive.name,
        kind: 'file-text',
        tool: 'archive',
        groupId: batchId,
        groupSource: archive.name,
        groupLabel: 'Extracted files',
        zipName: `${sanitizeFileName(splitName(archive.name).base || 'archive', 'archive')}-extracted.zip`
      }));
    }
    state.result = {
      title: `Extracted ${plural(outputs.length, 'file', 'files')}`,
      note: `From ${archive.name}. Each file downloads separately and appears in Library.`,
      outputs
    };
    state.extracting = false;
    utils.processing = false;
    state.progress = 1;
    pushHistory({
      title: `Extracted ${plural(outputs.length, 'file', 'files')}`,
      status: 'done',
      detail: `${archive.name}${keepStructure ? '' : ' · flattened folders'}`
    });
    logEvent(`Utilities: archive extract (${archive.name}, ${outputs.length} files)`);
    renderArchive();
    renderLibrary();
    showToast(`${plural(outputs.length, 'file', 'files')} extracted.`);
  } catch (error) {
    state.extracting = false;
    utils.processing = false;
    state.progress = 0;
    const message = error && error.message ? error.message : 'Extraction failed.';
    state.error = {
      title: /Unsafe|rejected/i.test(message) ? 'Archive rejected' : 'Extraction failed',
      message
    };
    pushHistory({ title: `Extract failed: ${archive.name}`, status: 'error', detail: message });
    renderArchive();
    showToast(message);
  }
}

function archiveUnsafeCountFrom(entries) {
  return (entries || []).filter((entry) => entry.unsafe || isUnsafeArchivePath(entry.path)).length;
}

function handleArchivePackFiles(incoming) {
  if (!addIncoming(utils.archive.files, incoming)) return;
  utils.archive.error = null;
  renderArchive();
}

/* ---------- Render and search helpers ---------- */

function bindSearchExpand(wrap, input, button, body, onFilter) {
  if (!wrap || !input || !button) return;
  const expand = () => {
    wrap.classList.add('is-expanded');
    input.tabIndex = 0;
    button.setAttribute('aria-expanded', 'true');
  };
  const collapse = (clear) => {
    wrap.classList.remove('is-expanded');
    input.tabIndex = -1;
    button.setAttribute('aria-expanded', 'false');
    if (clear && input.value) {
      input.value = '';
      if (onFilter) onFilter('');
    }
  };
  button.addEventListener('pointerdown', (event) => {
    if (wrap.classList.contains('is-expanded')) event.preventDefault();
  });
  button.addEventListener('click', () => {
    if (wrap.classList.contains('is-expanded') && document.activeElement === input) {
      collapse(true);
    } else {
      expand();
      input.focus();
      if (onFilter) onFilter(input.value);
    }
  });
  input.addEventListener('focus', expand);
  input.addEventListener('input', () => {
    if (onFilter) onFilter(input.value);
  });
  input.addEventListener('blur', () => {
    if (wrap.classList.contains('is-expanded')) collapse(true);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    collapse(true);
    button.focus();
  });
}

function setActiveTool(toolId) {
  const id = UTILITY_TOOL_IDS.has(toolId) ? toolId : 'batch-rename';
  utils.activeTool = id;
  const meta = UTILITY_META[id];
  ui.title.textContent = meta.title;
  ui.eyebrow.textContent = meta.eyebrow;
  ui.lede.textContent = meta.lede;
  ui.panels.forEach((panel) => {
    panel.hidden = panel.dataset.utilsPanel !== id;
  });
  if (lastTool !== id) {
    closeUtilsMenu(false);
    lastTool = id;
    updateQueueViews();
  }
}

function renderUtils() {
  if (!ui) return;
  if (UTILITY_TOOL_IDS.has(state.activeToolId)) utils.activeTool = state.activeToolId;
  setActiveTool(utils.activeTool);
  renderRenamePreview();
  renderDupes();
  renderChecksum();
  renderArchive();
  renderHistory();
}

/* ---------- Preset capture and apply ---------- */

function renamePresetSummary(options) {
  const bits = [];
  if (options.prefix) bits.push(`Prefix “${options.prefix}”`);
  if (options.suffix) bits.push(`Suffix “${options.suffix}”`);
  if (options.find) bits.push(`Replace “${options.find}” → “${options.replace}”`);
  if (options.numbering) bits.push(`Start ${options.start} · 001`);
  if (!options.preserveExt) bits.push('Drop extension');
  if (options.caseMode === 'lower') bits.push('Lowercase');
  else if (options.caseMode === 'upper') bits.push('Uppercase');
  if (options.trim) bits.push('Trim spaces');
  return `Batch Rename · ${bits.length ? bits.join(' · ') : 'Defaults'}`;
}

function captureUtilsSetup() {
  const tool = UTILITY_TOOL_IDS.has(state.activeToolId) ? state.activeToolId : utils.activeTool;
  if (tool === 'batch-rename') {
    const options = ui ? getRenameOptions() : {
      prefix: '', suffix: '', find: '', replace: '', start: 1, numbering: false,
      preserveExt: true, trim: false, caseMode: 'keep'
    };
    return {
      category: 'utility',
      summary: renamePresetSummary(options).slice(0, 90),
      icon: 'REN',
      settings: { tool, options }
    };
  }
  if (tool === 'archive') {
    const keepStructure = ui ? switchOn(ui.archive.keepStructure) : true;
    return {
      category: 'utility',
      summary: `Archive · ${keepStructure ? 'Join folder names' : 'Flat file names'}`,
      icon: 'ZIP',
      settings: { tool, mode: archiveMode(), keepStructure }
    };
  }
  if (tool === 'checksum') {
    const expected = ui ? ui.checksum.expected.value.trim() : utils.checksum.expected.trim();
    return {
      category: 'utility',
      summary: expected ? 'Checksum · Expected hash saved' : 'Checksum · SHA-256 compare',
      icon: 'SHA',
      settings: { tool, expected }
    };
  }
  return {
    category: 'utility',
    summary: 'Duplicate Finder · Size + SHA-256',
    icon: 'DUP',
    settings: { tool: 'duplicate-finder' }
  };
}

function applyUtilsSetup(preset) {
  const source = preset && preset.settings;
  if (!source || typeof source !== 'object') return false;
  const tool = UTILITY_TOOL_IDS.has(source.tool) ? source.tool : 'batch-rename';
  state.activeToolId = tool;
  utils.activeTool = tool;
  if (tool === 'batch-rename' && source.options && typeof source.options === 'object') {
    const options = source.options;
    if (ui) {
      ui.rename.prefix.value = typeof options.prefix === 'string' ? options.prefix : '';
      ui.rename.suffix.value = typeof options.suffix === 'string' ? options.suffix : '';
      ui.rename.find.value = typeof options.find === 'string' ? options.find : '';
      ui.rename.replace.value = typeof options.replace === 'string' ? options.replace : '';
      const start = Math.max(1, parseInt(options.start, 10) || 1);
      ui.rename.start.value = String(start);
      setSwitch(ui.rename.numberingToggle, Boolean(options.numbering));
      setSwitch(ui.rename.preserveToggle, options.preserveExt !== false);
      setSwitch(ui.rename.trimToggle, Boolean(options.trim));
      const caseMode = ['keep', 'lower', 'upper'].includes(options.caseMode) ? options.caseMode : 'keep';
      ui.rename.caseGroup.querySelectorAll('button[data-rename-case]').forEach((button) => {
        const active = button.dataset.renameCase === caseMode;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-checked', String(active));
        button.tabIndex = active ? 0 : -1;
      });
    }
  }
  if (tool === 'archive') {
    if (source.mode === 'extract' || source.mode === 'pack') utils.archive.mode = source.mode;
    if (ui) setSwitch(ui.archive.keepStructure, source.keepStructure !== false);
  }
  if (tool === 'checksum') {
    const expected = typeof source.expected === 'string' ? source.expected : '';
    utils.checksum.expected = expected;
    if (ui) ui.checksum.expected.value = expected;
  }
  return true;
}

function bindToolEvents() {
  /* Rename */
  bindDropzone(ui.rename.dropzone, ui.rename.dropCard, handleRenameFiles);
  ui.rename.chooseFiles.addEventListener('click', () => ui.rename.fileInput.click());
  ui.rename.chooseFolder.addEventListener('click', () => ui.rename.folderInput.click());
  ui.rename.dropzone.addEventListener('click', () => ui.rename.fileInput.click());
  ui.rename.fileInput.addEventListener('change', () => {
    handleRenameFiles(Array.from(ui.rename.fileInput.files || []));
    ui.rename.fileInput.value = '';
  });
  ui.rename.folderInput.addEventListener('change', () => {
    handleRenameFiles(Array.from(ui.rename.folderInput.files || []));
    ui.rename.folderInput.value = '';
  });
  [ui.rename.prefix, ui.rename.suffix, ui.rename.find, ui.rename.replace, ui.rename.start].forEach((input) => {
    input.addEventListener('input', renderRenamePreview);
  });
  ui.rename.caseGroup.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-rename-case]');
    if (!button) return;
    ui.rename.caseGroup.querySelectorAll('button[data-rename-case]').forEach((item) => {
      const active = item === button;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-checked', String(active));
    });
    renderRenamePreview();
  });
  [ui.rename.numberingToggle, ui.rename.preserveToggle, ui.rename.trimToggle].forEach((toggle) => {
    toggle.addEventListener('click', () => {
      setSwitch(toggle, !switchOn(toggle));
      renderRenamePreview();
    });
  });
  ui.rename.applyBtn.addEventListener('click', () => applyRename(false));
  ui.rename.undoBtn.addEventListener('click', undoLastRename);
  bindHold(ui.rename.overwriteHold, ui.rename.overwriteLabel, 'Hold to overwrite', () => applyRename(true));
  bindSearchExpand(ui.rename.searchWrap, ui.rename.searchInput, ui.rename.searchBtn, ui.rename.body, () => {
    filterRows(ui.rename.body, currentFilter(ui.rename.searchInput));
  });

  /* Duplicate Finder */
  bindDropzone(ui.dupes.dropzone, ui.dupes.dropCard, handleDupesFiles);
  ui.dupes.chooseFiles.addEventListener('click', () => ui.dupes.fileInput.click());
  ui.dupes.chooseFolder.addEventListener('click', () => ui.dupes.folderInput.click());
  ui.dupes.dropzone.addEventListener('click', () => ui.dupes.fileInput.click());
  ui.dupes.fileInput.addEventListener('change', () => {
    handleDupesFiles(Array.from(ui.dupes.fileInput.files || []));
    ui.dupes.fileInput.value = '';
  });
  ui.dupes.folderInput.addEventListener('change', () => {
    handleDupesFiles(Array.from(ui.dupes.folderInput.files || []));
    ui.dupes.folderInput.value = '';
  });
  bindHold(ui.dupes.removeHold, ui.dupes.removeLabel, 'Hold to remove selected', removeSelectedDuplicates);
  bindSearchExpand(ui.dupes.searchWrap, ui.dupes.searchInput, ui.dupes.searchBtn, ui.dupes.body, () => {
    const visible = filterRows(ui.dupes.body, currentFilter(ui.dupes.searchInput));
    if (!utils.dupes.scanning && utils.dupes.groups.length) {
      const selected = dupesSelectedSummary();
      ui.dupes.filterNote.textContent = `${plural(visible, 'row', 'rows')} shown · ${plural(selected.count, 'copy', 'copies')} marked Remove`;
    }
  });

  /* Checksum */
  bindDropzone(ui.checksum.dropzone, ui.checksum.dropCard, handleChecksumFiles);
  ui.checksum.chooseFiles.addEventListener('click', () => ui.checksum.fileInput.click());
  ui.checksum.chooseFolder.addEventListener('click', () => ui.checksum.folderInput.click());
  ui.checksum.dropzone.addEventListener('click', () => ui.checksum.fileInput.click());
  ui.checksum.fileInput.addEventListener('change', () => {
    handleChecksumFiles(Array.from(ui.checksum.fileInput.files || []));
    ui.checksum.fileInput.value = '';
  });
  ui.checksum.folderInput.addEventListener('change', () => {
    handleChecksumFiles(Array.from(ui.checksum.folderInput.files || []));
    ui.checksum.folderInput.value = '';
  });
  ui.checksum.computeBtn.addEventListener('click', computeChecksums);
  ui.checksum.expected.addEventListener('input', () => {
    utils.checksum.expected = ui.checksum.expected.value;
    updateCompareBanner();
  });
  bindSearchExpand(ui.checksum.searchWrap, ui.checksum.searchInput, ui.checksum.searchBtn, ui.checksum.body, () => {
    const visible = filterRows(ui.checksum.body, currentFilter(ui.checksum.searchInput));
    if (utils.checksum.results.length && !utils.checksum.hashing) ui.checksum.filterNote.textContent = `${plural(visible, 'file', 'files')} shown`;
  });

  /* Archive */
  bindDropzone(ui.archive.dropzone, ui.archive.packDrop, handleArchivePackFiles);
  ui.archive.chooseFiles.addEventListener('click', () => ui.archive.fileInput.click());
  ui.archive.chooseFolder.addEventListener('click', () => ui.archive.folderInput.click());
  ui.archive.dropzone.addEventListener('click', () => ui.archive.fileInput.click());
  ui.archive.fileInput.addEventListener('change', () => {
    handleArchivePackFiles(Array.from(ui.archive.fileInput.files || []));
    ui.archive.fileInput.value = '';
  });
  ui.archive.folderInput.addEventListener('change', () => {
    handleArchivePackFiles(Array.from(ui.archive.folderInput.files || []));
    ui.archive.folderInput.value = '';
  });
  ui.archive.modeGroup.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-archive-mode]');
    if (!button) return;
    utils.archive.mode = button.dataset.archiveMode === 'extract' ? 'extract' : 'pack';
    utils.archive.error = null;
    utils.archive.result = null;
    renderArchive();
  });
  ui.archive.chooseArchive.addEventListener('click', () => ui.archive.extractInput.click());
  ui.archive.extractDropzone.addEventListener('click', () => ui.archive.extractInput.click());
  bindDropzone(ui.archive.extractDropzone, ui.archive.extractDrop, async (incoming) => {
    const normalized = normalizeIncoming(incoming);
    if (normalized.length) loadArchiveFile(normalized[0].file);
  });
  ui.archive.extractInput.addEventListener('change', () => {
    const file = ui.archive.extractInput.files && ui.archive.extractInput.files[0];
    ui.archive.extractInput.value = '';
    if (file) loadArchiveFile(file);
  });
  ui.archive.nameInput.addEventListener('input', renderArchiveCta);
  ui.archive.keepPaths.addEventListener('click', () => {
    setSwitch(ui.archive.keepPaths, !switchOn(ui.archive.keepPaths));
    renderArchiveCta();
    const files = utils.archive.files;
    if (files.length) {
      ui.archive.fileList.querySelectorAll('.utils-file-copy strong').forEach((node, index) => {
        const item = files[index];
        if (!item) return;
        node.textContent = switchOn(ui.archive.keepPaths) && item.path ? item.path : item.name;
      });
    }
  });
  ui.archive.keepStructure.addEventListener('click', () => {
    setSwitch(ui.archive.keepStructure, !switchOn(ui.archive.keepStructure));
    renderArchiveCta();
  });
  ui.archive.ctaBtn.addEventListener('click', () => {
    if (archiveMode() === 'pack') packArchive();
    else extractArchive();
  });
  ui.archive.unsafeHold.addEventListener('click', (event) => event.preventDefault());
  bindHold(ui.archive.unsafeHold, ui.archive.unsafeLabel, 'Hold to reject unsafe archive', rejectUnsafeArchive);
  bindSearchExpand(ui.archive.searchWrap, ui.archive.searchInput, ui.archive.searchBtn, ui.archive.body, () => {
    const visible = filterRows(ui.archive.body, currentFilter(ui.archive.searchInput));
    if (utils.archive.listing) ui.archive.filterNote.textContent = `${plural(visible, 'file', 'files')} shown${archiveUnsafeCount() ? ` · ${plural(archiveUnsafeCount(), 'unsafe path', 'unsafe paths')}` : ''}`;
  });

  /* Shared clicks: choices, copy, remove pack file, row menus */
  ui.view.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const choice = target.closest('[data-dupe-choice]');
    if (choice) {
      event.preventDefault();
      toggleDupeChoice(Number(choice.dataset.dupeChoice));
      return;
    }
    const copyBtn = target.closest('[data-copy-hash]');
    if (copyBtn) {
      event.preventDefault();
      copyText(copyBtn.dataset.copyHash, 'SHA-256 copied.');
      return;
    }
    const removePack = target.closest('[data-remove-pack-file]');
    if (removePack) {
      event.preventDefault();
      const id = Number(removePack.dataset.removePackFile);
      utils.archive.files = utils.archive.files.filter((item) => item.id !== id);
      renderArchive();
      return;
    }
    const menuTrigger = target.closest('[data-utils-menu]');
    if (!menuTrigger) return;
    event.preventDefault();
    event.stopPropagation();
    if (menuState.trigger === menuTrigger) {
      closeUtilsMenu(true);
      return;
    }
    if (menuTrigger.dataset.utilsMenu === 'rename') {
      const plan = renamePlanCache || buildRenamePlan();
      const entry = plan[Number(menuTrigger.dataset.index)];
      if (!entry) return;
      openUtilsMenu(menuTrigger, [
        { label: 'Copy original name', icon: 'copy', action: () => copyText(entry.item.name, 'Original name copied.') },
        { label: 'Copy new name', icon: 'copy', action: () => copyText(entry.name, 'New name copied.') },
        { separator: true },
        { label: 'Undo last rename', icon: 'chevron-left', quiet: true, action: undoLastRename }
      ]);
      return;
    }
    if (menuTrigger.dataset.utilsMenu === 'dupe') {
      const item = utils.dupes.files.find((entry) => entry.id === Number(menuTrigger.dataset.fileId));
      if (!item) return;
      openUtilsMenu(menuTrigger, [
        {
          label: item.keep ? 'Select for removal' : 'Keep this copy',
          icon: item.keep ? 'x' : 'check',
          action: () => toggleDupeChoice(item.id)
        },
        { label: 'Copy file name', icon: 'copy', action: () => copyText(item.name, 'File name copied.') },
        { label: 'Copy full path', icon: 'copy', action: () => copyText(item.path, 'Path copied.') }
      ]);
      return;
    }
    if (menuTrigger.dataset.utilsMenu === 'checksum') {
      const result = (utils.checksum.results || []).find((entry) => entry.id === Number(menuTrigger.dataset.fileId));
      if (!result) return;
      openUtilsMenu(menuTrigger, [
        { label: 'Copy SHA-256', icon: 'copy', action: () => copyText(result.hash, 'SHA-256 copied.') },
        { label: 'Copy file name', icon: 'copy', action: () => copyText(result.name, 'File name copied.') }
      ]);
    }
  });

  ui.historyClearBtn.addEventListener('click', () => {
    utils.history = [];
    renderHistory();
  });

  document.addEventListener('pointerdown', (event) => {
    if (!menuState.trigger || !ui.menu) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && (ui.menu.contains(target) || target.closest('[data-utils-menu]'))) return;
    closeUtilsMenu(false);
  }, true);
  window.addEventListener('resize', () => { if (menuState.trigger) closeUtilsMenu(false); });
  window.addEventListener('wheel', () => { if (menuState.trigger) closeUtilsMenu(false); }, { passive: true });
  window.addEventListener('touchmove', () => { if (menuState.trigger) closeUtilsMenu(false); }, { passive: true });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menuState.trigger || event.defaultPrevented) return;
    event.preventDefault();
    closeUtilsMenu(true);
  });
}

function initUtils() {
  const view = $('view-utils');
  if (!view) return;
  ui = {
    view,
    title: $('utilsTitle'),
    eyebrow: $('utilsEyebrow'),
    lede: $('utilsLede'),
    panels: Array.from(view.querySelectorAll('[data-utils-panel]')),
    rename: {
      dropCard: $('utilsPanelRename').querySelector('.utils-drop-card'),
      dropzone: $('renameDropzone'),
      dropHelp: $('renameDropHelp'),
      fileInput: $('renameFileInput'),
      folderInput: $('renameFolderInput'),
      chooseFiles: $('renameChooseFiles'),
      chooseFolder: $('renameChooseFolder'),
      prefix: $('renamePrefix'),
      suffix: $('renameSuffix'),
      find: $('renameFind'),
      replace: $('renameReplace'),
      start: $('renameStart'),
      caseGroup: $('renameCase'),
      numberingToggle: $('renameNumberingToggle'),
      preserveToggle: $('renamePreserveToggle'),
      trimToggle: $('renameTrimToggle'),
      badge: $('renameBadge'),
      previewBadge: $('renamePreviewBadge'),
      previewNote: $('renamePreviewNote'),
      searchWrap: $('renameSearchWrap'),
      searchInput: $('renameSearch'),
      searchBtn: $('renameSearchBtn'),
      body: $('renamePreviewBody'),
      actionNote: $('renameActionNote'),
      undoBtn: $('renameUndoBtn'),
      overwriteHold: $('renameOverwriteHold'),
      overwriteLabel: $('renameOverwriteLabel'),
      applyBtn: $('renameApplyBtn'),
      applyLabel: $('renameApplyLabel'),
      result: $('renameResult'),
      resultTitle: $('renameResultTitle'),
      resultBadge: $('renameResultBadge'),
      resultNote: $('renameResultNote'),
      resultLinks: $('renameResultLinks')
    },
    dupes: {
      dropCard: $('utilsPanelDupes').querySelector('.utils-drop-card'),
      dropzone: $('dupesDropzone'),
      dropHelp: $('dupesDropHelp'),
      fileInput: $('dupesFileInput'),
      folderInput: $('dupesFolderInput'),
      chooseFiles: $('dupesChooseFiles'),
      chooseFolder: $('dupesChooseFolder'),
      badge: $('dupesBadge'),
      empty: $('dupesEmpty'),
      resultsWrap: $('dupesResultsWrap'),
      summary: $('dupesSummary'),
      summaryTitle: $('dupesSummaryTitle'),
      summaryText: $('dupesSummaryText'),
      filterNote: $('dupesFilterNote'),
      searchWrap: $('dupesSearchWrap'),
      searchInput: $('dupesSearch'),
      searchBtn: $('dupesSearchBtn'),
      body: $('dupesTableBody'),
      actionNote: $('dupesActionNote'),
      removeHold: $('dupesRemoveHold'),
      removeLabel: $('dupesRemoveLabel')
    },
    checksum: {
      dropCard: $('utilsPanelChecksum').querySelector('.utils-drop-card'),
      dropzone: $('checksumDropzone'),
      dropHelp: $('checksumDropHelp'),
      fileInput: $('checksumFileInput'),
      folderInput: $('checksumFolderInput'),
      chooseFiles: $('checksumChooseFiles'),
      chooseFolder: $('checksumChooseFolder'),
      badge: $('checksumBadge'),
      listBadge: $('checksumListBadge'),
      empty: $('checksumEmpty'),
      resultsWrap: $('checksumResultsWrap'),
      filterNote: $('checksumFilterNote'),
      searchWrap: $('checksumSearchWrap'),
      searchInput: $('checksumSearch'),
      searchBtn: $('checksumSearchBtn'),
      body: $('checksumTableBody'),
      expected: $('checksumExpected'),
      compareBanner: $('checksumCompareBanner'),
      compareBadge: $('checksumCompareBadge'),
      compareText: $('checksumCompareText'),
      actionNote: $('checksumActionNote'),
      computeBtn: $('checksumComputeBtn'),
      computeLabel: $('checksumComputeLabel')
    },
    archive: {
      modeGroup: $('archiveMode'),
      modeBadge: $('archiveModeBadge'),
      packDrop: $('archivePackDrop'),
      extractDrop: $('archiveExtractDrop'),
      fileInput: $('archiveFileInput'),
      folderInput: $('archiveFolderInput'),
      extractInput: $('archiveExtractInput'),
      dropzone: $('archiveDropzone'),
      extractDropzone: $('archiveExtractDropzone'),
      chooseFiles: $('archiveChooseFiles'),
      chooseFolder: $('archiveChooseFolder'),
      chooseArchive: $('archiveChooseArchive'),
      extractHelp: $('archiveExtractHelp'),
      packCard: $('archivePackCard'),
      extractCard: $('archiveExtractCard'),
      nameInput: $('archiveName'),
      keepPaths: $('archiveKeepPaths'),
      keepStructure: $('archiveKeepStructure'),
      packBadge: $('archivePackBadge'),
      filesEmpty: $('archiveFilesEmpty'),
      fileList: $('archiveFileList'),
      archiveBadge: $('archiveArchiveBadge'),
      meta: $('archiveMeta'),
      contentsEmpty: $('archiveContentsEmpty'),
      contentsWrap: $('archiveContentsWrap'),
      filterNote: $('archiveFilterNote'),
      searchWrap: $('archiveSearchWrap'),
      searchInput: $('archiveSearch'),
      searchBtn: $('archiveSearchBtn'),
      body: $('archiveContentsBody'),
      errorCard: $('archiveErrorCard'),
      errorTitle: $('archiveErrorTitle'),
      errorText: $('archiveErrorText'),
      result: $('archiveResult'),
      resultTitle: $('archiveResultTitle'),
      resultBadge: $('archiveResultBadge'),
      resultNote: $('archiveResultNote'),
      resultLinks: $('archiveResultLinks'),
      actionNote: $('archiveActionNote'),
      ctaBtn: $('archiveCtaBtn'),
      ctaIcon: $('archiveCtaIcon'),
      ctaLabel: $('archiveCtaLabel'),
      ctaJob: $('archiveCtaJob'),
      ctaPct: $('archiveCtaPct'),
      ctaFill: $('archiveCtaFill'),
      unsafeHold: $('archiveUnsafeHold'),
      unsafeLabel: $('archiveUnsafeLabel')
    },
    historyClearBtn: $('utilsHistoryClearBtn'),
    historyList: $('utilsHistoryList'),
    menu: $('utilsMenu')
  };
  bindToolEvents();
  renderUtils();
}

function resetUtilsData() {
  removeOutputs(utils.outputs.map((output) => output.id));
  utils.outputs = [];
  utils.history = [];
  utils.rename.files = [];
  utils.rename.last = null;
  utils.rename.busy = false;
  utils.rename.query = '';
  utils.dupes.files = [];
  utils.dupes.groups = [];
  utils.dupes.scanning = false;
  utils.dupes.scanned = false;
  utils.dupes.removedCount = 0;
  utils.dupes.reclaimed = 0;
  utils.dupes.query = '';
  utils.checksum.files = [];
  utils.checksum.results = [];
  utils.checksum.hashing = false;
  utils.checksum.hashedCount = 0;
  utils.checksum.expected = '';
  utils.checksum.query = '';
  utils.dupes.token = (utils.dupes.token || 0) + 1;
  utils.checksum.token = (utils.checksum.token || 0) + 1;
  utils.archive.mode = 'pack';
  utils.archive.files = [];
  utils.archive.archive = null;
  utils.archive.listing = null;
  utils.archive.loading = null;
  utils.archive.error = null;
  utils.archive.packing = false;
  utils.archive.extracting = false;
  utils.archive.progress = 0;
  utils.archive.result = null;
  utils.processing = false;
  if (ui) {
    closeUtilsMenu(false);
    ui.rename.prefix.value = '';
    ui.rename.suffix.value = '';
    ui.rename.find.value = '';
    ui.rename.replace.value = '';
    ui.rename.start.value = '1';
    ui.rename.searchInput.value = '';
    ui.rename.caseGroup.querySelectorAll('button[data-rename-case]').forEach((button) => {
      const active = button.dataset.renameCase === 'keep';
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', String(active));
    });
    setSwitch(ui.rename.numberingToggle, true);
    setSwitch(ui.rename.preserveToggle, true);
    setSwitch(ui.rename.trimToggle, true);
    ui.dupes.searchInput.value = '';
    ui.checksum.searchInput.value = '';
    ui.checksum.expected.value = '';
    ui.archive.nameInput.value = 'archive.zip';
    ui.archive.searchInput.value = '';
    setSwitch(ui.archive.keepPaths, true);
    setSwitch(ui.archive.keepStructure, true);
    ui.rename.result.hidden = true;
    ui.rename.resultLinks.replaceChildren();
    renderUtils();
  }
  renderLibrary();
}

export { initUtils, renderUtils, resetUtilsData, captureUtilsSetup, applyUtilsSetup };
