/* Library view: completed outputs from the audio/video queue and the image queue. */

import { FORMATS } from '../config.js';
import { state } from '../state.js';
import { av } from '../av/state.js';
import { pdf } from '../pdf/state.js';
import { utils } from '../utils/state.js';
import { dom, icon, formatBytes, plural } from '../dom.js';

const VIDEO_OUT_EXT = new Set(['mp4', 'mkv', 'webm', 'mov', 'gif']);

function collectOutputs() {
  const items = [];

  av.jobs.forEach((job) => {
    if (job.hidden || !Array.isArray(job.outputs) || !job.outputs.length) return;
    const source = job.kind === 'merge'
      ? `${job.inputs.length} files merged`
      : (job.kind === 'cue-track' ? (job.sourceName || '') : (job.sourceName || job.fileName || ''));
    job.outputs.forEach((output) => {
      items.push({
        key: `av-${job.id}-${output.url}`,
        kind: VIDEO_OUT_EXT.has(String(output.ext || '').toLowerCase()) ? 'video' : 'audio',
        name: output.name,
        size: output.size || 0,
        url: output.url,
        format: job.outputFormatLabel || output.formatLabel || String(output.ext || '').toUpperCase(),
        source,
        at: Number.isFinite(job.createdAt) ? job.createdAt : 0
      });
    });
  });

  state.order.forEach((id) => {
    const job = state.jobs.get(id);
    if (!job || job.status !== 'done' || !job.output) return;
    items.push({
      key: `img-${job.id}`,
      kind: 'image',
      name: job.output.name,
      size: job.output.blob ? job.output.blob.size : 0,
      url: job.output.url,
      format: FORMATS[job.output.format] ? FORMATS[job.output.format].label : 'Image',
      source: job.file ? job.file.name : '',
      at: Number.isFinite(job.createdAt) ? job.createdAt : 0
    });
  });

  pdf.jobs.forEach((job) => {
    if (!Array.isArray(job.outputs)) return;
    job.outputs.forEach((output) => {
      const format = String(output.format || 'pdf').toLowerCase();
      items.push({
        key: `pdf-${job.id}-${output.url}`,
        kind: format === 'pdf' ? 'file-text' : 'image',
        name: output.name,
        size: output.size || (output.blob ? output.blob.size : 0),
        url: output.url,
        format: format === 'pdf' ? 'PDF' : format.toUpperCase(),
        source: job.sourceName || 'PDF Toolkit',
        at: Number.isFinite(job.createdAt) ? job.createdAt : 0
      });
    });
  });

  utils.outputs.forEach((output) => {
    items.push({
      key: `util-${output.id}-${output.url}`,
      kind: output.kind || 'file-text',
      name: output.name,
      size: output.size || (output.blob ? output.blob.size : 0),
      url: output.url,
      format: output.format || 'FILE',
      source: output.source || 'Files & Utilities',
      at: Number.isFinite(output.at) ? output.at : 0
    });
  });

  items.sort((a, b) => b.at - a.at);
  return items;
}

function buildItem(item) {
  const li = document.createElement('li');
  li.className = 'library-item';

  const badge = document.createElement('span');
  badge.className = 'library-item-icon';
  badge.setAttribute('aria-hidden', 'true');
  badge.append(icon(item.kind, 18));

  const copy = document.createElement('div');
  copy.className = 'library-item-copy';
  const name = document.createElement('strong');
  name.className = 'library-item-name';
  name.textContent = item.name;
  name.title = item.name;
  const meta = document.createElement('span');
  meta.className = 'library-item-meta';
  meta.textContent = [item.format, formatBytes(item.size), item.source ? `from ${item.source}` : ''].filter(Boolean).join(' · ');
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
  const items = collectOutputs();
  dom.libraryEmpty.hidden = items.length > 0;
  dom.libraryListWrap.hidden = items.length === 0;
  dom.libraryCount.textContent = plural(items.length, 'file', 'files');

  const fragment = document.createDocumentFragment();
  items.forEach((item) => fragment.append(buildItem(item)));
  dom.libraryList.replaceChildren(fragment);
}

export { renderLibrary };
