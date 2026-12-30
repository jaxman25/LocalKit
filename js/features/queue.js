/* Queue actions, conversion runs, and queue restore. */

import { MAX_BYTES, MAX_FILES, FORMATS } from '../config.js';
import { state } from '../state.js';
import { plural, isSupportedImage, yieldToBrowser } from '../dom.js';
import { persistJob, deletePersistedJob, replaceAllPersisted, clearPersistedJobs, readAllRecords, restoreJobFromRecord } from '../storage.js';
import { convertImage, describeError } from '../image/convert.js';
import { startInspection } from './inspector.js';
import { openDrawer, collapseSearch } from '../ui/drawer.js';
import { closeContextMenu } from '../ui/context-menu.js';
import { showToast } from '../ui/toast.js';
import { updateQueueViews } from './queue-view.js';
import { syncControls } from './converter.js';
import { renderAll } from '../main.js';

async function restoreQueueFromDatabase() {
  let records = [];
  try {
    records = await readAllRecords();
  } catch (error) {
    records = [];
  }

  records.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || (a.id || 0) - (b.id || 0));

  const restored = [];
  records.forEach((record) => {
    const job = restoreJobFromRecord(record);
    if (!job || state.jobs.has(job.id)) return;
    state.jobs.set(job.id, job);
    state.order.push(job.id);
    state.nextId = Math.max(state.nextId, job.id + 1);
    restored.push(job);
  });

  if (state.selectedJobId && !state.jobs.has(state.selectedJobId)) state.selectedJobId = null;
  if (!state.selectedJobId && state.order.length) state.selectedJobId = state.order[0];

  restored.forEach((job) => startInspection(job));

  /* Keep jobs added before the database finished opening on disk too. */
  if (state.order.length) replaceAllPersisted();
}

function releaseJob(job) {
  if (!job) return;
  URL.revokeObjectURL(job.thumbUrl);
  if (job.output) URL.revokeObjectURL(job.output.url);
}

function addFiles(fileList) {
  if (state.converting) return;
  const files = Array.from(fileList || []);
  if (!files.length) return;

  let added = 0;
  let unsupported = 0;
  let oversized = 0;
  let overLimit = 0;
  const newJobs = [];

  for (const file of files) {
    if (state.order.length + added >= MAX_FILES) {
      overLimit += 1;
      continue;
    }
    if (!isSupportedImage(file)) {
      unsupported += 1;
      continue;
    }
    if (file.size > MAX_BYTES) {
      oversized += 1;
      continue;
    }

    const id = state.nextId;
    state.nextId += 1;
    const job = {
      id,
      file,
      createdAt: Date.now() + added,
      thumbUrl: URL.createObjectURL(file),
      status: 'queued',
      error: null,
      output: null,
      metaStatus: 'idle',
      meta: null,
      metaError: null,
      thumbLoaded: false,
      thumbFailed: false,
      inspectToken: null
    };
    state.jobs.set(id, job);
    state.order.push(id);
    newJobs.push(job);
    added += 1;
  }

  const skipped = [];
  if (unsupported) skipped.push(`${plural(unsupported, 'file', 'files')} skipped (unsupported type).`);
  if (oversized) skipped.push(`${plural(oversized, 'file', 'files')} skipped (over 40 MB).`);
  if (overLimit) skipped.push(`${plural(overLimit, 'file', 'files')} skipped (queue full at ${MAX_FILES}).`);

  if (added === 0) {
    showToast(skipped.length ? skipped.join(' ') : 'No images were added.');
    return;
  }

  if (!state.selectedJobId) state.selectedJobId = newJobs[0].id;
  renderAll();
  newJobs.forEach((job) => {
    startInspection(job);
    persistJob(job);
  });

  if (state.settings.autoOpenQueue) openDrawer({ focus: true });

  let message = `${plural(added, 'image', 'images')} added to the queue.`;
  if (skipped.length) message += ` ${skipped.join(' ')}`;
  showToast(message);
}

function removeJob(id) {
  if (state.converting) return;
  const job = state.jobs.get(id);
  if (!job) return;
  if (state.contextJobId === id) closeContextMenu(false);
  releaseJob(job);
  state.jobs.delete(id);
  state.order = state.order.filter((item) => item !== id);
  deletePersistedJob(id);
  if (state.selectedJobId === id) state.selectedJobId = state.order[0] || null;
  renderAll();
}

function clearQueue() {
  if (state.converting || state.order.length === 0) return;
  closeContextMenu(false);
  collapseSearch({ clear: true });
  state.order.forEach((id) => releaseJob(state.jobs.get(id)));
  state.jobs.clear();
  state.order = [];
  state.selectedJobId = null;
  clearPersistedJobs();
  renderAll();
  showToast('Queue cleared. Your original files are untouched.');
}

async function convertAll() {
  if (state.converting) return;

  const targets = state.order
    .map((id) => state.jobs.get(id))
    .filter((job) => job && (job.status === 'queued' || job.status === 'error'));
  if (!targets.length) return;

  closeContextMenu(false);
  targets.forEach((job) => {
    if (job.status === 'error') {
      job.status = 'queued';
      job.error = null;
    }
  });

  state.converting = true;
  state.run = { total: targets.length, finished: 0 };
  renderAll();
  await yieldToBrowser();

  for (const job of targets) {
    job.status = 'converting';
    job.error = null;
    updateQueueViews();
    syncControls();
    await yieldToBrowser();

    try {
      const output = await convertImage(job.file, state.format, state.quality / 100);
      output.url = URL.createObjectURL(output.blob);
      job.output = output;
      job.status = 'done';
    } catch (error) {
      job.status = 'error';
      job.error = describeError(error, state.format);
    }

    state.run.finished += 1;
    persistJob(job);

    if (state.run.finished < state.run.total) {
      updateQueueViews();
      syncControls();
      await yieldToBrowser();
    }
  }

  state.converting = false;
  state.run = null;
  renderAll();

  const jobs = state.order.map((id) => state.jobs.get(id)).filter(Boolean);
  const doneCount = jobs.filter((job) => job.status === 'done').length;
  const errorCount = jobs.filter((job) => job.status === 'error').length;

  if (errorCount === 0) showToast(`${plural(doneCount, 'image', 'images')} converted.`);
  else if (doneCount > 0) showToast(`${doneCount} converted, ${errorCount} failed.`);
  else showToast('No files were converted. Check the error notes in the queue.');
}

export { releaseJob, addFiles, removeJob, clearQueue, convertAll, restoreQueueFromDatabase };
