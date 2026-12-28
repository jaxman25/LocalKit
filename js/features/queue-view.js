/* Queue card rendering, counts, search filtering, and convert-button state. */

import { FORMATS } from '../config.js';
import { state } from '../state.js';
import { dom, icon, formatBytes, sourceLabel, plural, statusLabel, statusPill, setDimsContent, makeThumb } from '../dom.js';

function sizeChangeNote(sourceSize, outputSize) {
  if (!sourceSize) return 'same size';
  const diff = Math.round((1 - outputSize / sourceSize) * 100);
  if (diff >= 1) return `${diff}% smaller`;
  if (diff <= -1) return `${Math.abs(diff)}% larger`;
  return 'same size';
}

function buildQueueCard(job) {
  const card = document.createElement('article');
  card.className = 'q-card';
  card.dataset.cardId = String(job.id);

  const top = document.createElement('div');
  top.className = 'q-card-top';
  top.append(makeThumb(job, 'q-thumb-wrap', 'q-thumb', 'q-thumb-fallback', 21, 'q-thumb-skeleton'));

  const main = document.createElement('div');
  main.className = 'q-main';

  const nameRow = document.createElement('div');
  nameRow.className = 'q-name-row';
  const name = document.createElement('p');
  name.className = 'q-name';
  name.textContent = job.file.name;
  name.title = job.file.name;
  const menu = document.createElement('button');
  menu.type = 'button';
  menu.className = 'icon-btn q-menu-btn';
  menu.dataset.menu = String(job.id);
  menu.setAttribute('aria-haspopup', 'menu');
  menu.setAttribute('aria-expanded', 'false');
  menu.setAttribute('aria-label', `Actions for ${job.file.name}`);
  menu.title = 'File actions';
  menu.append(icon('more', 17));
  nameRow.append(name, menu);

  const subRow = document.createElement('div');
  subRow.className = 'q-sub-row';
  subRow.append(statusPill(job));

  const meta = document.createElement('span');
  meta.className = 'q-meta';
  const dims = document.createElement('span');
  dims.className = 'q-dims';
  dims.dataset.dims = String(job.id);
  setDimsContent(dims, job);
  const targetLabel = job.status === 'done' && job.output ? FORMATS[job.output.format].label : FORMATS[state.format].label;
  meta.append(
    document.createTextNode(`${sourceLabel(job.file)} · `),
    dims,
    document.createTextNode(` · ${formatBytes(job.file.size)} → ${targetLabel}`)
  );
  subRow.append(meta);
  main.append(nameRow, subRow);
  top.append(main);
  card.append(top);

  if (job.status === 'done' && job.output) {
    const foot = document.createElement('div');
    foot.className = 'q-card-foot';
    const result = document.createElement('p');
    result.className = 'q-result';
    result.textContent = `${FORMATS[job.output.format].label} · ${formatBytes(job.output.blob.size)} · ${sizeChangeNote(job.file.size, job.output.blob.size)}`;
    const download = document.createElement('a');
    download.className = 'btn btn--small btn--primary q-download';
    download.href = job.output.url;
    download.download = job.output.name;
    download.title = `Download ${job.output.name}`;
    download.append(icon('download', 14), document.createTextNode('Download'));
    foot.append(result, download);
    card.append(foot);
  } else if (job.status === 'error') {
    const foot = document.createElement('div');
    foot.className = 'q-card-foot';
    const result = document.createElement('p');
    result.className = 'q-result q-result--error';
    result.append(icon('alert', 14), document.createTextNode(job.error || 'Could not convert this file.'));
    foot.append(result);
    card.append(foot);
  }

  return card;
}

function buildSkeletonCard() {
  const card = document.createElement('article');
  card.className = 'q-card q-card--skeleton';
  card.setAttribute('aria-hidden', 'true');

  const top = document.createElement('div');
  top.className = 'q-card-top';
  const thumb = document.createElement('span');
  thumb.className = 'q-thumb-wrap';
  const thumbSkeleton = document.createElement('span');
  thumbSkeleton.className = 'skeleton q-thumb-skeleton';
  thumb.append(thumbSkeleton);

  const main = document.createElement('div');
  main.className = 'q-main';
  const line = document.createElement('span');
  line.className = 'skeleton q-line';
  line.style.width = '72%';
  const shortLine = document.createElement('span');
  shortLine.className = 'skeleton q-line q-line--short';
  main.append(line, shortLine);
  top.append(thumb, main);
  card.append(top);
  return card;
}

function jobMatchesQuery(job, query) {
  const parts = [
    job.file.name,
    sourceLabel(job.file),
    statusLabel(job),
    FORMATS[state.format].label,
    job.error || ''
  ];
  if (job.output) parts.push(FORMATS[job.output.format].label, job.output.name);
  if (job.meta) {
    parts.push(job.meta.codec, job.meta.hdrValue);
    if (job.meta.width && job.meta.height) parts.push(`${job.meta.width}x${job.meta.height}`);
    (job.meta.tags || []).forEach((tag) => parts.push(tag.name, tag.value));
  }
  return parts.join(' ').toLowerCase().includes(query);
}

function updateQueueViews() {
  const jobs = state.order.map((id) => state.jobs.get(id)).filter(Boolean);
  const count = jobs.length;
  const doneCount = jobs.filter((job) => job.status === 'done').length;
  const errorCount = jobs.filter((job) => job.status === 'error').length;
  const pendingCount = jobs.filter((job) => job.status === 'queued' || job.status === 'error').length;

  dom.drawerCount.textContent = String(count);
  dom.triggerCount.textContent = String(count);

  const fragment = document.createDocumentFragment();
  if (state.restoring) {
    fragment.append(buildSkeletonCard(), buildSkeletonCard());
  } else {
    jobs.forEach((job) => fragment.append(buildQueueCard(job)));
  }
  dom.queueList.replaceChildren(fragment);
  applySearchFilter();

  dom.clearQueueBtn.hidden = count === 0;
  dom.clearQueueBtn.disabled = state.converting;

  dom.queueTrigger.classList.toggle('is-busy', Boolean(state.converting && state.run));
  dom.queueTrigger.setAttribute(
    'aria-label',
    state.converting && state.run
      ? `Open queue, converting ${Math.min(state.run.finished + 1, state.run.total)} of ${state.run.total}`
      : `Open queue, ${plural(count, 'file', 'files')}`
  );
  dom.triggerProgressFill.style.width = state.converting && state.run
    ? `${(state.run.finished / state.run.total) * 100}%`
    : '0%';

  updateConvertButtons({ count, doneCount, errorCount, pendingCount });
}

function applySearchFilter() {
  const query = state.searchQuery.trim().toLowerCase();
  const cards = Array.from(dom.queueList.querySelectorAll('.q-card[data-card-id]'));
  const total = state.order.length;
  let visible = 0;

  cards.forEach((card) => {
    const job = state.jobs.get(Number(card.dataset.cardId));
    const show = !query || Boolean(job && jobMatchesQuery(job, query));
    card.hidden = !show;
    if (show) visible += 1;
  });

  const restoring = state.restoring;
  const listEmpty = !restoring && total === 0;
  const searchEmpty = !restoring && total > 0 && Boolean(query) && visible === 0;
  dom.queueList.hidden = restoring ? false : (listEmpty || searchEmpty);
  dom.drawerEmpty.hidden = !listEmpty;
  dom.drawerSearchEmpty.hidden = !searchEmpty;
  dom.drawerSearchNote.hidden = !(query && total > 0 && !restoring);
  dom.drawerSearchNote.textContent = query && total > 0
    ? `Showing ${visible} of ${plural(total, 'file', 'files')} for “${state.searchQuery.trim()}”.`
    : '';
}

function updateConvertButtons({ count, doneCount, errorCount, pendingCount }) {
  let label = 'Convert images';
  let disabled = false;
  let converting = false;
  let done = false;
  let iconName = 'arrow-right';
  let progress = 0;
  let convertNote = 'Add images to get started.';
  let drawerNote = 'Add images to start.';

  if (state.converting && state.run) {
    converting = true;
    const current = Math.min(state.run.finished + 1, state.run.total);
    progress = (state.run.finished / state.run.total) * 100;
    label = `Converting ${current} of ${state.run.total}`;
    convertNote = `Working on file ${current} of ${state.run.total}. Keep this tab open.`;
    drawerNote = `Working on file ${current} of ${state.run.total}.`;
  } else if (count === 0) {
    disabled = true;
    label = 'Convert images';
  } else if (pendingCount === 0) {
    disabled = true;
    done = true;
    iconName = 'check';
    label = `All ${count} converted`;
    convertNote = 'Done. Download each file before you close this tab.';
    drawerNote = 'Done. Download each file before closing.';
  } else if (errorCount > 0 && pendingCount === errorCount) {
    label = `Retry ${plural(errorCount, 'failed file', 'failed files')}`;
    convertNote = doneCount === 0
      ? 'Could not convert the files in the queue. Try another format or remove them.'
      : `${doneCount} converted, ${errorCount} failed. Download finished files or retry the rest.`;
    drawerNote = doneCount === 0
      ? 'Conversion failed. Try another format or remove the files.'
      : `${doneCount} converted, ${errorCount} failed. Download or retry.`;
  } else {
    label = `Convert ${plural(pendingCount, 'image', 'images')}`;
    if (doneCount > 0) {
      convertNote = `${doneCount} converted, ${pendingCount} waiting${errorCount ? `, ${errorCount} failed` : ''}.`;
      drawerNote = `${doneCount} done, ${pendingCount} waiting${errorCount ? `, ${errorCount} failed` : ''}.`;
    } else {
      convertNote = `${plural(count, 'image', 'images')} in queue. Press Convert when you are ready.`;
      drawerNote = `${plural(count, 'image', 'images')} ready to convert.`;
    }
  }

  dom.convertButtons.forEach((button) => {
    button.disabled = disabled;
    button.classList.toggle('is-converting', converting);
    button.classList.toggle('is-done', done);
    button.setAttribute('aria-busy', String(converting));
    button.setAttribute('aria-disabled', converting ? 'true' : 'false');
    button.style.setProperty('--progress', `${progress}%`);
    const labelEl = button.querySelector('[data-convert-label]');
    if (labelEl) labelEl.textContent = label;
    const iconEl = button.querySelector('[data-convert-icon]');
    if (iconEl) iconEl.setAttribute('href', `#icon-${iconName}`);
  });

  dom.actionNote.textContent = convertNote;
  dom.drawerNote.textContent = drawerNote;
}

export { updateQueueViews, applySearchFilter };
