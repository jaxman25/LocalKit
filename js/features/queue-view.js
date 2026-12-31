/* Queue card rendering, counts, search filtering, and convert-button state. */

import { FORMATS } from '../config.js';
import { state } from '../state.js';
import { av } from '../av/state.js';
import { pdf } from '../pdf/state.js';
import { dom, icon, formatBytes, sourceLabel, plural, statusLabel, statusPill, setDimsContent, makeThumb } from '../dom.js';
import { activeToolContext, MIXED_COPY } from './queue-context.js';
import { pdfOutputGroup, buildOutputBundleCard } from './output-bundles.js';

function avVisibleCount() {
  return av.jobs.filter((job) => !job.hidden).length + av.pendingCues.length;
}

/* Top bar trigger, drawer badge, and the drawer note for audio/video items. */
function refreshQueueCounts() {
  if (!dom.triggerCount) return;
  const imageCount = state.order.length;
  const avCount = avVisibleCount();
  const pdfCount = pdf.jobs.length;
  const total = imageCount + avCount + pdfCount;

  dom.drawerCount.textContent = String(total);
  dom.triggerCount.textContent = String(total);

  if (dom.drawerAvNote) {
    if (avCount > 0) {
      dom.drawerAvNote.hidden = false;
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'text-btn';
      link.dataset.viewLink = 'home';
      link.textContent = 'Open Home';
      dom.drawerAvNote.replaceChildren(
        document.createTextNode(`${plural(avCount, 'audio/video item', 'audio/video items')} in the Home queue. `),
        link
      );
    } else {
      dom.drawerAvNote.hidden = true;
      dom.drawerAvNote.replaceChildren();
    }
  }

  const busyImage = Boolean(state.converting && state.run);
  const busyAv = Boolean(av.processing);
  const busyPdfJob = pdf.processing && pdf.run ? pdf.jobs.find((job) => job.id === pdf.run.jobId) : null;
  const busyPdf = Boolean(busyPdfJob);
  dom.queueTrigger.classList.toggle('is-busy', busyImage || busyAv || busyPdf);

  let label = `Open queue, ${plural(total, 'item', 'items')}`;
  if (busyImage) label = `Open queue, converting ${Math.min(state.run.finished + 1, state.run.total)} of ${state.run.total}`;
  else if (busyAv) label = `Open queue, converting audio/video ${Math.min(av.runFinished + 1, Math.max(av.runTotal, 1))} of ${Math.max(av.runTotal, 1)}`;
  else if (busyPdf) label = `Open queue, processing PDF ${Math.round((busyPdfJob.progress || 0) * 100)}%`;
  dom.queueTrigger.setAttribute('aria-label', label);

  let progress = 0;
  if (busyImage) progress = (state.run.finished / state.run.total) * 100;
  else if (busyAv && av.runTotal) progress = (av.runFinished / av.runTotal) * 100;
  else if (busyPdf) progress = (busyPdfJob.progress || 0) * 100;
  dom.triggerProgressFill.style.width = `${progress}%`;

  updateDrawerFooter();
}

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

/* PDF jobs use the same drawer and Home card shape as image jobs. */
function buildPdfQueueCard(job) {
  const outputs = Array.isArray(job.outputs) ? job.outputs : [];
  if (job.status === 'done' && outputs.length > 1) {
    const group = pdfOutputGroup(job);
    return buildOutputBundleCard(group, {
      tag: 'article',
      variant: 'queue',
      className: 'q-card--pdf',
      attrs: {
        'data-pdf-card': String(job.id),
        'aria-label': `${group.source} — ${group.summary}`
      }
    });
  }

  const card = document.createElement('article');
  card.className = 'q-card q-card--pdf';
  card.dataset.pdfCard = String(job.id);

  const top = document.createElement('div');
  top.className = 'q-card-top';
  const thumb = document.createElement('span');
  thumb.className = 'q-thumb-wrap';
  const fallback = document.createElement('span');
  fallback.className = 'q-thumb-fallback';
  fallback.append(icon('file-text', 21));
  thumb.append(fallback);

  const main = document.createElement('div');
  main.className = 'q-main';
  const nameRow = document.createElement('div');
  nameRow.className = 'q-name-row';
  const name = document.createElement('p');
  name.className = 'q-name';
  name.textContent = job.sourceName || 'PDF job';
  name.title = name.textContent;
  nameRow.append(name);

  const subRow = document.createElement('div');
  subRow.className = 'q-sub-row';
  subRow.append(statusPill(job));
  const meta = document.createElement('span');
  meta.className = 'q-meta';
  const formats = [...new Set(outputs.map((output) => String(output.format || 'pdf').toUpperCase()))];
  const target = formats.length ? formats.join(' + ') : 'PDF';
  meta.textContent = `${job.taskLabel} · ${formatBytes(job.inputSize || 0)} → ${target}`;
  subRow.append(meta);
  main.append(nameRow, subRow);

  if (job.status === 'converting') {
    const percent = Math.round(Math.max(0, Math.min(1, job.progress || 0)) * 100);
    const row = document.createElement('div');
    row.className = 'pdf-progress-row';
    const track = document.createElement('span');
    track.className = 'av-progress-track';
    const fill = document.createElement('span');
    fill.className = 'av-progress-fill';
    fill.style.width = `${percent}%`;
    track.append(fill);
    const label = document.createElement('span');
    label.className = 'av-progress-label';
    label.textContent = `${percent}%`;
    row.append(track, label);
    main.append(row);
  }

  top.append(thumb, main);
  card.append(top);

  if (job.status === 'done' && outputs.length) {
    const foot = document.createElement('div');
    foot.className = 'q-card-foot';
    const result = document.createElement('p');
    result.className = 'q-result';
    const totalSize = outputs.reduce((sum, output) => sum + (output.size || 0), 0);
    result.textContent = `${plural(outputs.length, 'file', 'files')} · ${formatBytes(totalSize)}`;
    const links = document.createElement('div');
    links.className = 'pdf-output-links';
    outputs.forEach((output) => {
      const link = document.createElement('a');
      link.className = 'btn btn--small btn--primary q-download';
      link.href = output.url;
      link.download = output.name;
      link.title = `Download ${output.name}`;
      link.append(icon('download', 14), document.createTextNode('Download'));
      links.append(link);
    });
    foot.append(result, links);
    card.append(foot);
  } else if (job.status === 'error') {
    const foot = document.createElement('div');
    foot.className = 'q-card-foot';
    const result = document.createElement('p');
    result.className = 'q-result q-result--error';
    result.append(icon('alert', 14), document.createTextNode(job.error || 'The PDF job failed.'));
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

/* Home shows image jobs from the same queue as the drawer and the top-bar counter. */
function renderHomeImageQueue(jobs) {
  const mount = dom.homeImageMount;
  if (!mount) return;

  if (!jobs.length && !state.restoring) {
    mount.hidden = true;
    mount.replaceChildren();
    return;
  }

  const card = document.createElement('section');
  card.className = 'card av-queue-card home-images-card';
  card.setAttribute('aria-labelledby', 'homeImagesTitle');

  const head = document.createElement('div');
  head.className = 'card-head';
  const copy = document.createElement('div');
  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = 'Queue';
  const title = document.createElement('h2');
  title.id = 'homeImagesTitle';
  title.textContent = 'Images';
  copy.append(eyebrow, title);
  const badge = document.createElement('span');
  badge.className = 'badge';
  head.append(copy, badge);

  const helper = document.createElement('p');
  helper.className = 'av-helper';
  helper.textContent = 'Images convert on the Convert Image screen. They wait here until you close this tab.';

  const list = document.createElement('div');
  list.className = 'av-queue home-image-list';
  list.setAttribute('role', 'list');

  if (!jobs.length) {
    badge.textContent = 'Loading';
    list.append(buildSkeletonCard(), buildSkeletonCard());
  } else {
    const active = jobs.filter((job) => job.status === 'converting').length;
    const queued = jobs.filter((job) => job.status === 'queued').length;
    const done = jobs.filter((job) => job.status === 'done').length;
    const stopped = jobs.filter((job) => job.status === 'error').length;
    const parts = [];
    if (active) parts.push(`${active} active`);
    if (queued) parts.push(`${queued} queued`);
    if (done) parts.push(`${done} done`);
    if (stopped) parts.push(`${stopped} stopped`);
    badge.textContent = parts.join(' · ') || `${jobs.length} items`;
    jobs.forEach((job) => list.append(buildQueueCard(job)));
  }

  const foot = document.createElement('div');
  foot.className = 'av-queue-foot';
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'text-btn';
  open.dataset.viewLink = 'convert';
  open.textContent = 'Open Convert Image';
  foot.append(open);

  card.append(head, helper, list, foot);
  mount.replaceChildren(card);
  mount.hidden = false;
}

/* Home shows PDF jobs from the shared PDF Toolkit queue. */
function renderHomePdfQueue() {
  const mount = dom.homePdfMount;
  if (!mount) return;
  const jobs = pdf.jobs;
  if (!jobs.length && !state.restoring) {
    mount.hidden = true;
    mount.replaceChildren();
    return;
  }

  const card = document.createElement('section');
  card.className = 'card av-queue-card home-pdf-card';
  card.setAttribute('aria-labelledby', 'homePdfTitle');

  const head = document.createElement('div');
  head.className = 'card-head';
  const copy = document.createElement('div');
  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = 'Queue';
  const title = document.createElement('h2');
  title.id = 'homePdfTitle';
  title.textContent = 'PDF Toolkit';
  copy.append(eyebrow, title);
  const badge = document.createElement('span');
  badge.className = 'badge';
  head.append(copy, badge);

  const helper = document.createElement('p');
  helper.className = 'av-helper';
  helper.textContent = 'PDF jobs run in the PDF Toolkit. Outputs wait here until you close this tab.';

  const list = document.createElement('div');
  list.className = 'av-queue home-pdf-list';
  list.setAttribute('role', 'list');

  if (!jobs.length) {
    badge.textContent = 'Loading';
    list.append(buildSkeletonCard(), buildSkeletonCard());
  } else {
    const active = jobs.filter((job) => job.status === 'converting').length;
    const queued = jobs.filter((job) => job.status === 'queued').length;
    const done = jobs.filter((job) => job.status === 'done').length;
    const stopped = jobs.filter((job) => job.status === 'error').length;
    const parts = [];
    if (active) parts.push(`${active} active`);
    if (queued) parts.push(`${queued} queued`);
    if (done) parts.push(`${done} done`);
    if (stopped) parts.push(`${stopped} stopped`);
    badge.textContent = parts.join(' · ') || `${jobs.length} items`;
    jobs.forEach((job) => list.append(buildPdfQueueCard(job)));
  }

  const foot = document.createElement('div');
  foot.className = 'av-queue-foot';
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'text-btn';
  open.dataset.viewLink = 'pdf';
  open.textContent = 'Open PDF Toolkit';
  foot.append(open);

  card.append(head, helper, list, foot);
  mount.replaceChildren(card);
  mount.hidden = false;
}

function updateQueueViews() {
  const jobs = state.order.map((id) => state.jobs.get(id)).filter(Boolean);
  const count = jobs.length;
  const doneCount = jobs.filter((job) => job.status === 'done').length;
  const errorCount = jobs.filter((job) => job.status === 'error').length;
  const pendingCount = jobs.filter((job) => job.status === 'queued' || job.status === 'error').length;

  const fragment = document.createDocumentFragment();
  if (state.restoring) {
    fragment.append(buildSkeletonCard(), buildSkeletonCard());
  } else {
    jobs.forEach((job) => fragment.append(buildQueueCard(job)));
  }
  pdf.jobs.forEach((job) => fragment.append(buildPdfQueueCard(job)));
  dom.queueList.replaceChildren(fragment);
  applySearchFilter();
  renderHomeImageQueue(jobs);
  renderHomePdfQueue();

  dom.clearQueueBtn.hidden = count === 0 && pdf.jobs.length === 0;
  dom.clearQueueBtn.disabled = state.converting || pdf.processing;

  refreshQueueCounts();
  updateConvertButtons({ count, doneCount, errorCount, pendingCount });
}

function applySearchFilter() {
  const query = state.searchQuery.trim().toLowerCase();
  const cards = Array.from(dom.queueList.querySelectorAll('.q-card[data-card-id]'));
  const pdfCards = Array.from(dom.queueList.querySelectorAll('.q-card--pdf'));
  const imageTotal = state.order.length;
  const listTotal = imageTotal + pdf.jobs.length;
  const hasAny = imageTotal + avVisibleCount() + pdf.jobs.length > 0;
  let visible = 0;

  cards.forEach((card) => {
    const job = state.jobs.get(Number(card.dataset.cardId));
    const show = !query || Boolean(job && jobMatchesQuery(job, query));
    card.hidden = !show;
    if (show) visible += 1;
  });
  pdfCards.forEach((card) => {
    const job = pdf.jobs.find((item) => item.id === Number(card.dataset.pdfCard));
    const haystack = job ? `${job.sourceName} ${job.taskLabel} ${job.error || ''} ${(job.outputs || []).map((output) => output.name).join(' ')}`.toLowerCase() : '';
    const show = !query || haystack.includes(query);
    card.hidden = !show;
    if (show) visible += 1;
  });

  const restoring = state.restoring;
  /* The empty state only shows when the image, AV, and PDF queues have no items. */
  const listEmpty = !restoring && !hasAny;
  const searchEmpty = !restoring && Boolean(query) && visible === 0 && hasAny;
  dom.queueList.hidden = restoring ? false : (listEmpty || visible === 0);
  dom.drawerEmpty.hidden = !listEmpty;
  dom.drawerSearchEmpty.hidden = !searchEmpty;
  dom.drawerSearchNote.hidden = !(query && listTotal > 0 && !restoring);
  dom.drawerSearchNote.textContent = query && listTotal > 0
    ? `Showing ${visible} of ${plural(listTotal, 'file', 'files')} for “${state.searchQuery.trim()}”.`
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

  if (state.converting && state.run) {
    converting = true;
    const current = Math.min(state.run.finished + 1, state.run.total);
    progress = (state.run.finished / state.run.total) * 100;
    label = `Converting ${current} of ${state.run.total}`;
    convertNote = `Working on file ${current} of ${state.run.total}. Keep this tab open.`;
  } else if (count === 0) {
    disabled = true;
    label = 'Convert images';
  } else if (pendingCount === 0) {
    disabled = true;
    done = true;
    iconName = 'check';
    label = `All ${count} converted`;
    convertNote = 'Done. Download each file before you close this tab.';
  } else if (errorCount > 0 && pendingCount === errorCount) {
    label = `Retry ${plural(errorCount, 'failed file', 'failed files')}`;
    convertNote = doneCount === 0
      ? 'Could not convert the files in the queue. Try another format or remove them.'
      : `${doneCount} converted, ${errorCount} failed. Download finished files or retry the rest.`;
  } else {
    label = `Convert ${plural(pendingCount, 'image', 'images')}`;
    if (doneCount > 0) {
      convertNote = `${doneCount} converted, ${pendingCount} waiting${errorCount ? `, ${errorCount} failed` : ''}.`;
    } else {
      convertNote = `${plural(count, 'image', 'images')} in queue. Press Convert when you are ready.`;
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
}

/* Context-aware queue sheet: empty copy, footer note, and the primary action pill. */
let drawerAction = { kind: 'none', toolId: null };

function syncHomeEmptyCopy(ctx) {
  if (!dom.homeEmpty) return;
  const sub = dom.homeEmpty.querySelector('.home-empty-sub');
  const pill = dom.openToolsPill;
  const pillLabel = pill ? pill.querySelector('span:last-child') : null;
  if (ctx.type === 'pdf' && ctx.toolId === 'pdf-toolkit') {
    if (sub) sub.textContent = ctx.empty;
    if (pill) {
      pill.dataset.viewLink = 'pdf';
      if (pillLabel) pillLabel.textContent = 'Open PDF Toolkit';
    }
  } else if (ctx.type === 'utility') {
    if (sub) sub.textContent = ctx.empty;
    if (pill) {
      pill.dataset.viewLink = 'utils';
      if (pillLabel) pillLabel.textContent = `Open ${ctx.title}`;
    }
  } else {
    if (sub) sub.textContent = 'Tap Open tools to convert audio or video.';
    if (pill) {
      pill.dataset.viewLink = 'tools';
      if (pillLabel) pillLabel.textContent = 'Open tools';
    }
  }
}

function updateDrawerFooter() {
  if (!dom.drawerActionBtn) return;
  const ctx = activeToolContext(state.activeToolId);
  const imageCount = state.order.length;
  const avCount = avVisibleCount();
  const pdfCount = pdf.jobs.length;
  const total = imageCount + avCount + pdfCount;
  const types = [imageCount > 0, avCount > 0, pdfCount > 0].filter(Boolean).length;
  const mixed = types > 1;

  syncHomeEmptyCopy(ctx);
  dom.drawerEmptyCopy.textContent = mixed ? MIXED_COPY.neutral : ctx.empty;
  dom.drawerEmptyHint.textContent = mixed ? '' : ctx.hint;
  dom.drawerEmptyHint.hidden = mixed;
  dom.drawerAddBtn.textContent = mixed ? MIXED_COPY.cta : ctx.cta;

  const button = dom.drawerActionBtn;
  const setAction = (label, { disabled = false, done = false, icon = 'arrow-right', kind = 'route', toolId = state.activeToolId } = {}) => {
    dom.drawerActionLabel.textContent = label;
    dom.drawerActionIcon.setAttribute('href', `#icon-${icon}`);
    button.disabled = disabled;
    button.classList.toggle('is-done', done);
    button.setAttribute('aria-disabled', String(disabled));
    drawerAction = { kind: disabled ? 'none' : kind, toolId };
  };

  if (total === 0) {
    dom.drawerNote.textContent = 'Add files to start.';
    setAction(ctx.cta, { disabled: true });
    return;
  }

  if (mixed) {
    dom.drawerNote.textContent = MIXED_COPY.neutral;
    setAction(MIXED_COPY.cta, { kind: 'route' });
    return;
  }

  if (pdfCount > 0 && ctx.type === 'pdf') {
    const active = pdf.jobs.find((job) => job.status === 'converting');
    if (active) {
      dom.drawerNote.textContent = `Working on ${active.taskLabel.toLowerCase()} for ${active.sourceName}.`;
      setAction(`Processing PDF ${Math.round((active.progress || 0) * 100)}%`, { disabled: true, kind: 'route' });
    } else {
      dom.drawerNote.textContent = `${plural(pdfCount, 'PDF job', 'PDF jobs')} in the queue.`;
      setAction('Open PDF Toolkit', { kind: 'route', toolId: 'pdf-toolkit' });
    }
    return;
  }

  if (imageCount > 0 && ctx.type === 'image') {
    const jobs = state.order.map((id) => state.jobs.get(id)).filter(Boolean);
    const doneCount = jobs.filter((job) => job.status === 'done').length;
    const errorCount = jobs.filter((job) => job.status === 'error').length;
    const pendingCount = jobs.filter((job) => job.status === 'queued' || job.status === 'error').length;

    if (state.converting && state.run) {
      const current = Math.min(state.run.finished + 1, state.run.total);
      dom.drawerNote.textContent = `Working on file ${current} of ${state.run.total}.`;
      setAction(`Converting ${current} of ${state.run.total}`, { disabled: true, kind: 'convert' });
    } else if (pendingCount === 0) {
      dom.drawerNote.textContent = 'Done. Download each file before closing.';
      setAction(`All ${imageCount} converted`, { disabled: true, done: true, icon: 'check' });
    } else if (errorCount > 0 && pendingCount === errorCount) {
      dom.drawerNote.textContent = doneCount === 0
        ? 'Conversion failed. Try another format or remove the files.'
        : `${doneCount} converted, ${errorCount} failed. Download or retry.`;
      setAction(`Retry ${plural(errorCount, 'failed file', 'failed files')}`, { kind: 'convert' });
    } else {
      dom.drawerNote.textContent = doneCount > 0
        ? `${doneCount} done, ${pendingCount} waiting${errorCount ? `, ${errorCount} failed` : ''}.`
        : `${plural(imageCount, 'image', 'images')} ready to convert.`;
      setAction(`Convert ${plural(pendingCount, 'image', 'images')}`, { kind: 'convert' });
    }
    return;
  }

  dom.drawerNote.textContent = avCount > 0
    ? `${plural(avCount, 'audio/video item', 'audio/video items')} in the queue.`
    : imageCount > 0
      ? `${plural(imageCount, 'image', 'images')} in the queue.`
      : `${plural(pdfCount, 'PDF job', 'PDF jobs')} in the queue.`;
  const label = ctx.type === 'av' && avCount > 0
    ? 'Open Audio / Video'
    : (ctx.type === 'pdf' && pdfCount > 0 ? 'Open PDF Toolkit' : ctx.cta);
  setAction(label, { kind: 'route' });
}

function getDrawerAction() {
  return drawerAction;
}

export { updateQueueViews, applySearchFilter, refreshQueueCounts, getDrawerAction };
