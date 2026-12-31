/* Library view: completed outputs, with compact grouped cards for multi-file jobs. */

import { FORMATS } from '../config.js';
import { state } from '../state.js';
import { av } from '../av/state.js';
import { pdf } from '../pdf/state.js';
import { utils } from '../utils/state.js';
import { dom, icon, formatBytes, plural } from '../dom.js';
import { avOutputGroup, pdfOutputGroup, singleOutputGroup, createOutputGroup, buildOutputBundleCard } from './output-bundles.js';

const VIDEO_OUT_EXT = new Set(['mp4', 'mkv', 'webm', 'mov', 'gif']);
const UTILITY_TOOL_LABELS = {
  'batch-rename': 'Batch Rename',
  'duplicate-finder': 'Duplicate Finder',
  checksum: 'Checksum',
  archive: 'Archive'
};

function collectOutputGroups() {
  const groups = [];

  av.jobs.forEach((job) => {
    if (job.hidden || !Array.isArray(job.outputs) || !job.outputs.length) return;
    groups.push(avOutputGroup(job));
  });

  state.order.forEach((id) => {
    const job = state.jobs.get(id);
    if (!job || job.status !== 'done' || !job.output) return;
    groups.push(singleOutputGroup({
      id: `img-${job.id}`,
      kind: 'image',
      source: job.file ? job.file.name : '',
      format: FORMATS[job.output.format] ? FORMATS[job.output.format].label : 'Image',
      name: job.output.name,
      size: job.output.blob ? job.output.blob.size : 0,
      url: job.output.url,
      at: Number.isFinite(job.createdAt) ? job.createdAt : 0
    }));
  });

  pdf.jobs.forEach((job) => {
    if (!Array.isArray(job.outputs) || !job.outputs.length) return;
    groups.push(pdfOutputGroup(job));
  });

  const utilityBatches = new Map();
  utils.outputs.forEach((output) => {
    const key = output.groupId ? `util-${output.groupId}` : `util-single-${output.id}`;
    if (!utilityBatches.has(key)) utilityBatches.set(key, []);
    utilityBatches.get(key).push(output);
  });
  utilityBatches.forEach((outputs, key) => {
    const first = outputs[0];
    if (outputs.length === 1) {
      groups.push(singleOutputGroup({
        id: key,
        kind: first.kind || 'file-text',
        source: first.source || 'Files & Utilities',
        format: first.format || 'FILE',
        name: first.name,
        size: first.size || (first.blob ? first.blob.size : 0),
        url: first.url,
        at: Number.isFinite(first.at) ? first.at : 0
      }));
      return;
    }
    const files = outputs.map((output) => ({
      name: output.name,
      size: output.size || (output.blob ? output.blob.size : 0),
      url: output.url,
      blob: output.blob || null,
      format: output.format || 'FILE'
    }));
    const at = Math.max(...outputs.map((output) => (Number.isFinite(output.at) ? output.at : 0)));
    const group = createOutputGroup({
      id: key,
      kind: first.kind || 'file-text',
      iconName: first.kind || 'file-text',
      source: first.groupSource || first.source || 'Files & Utilities',
      label: first.groupLabel || UTILITY_TOOL_LABELS[first.tool] || 'Files',
      files,
      at,
      zipName: first.zipName || ''
    });
    if (!first.zipName) group.zipName = `${String(first.groupSource || first.source || 'files').replace(/\.[a-z0-9]{1,6}$/i, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'files'}-${String(first.groupLabel || 'files').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase()}.zip`;
    groups.push(group);
  });

  groups.sort((a, b) => (b.at || 0) - (a.at || 0));
  return groups;
}

function buildItem(group) {
  const item = group.files[0];
  const li = document.createElement('li');
  li.className = 'library-item';
  li.dataset.librarySingle = group.id;

  const badge = document.createElement('span');
  badge.className = 'library-item-icon';
  badge.setAttribute('aria-hidden', 'true');
  badge.append(icon(group.kind || 'file-text', 18));

  const copy = document.createElement('div');
  copy.className = 'library-item-copy';
  const name = document.createElement('strong');
  name.className = 'library-item-name';
  name.textContent = item.name;
  name.title = item.name;
  const meta = document.createElement('span');
  meta.className = 'library-item-meta';
  const fileFormat = item.format || group.label || 'FILE';
  const size = item.size || 0;
  meta.textContent = [fileFormat, formatBytes(size), group.source ? `from ${group.source}` : ''].filter(Boolean).join(' · ');
  copy.append(name, meta);

  const download = document.createElement('a');
  download.className = 'library-download';
  download.href = item.url;
  download.download = item.name;
  download.setAttribute('aria-label', `Download ${item.name}`);
  download.title = `Download ${item.name}`;
  download.append(icon('download', 14), document.createTextNode('Download'));

  li.append(badge, copy, download);
  return li;
}

function renderLibrary() {
  if (!dom.libraryList) return;
  const groups = collectOutputGroups();
  const totalFiles = groups.reduce((sum, group) => sum + group.files.length, 0);
  dom.libraryEmpty.hidden = groups.length > 0;
  dom.libraryListWrap.hidden = groups.length === 0;
  dom.libraryCount.textContent = plural(totalFiles, 'file', 'files');

  const fragment = document.createDocumentFragment();
  groups.forEach((group) => {
    if (group.files.length > 1) {
      fragment.append(buildOutputBundleCard(group, { tag: 'li', variant: 'library' }));
    } else {
      fragment.append(buildItem(group));
    }
  });
  dom.libraryList.replaceChildren(fragment);
}

export { renderLibrary };
