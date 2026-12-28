/* Inspector view and asynchronous metadata inspection for queue jobs. */

import { FORMATS } from '../config.js';
import { state } from '../state.js';
import { dom, icon, formatBytes, sourceLabel, makeThumb, statusPill, setDimsContent } from '../dom.js';
import { inspectFile, trimNumber } from '../image/metadata.js';
import { applySearchFilter } from './queue-view.js';

function startInspection(job) {
  if (!job) return;
  const token = Symbol('inspect');
  job.inspectToken = token;
  job.metaStatus = 'loading';
  job.metaError = null;

  inspectFile(job.file)
    .then((meta) => {
      if (!state.jobs.has(job.id) || job.inspectToken !== token) return;
      job.meta = meta;
      job.metaStatus = 'ready';
      updateMetaUI(job);
    })
    .catch(() => {
      if (!state.jobs.has(job.id) || job.inspectToken !== token) return;
      job.metaStatus = 'error';
      job.metaError = 'Could not read metadata for this file.';
      updateMetaUI(job);
    });
}

function updateMetaUI(job) {
  document.querySelectorAll(`[data-card-id="${job.id}"] [data-dims]`).forEach((el) => setDimsContent(el, job));
  if (state.searchQuery.trim()) applySearchFilter();
  if (state.view === 'inspector' && state.selectedJobId === job.id) renderInspector();
}

function formatBitrate(bps) {
  if (bps >= 1000000) return `${(bps / 1000000).toFixed(2)} Mbps`;
  if (bps >= 1000) return `${Math.round(bps / 1000)} kbps`;
  return `${Math.round(bps)} bps`;
}

function formatDuration(ms) {
  if (ms >= 1000) return `${trimNumber(ms / 1000)} s`;
  return `${Math.round(ms)} ms`;
}

function buildInspectorEmpty() {
  const wrap = document.createElement('div');
  wrap.className = 'detail-empty';
  const iconWrap = document.createElement('span');
  iconWrap.className = 'empty-icon';
  iconWrap.setAttribute('aria-hidden', 'true');
  iconWrap.append(icon('inspect', 23));
  const title = document.createElement('p');
  title.className = 'empty-title';
  title.textContent = 'No file selected';
  const copy = document.createElement('p');
  copy.className = 'empty-copy';
  copy.textContent = 'Add images from the Convert screen. Then pick a file to see codec, resolution, HDR, bitrate, and embedded tags.';
  wrap.append(iconWrap, title, copy);
  return wrap;
}

function buildMetaSkeleton() {
  const grid = document.createElement('div');
  grid.className = 'meta-grid';
  grid.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 6; i += 1) {
    const cell = document.createElement('div');
    cell.className = 'meta-cell';
    const label = document.createElement('span');
    label.className = 'skeleton sk-label';
    const value = document.createElement('span');
    value.className = 'skeleton sk-value';
    cell.append(label, value);
    grid.append(cell);
  }
  return grid;
}

function addMetaCell(grid, label, value, note) {
  const cell = document.createElement('div');
  cell.className = 'meta-cell';
  const labelEl = document.createElement('p');
  labelEl.className = 'meta-label';
  labelEl.textContent = label;
  const valueEl = document.createElement('p');
  valueEl.className = 'meta-value';
  valueEl.textContent = value;
  cell.append(labelEl, valueEl);
  if (note) {
    const noteEl = document.createElement('p');
    noteEl.className = 'meta-note';
    noteEl.textContent = note;
    cell.append(noteEl);
  }
  grid.append(cell);
}

function buildInspectorFootnote() {
  const note = document.createElement('p');
  note.className = 'detail-footnote';
  note.append(
    icon('info', 15),
    document.createTextNode('Read from file headers. HDR and color details are best-effort; unusual or proprietary profiles may not be fully detected.')
  );
  return note;
}

function buildDetail(job) {
  const fragment = document.createDocumentFragment();

  const head = document.createElement('div');
  head.className = 'detail-head';
  head.append(makeThumb(job, 'detail-thumb-wrap', 'detail-thumb', 'detail-thumb-fallback', 24, 'detail-thumb-skeleton'));
  const copy = document.createElement('div');
  copy.className = 'detail-head-copy';
  const name = document.createElement('p');
  name.className = 'detail-file-name';
  name.textContent = job.file.name;
  const sub = document.createElement('div');
  sub.className = 'detail-sub';
  sub.append(
    statusPill(job),
    document.createElement('span'),
    document.createTextNode(`${sourceLabel(job.file)} · ${formatBytes(job.file.size)}`)
  );
  sub.children[1].remove();
  copy.append(name, sub);
  head.append(copy);
  fragment.append(head);

  if (job.metaStatus === 'loading' || job.metaStatus === 'idle') {
    fragment.append(buildMetaSkeleton());
    const loading = document.createElement('p');
    loading.className = 'detail-loading-note';
    loading.append(icon('inspect', 15), document.createTextNode('Reading metadata from file headers…'));
    fragment.append(loading);
    return fragment;
  }

  if (job.metaStatus === 'error' || !job.meta) {
    const error = document.createElement('p');
    error.className = 'tag-empty';
    error.textContent = job.metaError || 'Could not read metadata for this file.';
    fragment.append(error, buildInspectorFootnote());
    return fragment;
  }

  const meta = job.meta;
  const grid = document.createElement('div');
  grid.className = 'meta-grid handoff';

  addMetaCell(grid, 'Codec', meta.codec, meta.codecNote || 'Container format');

  if (meta.width && meta.height) {
    const megapixels = (meta.width * meta.height) / 1000000;
    addMetaCell(grid, 'Resolution', `${meta.width} × ${meta.height}`, `${megapixels >= 10 ? megapixels.toFixed(1) : megapixels.toFixed(2)} megapixels`);
  } else {
    addMetaCell(grid, 'Resolution', 'Unknown', 'Could not read the image dimensions.');
  }

  addMetaCell(grid, 'HDR', meta.hdrValue, meta.hdrNote);

  if (meta.bitrateBps != null) {
    addMetaCell(grid, 'Bitrate', formatBitrate(meta.bitrateBps), `Estimated from ${formatDuration(meta.durationMs)} of animation.`);
  } else {
    addMetaCell(grid, 'Bitrate', '—', 'Still images have no duration, so bitrate does not apply. Animated GIF and WebP files report it.');
  }

  addMetaCell(grid, 'File size', formatBytes(job.file.size), 'Original input file');
  addMetaCell(grid, 'Output target', FORMATS[job.status === 'done' && job.output ? job.output.format : state.format].label, job.status === 'done' && job.output ? 'Converted file is ready to download.' : 'The format used by the next Convert action.');
  fragment.append(grid);

  const tagsWrap = document.createElement('div');
  tagsWrap.className = 'detail-tags handoff';
  const tagsLabel = document.createElement('p');
  tagsLabel.className = 'meta-label';
  tagsLabel.textContent = 'Embedded tags';
  tagsWrap.append(tagsLabel);

  const tags = meta.tags || [];
  if (tags.length) {
    const list = document.createElement('div');
    list.className = 'tag-list';
    tags.forEach((tag) => {
      const chip = document.createElement('span');
      chip.className = 'tag-chip';
      const key = document.createElement('strong');
      key.textContent = tag.name;
      chip.append(key, document.createTextNode(tag.value));
      list.append(chip);
    });
    tagsWrap.append(list);
  } else {
    const empty = document.createElement('p');
    empty.className = 'tag-empty';
    empty.textContent = 'No embedded tags were found in this file.';
    tagsWrap.append(empty);
  }
  fragment.append(tagsWrap, buildInspectorFootnote());
  return fragment;
}

function renderInspector() {
  const jobs = state.order.map((id) => state.jobs.get(id)).filter(Boolean);
  if (!state.selectedJobId || !state.jobs.has(state.selectedJobId)) {
    state.selectedJobId = state.order[0] || null;
  }

  dom.inspectorCount.textContent = String(jobs.length);
  const fragment = document.createDocumentFragment();
  jobs.forEach((job) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `inspector-file${job.id === state.selectedJobId ? ' is-active' : ''}`;
    button.dataset.inspectFile = String(job.id);
    button.setAttribute('aria-pressed', String(job.id === state.selectedJobId));
    button.append(makeThumb(job, 'inspector-file-thumb-wrap', 'inspector-file-thumb', 'inspector-file-thumb-fallback', 16, 'inspector-file-thumb-skeleton'));
    const name = document.createElement('span');
    name.className = 'inspector-file-name';
    name.textContent = job.file.name;
    name.title = job.file.name;
    const type = document.createElement('span');
    type.className = 'inspector-file-type';
    type.textContent = sourceLabel(job.file);
    button.append(name, type);
    fragment.append(button);
  });
  dom.inspectorFileList.replaceChildren(fragment);

  const hasJobs = jobs.length > 0;
  dom.inspectorFileList.hidden = !hasJobs;
  dom.inspectorFilesEmpty.hidden = hasJobs;

  const selected = state.selectedJobId ? state.jobs.get(state.selectedJobId) : null;
  dom.inspectorDetail.replaceChildren(selected ? buildDetail(selected) : buildInspectorEmpty());
}

function selectJob(id) {
  const job = state.jobs.get(id);
  if (!job) return;
  state.selectedJobId = id;
  if (job.metaStatus === 'idle') startInspection(job);
  if (state.view === 'inspector') renderInspector();
}

export { startInspection, updateMetaUI, renderInspector, selectJob };
