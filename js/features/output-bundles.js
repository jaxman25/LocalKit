/* Compact grouped multi-file outputs: local ZIP bundling and per-file disclosure lists. */

import { createZip } from '../utils/engine.js';
import { icon, formatBytes, plural, splitName } from '../dom.js';
import { showToast } from '../ui/toast.js';

const VIDEO_OUT_EXT = new Set(['mp4', 'mkv', 'webm', 'mov', 'gif']);
const groups = new Map();
const bundleStates = new Map();
let instanceCounter = 0;

function bundleState(id) {
  if (!bundleStates.has(id)) {
    bundleStates.set(id, { busy: false, progress: 0, expanded: false, count: 0 });
  }
  return bundleStates.get(id);
}

function safeZipName(name, fallback = 'file') {
  let value = String(name || '').replace(/\\/g, '/').split('/').pop() || '';
  value = value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim();
  if (!value || value === '.' || value === '..') value = fallback;
  return value;
}

function uniqueZipName(name, used) {
  const split = splitName(name);
  const ext = split.ext ? `.${split.ext}` : '';
  let candidate = name;
  let index = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${split.base}-${index}${ext}`;
    index += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function slug(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\.[a-z0-9]{1,6}$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'files';
}

function zipNameFor(source, label) {
  const base = splitName(String(source || '')).base || 'files';
  const suffix = slug(label || 'files');
  const combined = `${base}-${suffix}`.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '');
  return `${combined || 'files'}.zip`;
}

export function createOutputGroup({ id, kind = 'file-text', iconName, source, label, files, at = 0, zipName }) {
  const list = (files || []).filter((file) => file && file.url);
  const totalSize = list.reduce((sum, file) => sum + (Number(file.size) || 0), 0);
  const summary = `${plural(list.length, 'file', 'files')} · ${formatBytes(totalSize)} · ${label || 'Output files'}`;
  const group = {
    id,
    kind,
    iconName: iconName || kind,
    source: source || 'Output files',
    label: label || 'Output files',
    files: list,
    totalSize,
    summary,
    at,
    zipName: zipName || zipNameFor(source, label)
  };
  return group;
}

export function pdfOutputGroup(job) {
  const outputList = Array.isArray(job.outputs) ? job.outputs : [];
  const formats = [...new Set(outputList.map((output) => String(output.format || 'pdf').toUpperCase()))];
  const task = job.taskLabel || 'PDF';
  const label = `${task} → ${formats.join(' + ') || 'PDF'}`;
  const imageOnly = formats.length > 0 && formats.every((format) => format === 'PNG' || format === 'JPG');
  const files = outputList.map((output) => ({
    name: output.name,
    size: output.size || (output.blob ? output.blob.size : 0),
    url: output.url,
    blob: output.blob || null,
    format: String(output.format || 'pdf').toUpperCase()
  }));
  const group = createOutputGroup({
    id: `pdf-${job.id}`,
    kind: imageOnly ? 'image' : 'file-text',
    iconName: imageOnly ? 'image' : 'file-text',
    source: job.sourceName || 'PDF job',
    label,
    files,
    at: Number.isFinite(job.createdAt) ? job.createdAt : 0
  });
  group.taskLabel = task;
  return group;
}

export function avOutputGroup(job) {
  const outputList = Array.isArray(job.outputs) ? job.outputs : [];
  const target = job.outputFormatLabel || outputList[0]?.formatLabel || String(outputList[0]?.ext || 'file').toUpperCase();
  const splitParts = job.fixedOperation === 'cue-split' || job.kind === 'cue-track'
    || (outputList.length > 1 && outputList.every((output) => /_part\d+\./i.test(output.name || '')));
  const task = splitParts ? 'Split' : (job.kind === 'merge' ? 'Merge' : 'Convert');
  const label = `${task} → ${target}`;
  const files = outputList.map((output) => ({
    name: output.name,
    size: output.size || (output.blob ? output.blob.size : 0),
    url: output.url,
    blob: output.blob || null,
    format: String(output.ext || splitName(output.name).ext || 'file').toUpperCase()
  }));
  const source = job.kind === 'merge' ? job.fileName : (job.sourceName || job.fileName || 'Media job');
  const videoOut = outputList.length > 0
    ? outputList.every((output) => VIDEO_OUT_EXT.has(String(output.ext || splitName(output.name).ext || '').toLowerCase()))
    : false;
  return createOutputGroup({
    id: `av-${job.id}`,
    kind: videoOut ? 'video' : 'audio',
    source,
    label,
    files,
    at: Number.isFinite(job.createdAt) ? job.createdAt : 0
  });
}

export function singleOutputGroup({ id, kind = 'file-text', source, format, name, size, url, at = 0 }) {
  return {
    id,
    kind,
    iconName: kind,
    source: source || 'LocalKit',
    label: format || 'File',
    at,
    summary: `${format || 'File'} · ${formatBytes(size || 0)}`,
    totalSize: size || 0,
    zipName: '',
    files: [{ name, size: size || 0, url, blob: null, format: format || 'FILE' }]
  };
}

function registerGroup(group) {
  groups.set(group.id, group);
  const state = bundleState(group.id);
  state.count = group.files.length;
  return state;
}

function applyButtonState(button, state) {
  if (!button) return;
  button.classList.toggle('is-busy', state.busy);
  button.disabled = state.busy;
  button.setAttribute('aria-busy', String(state.busy));
  button.setAttribute('aria-disabled', String(state.busy));
  const idle = button.querySelector('.output-bundle-download-idle');
  const busy = button.querySelector('.output-bundle-download-busy');
  const label = button.querySelector('[data-bundle-progress-label]');
  const fill = button.querySelector('[data-bundle-progress-fill]');
  if (idle) idle.hidden = state.busy;
  if (busy) busy.hidden = !state.busy;
  const percent = Math.round(Math.max(0, Math.min(1, state.progress || 0)) * 100);
  if (label) label.textContent = `Zipping ${percent}%`;
  if (fill) fill.style.width = `${percent}%`;
}

function applyDisclosureState(container, state, count) {
  if (!container) return;
  const toggle = container.querySelector('.output-bundle-toggle');
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(state.expanded));
    const toggleLabel = toggle.querySelector('.output-bundle-toggle-label');
    if (toggleLabel) toggleLabel.textContent = `${state.expanded ? 'Hide files' : 'View files'} (${count})`;
  }
  const list = container.querySelector('.output-bundle-files');
  if (list) list.hidden = !state.expanded;
}

function syncBundleDom(id) {
  const state = bundleState(id);
  document.querySelectorAll(`[data-output-bundle="${id}"]`).forEach((container) => {
    applyButtonState(container.querySelector('[data-bundle-download]'), state);
    applyDisclosureState(container, state, state.count);
  });
  document.querySelectorAll(`[data-bundle-download="${id}"]`).forEach((button) => applyButtonState(button, state));
}

function makeDownloadButton(group, state) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn--small btn--primary output-bundle-download';
  button.dataset.bundleDownload = group.id;
  button.setAttribute('aria-label', `Download all ${group.files.length} files from ${group.source} as a ZIP`);

  const idle = document.createElement('span');
  idle.className = 'output-bundle-download-idle';
  idle.append(icon('download', 14), document.createTextNode('Download all (.zip)'));

  const busy = document.createElement('span');
  busy.className = 'output-bundle-download-busy';
  busy.hidden = true;
  const busyIcon = icon('archive', 14);
  const label = document.createElement('span');
  label.dataset.bundleProgressLabel = '';
  label.textContent = 'Zipping 0%';
  const track = document.createElement('span');
  track.className = 'output-bundle-progress-track';
  track.setAttribute('aria-hidden', 'true');
  const fill = document.createElement('span');
  fill.className = 'output-bundle-progress-fill';
  fill.dataset.bundleProgressFill = '';
  track.append(fill);
  busy.append(busyIcon, label, track);

  button.append(idle, busy);
  applyButtonState(button, state);
  return button;
}

function makeToggleButton(group, state, listId) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'output-bundle-toggle';
  toggle.dataset.bundleToggle = group.id;
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', listId);
  const label = document.createElement('span');
  label.className = 'output-bundle-toggle-label';
  label.textContent = `View files (${group.files.length})`;
  toggle.append(label, icon('chevron-down', 14));
  toggle.dataset.bundleCount = String(group.files.length);
  return toggle;
}

function buildFileList(group, listId) {
  const list = document.createElement('ul');
  list.className = 'output-bundle-files';
  list.id = listId;
  list.dataset.bundleFiles = group.id;
  list.hidden = true;
  const groupState = bundleState(group.id);

  group.files.forEach((file) => {
    const li = document.createElement('li');
    li.className = 'output-bundle-file';
    const fileFormat = file.format || splitName(file.name).ext.toUpperCase() || 'FILE';
    const fileKind = /^(PNG|JPG|JPEG|WEBP|GIF|BMP|AVIF)$/i.test(fileFormat) ? 'image' : (group.kind === 'archive' ? 'archive' : 'file-text');
    const fileIcon = document.createElement('span');
    fileIcon.className = 'output-bundle-file-icon';
    fileIcon.setAttribute('aria-hidden', 'true');
    fileIcon.append(icon(fileKind, 14));

    const copy = document.createElement('span');
    copy.className = 'output-bundle-file-copy';
    const name = document.createElement('strong');
    name.className = 'output-bundle-file-name';
    name.textContent = file.name;
    name.title = file.name;
    const meta = document.createElement('span');
    meta.className = 'output-bundle-file-meta';
    meta.textContent = `${fileFormat} · ${formatBytes(file.size)}`;
    copy.append(name, meta);

    const link = document.createElement('a');
    link.className = 'output-bundle-file-download';
    link.href = file.url;
    link.download = file.name;
    link.setAttribute('aria-label', `Download ${file.name}`);
    link.title = `Download ${file.name}`;
    link.append(icon('download', 13), document.createTextNode('Download'));
    li.append(fileIcon, copy, link);
    list.append(li);
  });

  applyDisclosureState(list.parentElement || list, groupState, group.files.length);
  return list;
}

/* Shared disclosure + download controls for an existing queue card (for example an AV job). */
export function buildOutputBundleControls(group, { showSummary = true } = {}) {
  const state = registerGroup(group);
  const wrap = document.createElement('div');
  wrap.className = 'output-bundle-controls';
  wrap.dataset.outputBundle = group.id;

  if (showSummary) {
    const summary = document.createElement('p');
    summary.className = 'output-bundle-summary';
    summary.textContent = group.summary;
    wrap.append(summary);
  }

  const actions = document.createElement('div');
  actions.className = 'output-bundle-actions';
  actions.append(makeDownloadButton(group, state), makeToggleButton(group, state, `bundle-files-${group.id}-${++instanceCounter}`));
  wrap.append(actions);

  const listId = actions.querySelector('.output-bundle-toggle').getAttribute('aria-controls');
  wrap.append(buildFileList(group, listId));
  syncBundleDom(group.id);
  return wrap;
}

export function buildOutputBundleCard(group, { tag = 'article', variant = 'queue', className = '', attrs = {} } = {}) {
  const state = registerGroup(group);
  const card = document.createElement(tag);
  card.className = `output-bundle output-bundle--${variant}${className ? ` ${className}` : ''}`;
  card.dataset.outputBundle = group.id;
  Object.entries(attrs || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) card.setAttribute(key, String(value));
  });

  const head = document.createElement('div');
  head.className = 'output-bundle-head';
  const iconWrap = document.createElement('span');
  iconWrap.className = 'output-bundle-icon';
  iconWrap.setAttribute('aria-hidden', 'true');
  iconWrap.append(icon(group.iconName || group.kind || 'file-text', 18));

  const copy = document.createElement('div');
  copy.className = 'output-bundle-copy';
  const titleRow = document.createElement('div');
  titleRow.className = 'output-bundle-title-row';
  const name = document.createElement('strong');
  name.className = 'output-bundle-name';
  name.textContent = group.source;
  name.title = group.source;
  const done = document.createElement('span');
  done.className = 'status-pill status--done';
  done.append(icon('check', 12), document.createTextNode('Done'));
  titleRow.append(name, done);
  const summary = document.createElement('p');
  summary.className = 'output-bundle-summary';
  summary.textContent = group.summary;
  copy.append(titleRow, summary);
  head.append(iconWrap, copy);

  const actions = document.createElement('div');
  actions.className = 'output-bundle-actions';
  const listId = `bundle-files-${group.id}-${++instanceCounter}`;
  actions.append(makeDownloadButton(group, state), makeToggleButton(group, state, listId));

  const list = buildFileList(group, listId);
  card.append(head, actions, list);
  applyButtonState(actions.querySelector('[data-bundle-download]'), state);
  applyDisclosureState(card, state, group.files.length);
  return card;
}

async function downloadBundle(id) {
  const group = groups.get(id);
  const state = bundleState(id);
  if (!group || state.busy) return;
  state.busy = true;
  state.progress = 0.01;
  syncBundleDom(id);
  try {
    const used = new Set();
    const entries = [];
    for (let i = 0; i < group.files.length; i += 1) {
      const file = group.files[i];
      let blob = file.blob || null;
      if (!blob && file.url) {
        const response = await fetch(file.url);
        if (!response.ok) throw new Error(`Could not read ${file.name}.`);
        blob = await response.blob();
      }
      if (!blob) throw new Error(`Could not read ${file.name}.`);
      const path = uniqueZipName(safeZipName(file.name, `file-${i + 1}`), used);
      entries.push({ path, blob });
    }
    const bytes = await createZip(entries, (progress) => {
      state.progress = Math.min(0.97, Math.max(0.02, Number(progress) || 0) * 0.95);
      syncBundleDom(id);
    });
    const zipBlob = new Blob([bytes], { type: 'application/zip' });
    const url = URL.createObjectURL(zipBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = group.zipName || zipNameFor(group.source, group.label);
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    state.busy = false;
    state.progress = 1;
    syncBundleDom(id);
    showToast(`Downloaded "${link.download}" (${plural(group.files.length, 'file', 'files')}).`);
  } catch (error) {
    state.busy = false;
    state.progress = 0;
    syncBundleDom(id);
    showToast(error && error.message ? error.message : 'Could not create ZIP.');
  }
}

export function initOutputBundles() {
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const toggle = target.closest('[data-bundle-toggle]');
    if (toggle) {
      event.preventDefault();
      const id = toggle.dataset.bundleToggle;
      const state = bundleState(id);
      state.expanded = !state.expanded;
      syncBundleDom(id);
      return;
    }
    const download = target.closest('[data-bundle-download]');
    if (download) {
      event.preventDefault();
      downloadBundle(download.dataset.bundleDownload);
    }
  });
}

export function resetOutputBundleState() {
  groups.clear();
  bundleStates.clear();
}

export function getOutputBundleState(id) {
  return bundleStates.get(id) || null;
}
