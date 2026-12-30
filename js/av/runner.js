/* AV queue runner: intake, CUE pairing, probing, job execution, cancel, merge, history. */

import {
  AV_INPUT_EXT,
  AV_SUB_EXT,
  AV_CUE_EXT,
  AV_MAX_BYTES,
  AV_MAX_FILES,
  AV_MAX_TRACKS,
  AV_MAX_JOBS,
  AV_AUDIO_ONLY_EXT,
  defaultAvSettings,
  avExt,
  avBaseName
} from './formats.js';
import { av, loadAvHistory, saveAvHistory, notifyAv } from './state.js';
import { buildJobSpec, estimateJobBytes } from './command.js';
import {
  withFFmpeg,
  probeFile,
  summarizeLogs,
  setProgressHandler,
  terminateFFmpeg,
  getLogs,
  isStopError
} from './engine.js';
import { parseProbeLog, mergeBrowserMeta } from './probe.js';
import { browserProbe, captureVideoThumb } from './thumb.js';
import { parseCue } from './cue.js';

const MIME_BY_EXT = {
  mp4: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', mov: 'video/quicktime', gif: 'image/gif',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg',
  flac: 'audio/flac', wav: 'audio/wav', aiff: 'audio/aiff', wma: 'audio/x-ms-wma', srt: 'application/x-subrip'
};

function baseJob(id) {
  return {
    id,
    kind: 'media',
    file: null,
    sourceName: '',
    sourceExt: '',
    fileName: '',
    fileSize: 0,
    fixedOperation: null,
    cueTrack: null,
    sourceJobId: null,
    inputs: null,
    metaStatus: 'loading',
    meta: null,
    thumbUrl: null,
    thumbLoaded: false,
    thumbFailed: false,
    status: 'queued',
    progress: 0,
    error: null,
    outputs: [],
    outputFormatLabel: null,
    createdAt: Date.now(),
    hidden: false,
    usedByCue: false
  };
}

function findJob(id) {
  return av.jobs.find((job) => job.id === id) || null;
}

function isJobInQueue(job) {
  return Boolean(job && av.jobs.includes(job));
}

function makeOutput(data, name, formatLabel, ext) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const blob = new Blob([bytes], { type: MIME_BY_EXT[ext] || 'application/octet-stream' });
  return { blob, name, url: URL.createObjectURL(blob), formatLabel, ext, size: blob.size };
}

function revokeOutputs(job) {
  if (!job || !Array.isArray(job.outputs)) return;
  job.outputs.forEach((output) => {
    try { URL.revokeObjectURL(output.url); } catch (error) { /* Ignore. */ }
  });
  job.outputs = [];
}

function revokeJob(job) {
  revokeOutputs(job);
  if (job && job.kind !== 'cue-track' && job.thumbUrl) {
    try { URL.revokeObjectURL(job.thumbUrl); } catch (error) { /* Ignore. */ }
    job.thumbUrl = null;
  }
}

function propagateMeta(source) {
  av.jobs.forEach((job) => {
    if (job.sourceJobId === source.id) {
      job.meta = source.meta;
      job.metaStatus = source.metaStatus;
    }
  });
}

function propagateThumb(source) {
  av.jobs.forEach((job) => {
    if (job.sourceJobId === source.id) {
      job.thumbUrl = source.thumbUrl;
      job.thumbLoaded = source.thumbLoaded;
      job.thumbFailed = source.thumbFailed;
    }
  });
}

function addMediaJob(file) {
  const id = av.nextId++;
  const ext = avExt(file.name);
  const job = {
    ...baseJob(id),
    kind: 'media',
    file,
    sourceName: file.name,
    sourceExt: ext,
    fileName: file.name,
    fileSize: file.size
  };
  av.jobs.push(job);
  scheduleProbe(job);
  return job;
}

function scheduleProbe(job) {
  av.probeChain = av.probeChain
    .then(() => probeJob(job))
    .catch(() => {});
}

async function probeJob(job) {
  if (!isJobInQueue(job) || job.metaStatus !== 'loading') return;

  let meta = null;
  try {
    const logs = await probeFile(job.file, `probe_${job.id}.${job.sourceExt || 'bin'}`);
    meta = parseProbeLog(logs);
  } catch (error) {
    meta = null;
  }
  if (!isJobInQueue(job)) return;

  const guessedVideo = !AV_AUDIO_ONLY_EXT.has(job.sourceExt);
  const missing = !meta || (!Number.isFinite(meta.duration) && !meta.hasVideo && !meta.hasAudio);
  if (missing) {
    const browser = await browserProbe(job.file, guessedVideo);
    if (browser) meta = mergeBrowserMeta(meta || {}, browser);
  }
  if (!isJobInQueue(job)) return;

  if (!meta || (!meta.hasVideo && !meta.hasAudio && !Number.isFinite(meta.duration))) {
    job.metaStatus = 'failed';
    job.meta = null;
    job.thumbFailed = true;
    job.thumbLoaded = true;
  } else {
    job.metaStatus = 'ready';
    job.meta = meta;
    if (!meta.hasVideo) job.thumbLoaded = true;
  }
  propagateMeta(job);
  notifyAv();

  if (job.metaStatus === 'ready' && job.meta && job.meta.hasVideo) {
    const thumb = await captureVideoThumb(job.file);
    if (!isJobInQueue(job)) {
      if (thumb) URL.revokeObjectURL(thumb);
      return;
    }
    if (thumb) {
      job.thumbUrl = thumb;
      job.thumbLoaded = true;
    } else {
      job.thumbFailed = true;
      job.thumbLoaded = true;
    }
    propagateThumb(job);
    notifyAv();
  } else {
    propagateThumb(job);
    notifyAv();
  }
}

async function readCue(cue) {
  try {
    const text = await cue.file.text();
    const parsed = parseCue(text);
    if (!parsed.tracks.length) throw new Error('This CUE sheet has no audio tracks with INDEX 01.');
    cue.parsed = parsed;
    cue.status = 'waiting';
    cue.error = null;
  } catch (error) {
    cue.status = 'error';
    cue.error = error.message || 'Could not read this CUE sheet.';
  }
  tryPairCues();
  notifyAv();
}

function tryPairCues() {
  if (!av.pendingCues.length) return;
  for (const cue of [...av.pendingCues]) {
    if (!cue.parsed || cue.status === 'loading' || cue.status === 'error') continue;
    const wanted = String(cue.parsed.file || '').trim();
    const wantLower = wanted.toLowerCase();
    const wantBase = avBaseName(wanted).toLowerCase();
    const source = av.jobs.find((job) =>
      job.kind === 'media' && !job.usedByCue && job.file &&
      (job.sourceName.toLowerCase() === wantLower || avBaseName(job.sourceName).toLowerCase() === wantBase)
    );

    if (!source) {
      cue.status = 'waiting';
      cue.error = wanted ? `Add ${wanted} to split this CUE sheet.` : 'This CUE sheet has no FILE line.';
      continue;
    }

    const srcExt = source.sourceExt || avExt(source.sourceName);
    if (srcExt !== 'flac' && srcExt !== 'wav') {
      cue.status = 'error';
      cue.error = 'CUE splitting works with FLAC or WAV audio files.';
      continue;
    }
    if (av.jobs.length + Math.min(cue.parsed.tracks.length, AV_MAX_TRACKS) > AV_MAX_JOBS) {
      cue.status = 'error';
      cue.error = 'This CUE sheet has too many tracks for the queue.';
      continue;
    }

    source.hidden = true;
    source.usedByCue = true;
    const outputFormat = srcExt === 'wav' ? 'wav' : 'flac';
    cue.parsed.tracks.slice(0, AV_MAX_TRACKS).forEach((track) => {
      const trackJob = {
        ...baseJob(av.nextId++),
        kind: 'cue-track',
        file: source.file,
        sourceName: source.sourceName,
        sourceExt: srcExt,
        fileName: `${track.numberLabel} - ${track.title}`,
        fileSize: source.fileSize,
        fixedOperation: 'cue-split',
        sourceJobId: source.id,
        cueTrack: { ...track, outputFormat },
        meta: source.meta,
        metaStatus: source.metaStatus,
        thumbUrl: source.thumbUrl,
        thumbLoaded: source.thumbLoaded,
        thumbFailed: source.thumbFailed
      };
      av.jobs.push(trackJob);
    });
    av.pendingCues = av.pendingCues.filter((item) => item.id !== cue.id);
  }
}

export function addAvFiles(fileList) {
  const info = { added: 0, skipped: [], tooLarge: [], tooMany: 0, subtitles: 0, cues: 0 };
  const files = Array.from(fileList || []);

  for (const file of files) {
    const ext = avExt(file.name);

    if (AV_SUB_EXT.has(ext)) {
      const exists = av.subtitleFiles.some((item) => item.name === file.name && item.size === file.size);
      if (!exists) {
        const entry = { id: av.nextSubtitleId++, name: file.name, file, size: file.size };
        av.subtitleFiles.push(entry);
        if (av.settings.subtitleFileId == null) av.settings.subtitleFileId = entry.id;
      }
      info.subtitles += 1;
      continue;
    }

    if (AV_CUE_EXT.has(ext)) {
      const cue = { id: av.nextCueId++, name: file.name, file, status: 'loading', error: null, parsed: null };
      av.pendingCues.push(cue);
      info.cues += 1;
      readCue(cue);
      continue;
    }

    if (!AV_INPUT_EXT.includes(ext)) {
      info.skipped.push(file.name);
      continue;
    }
    if (file.size > AV_MAX_BYTES) {
      info.tooLarge.push(file.name);
      continue;
    }
    const mediaCount = av.jobs.filter((job) => job.kind === 'media').length;
    if (mediaCount >= AV_MAX_FILES || av.jobs.length >= AV_MAX_JOBS) {
      info.tooMany += 1;
      continue;
    }

    addMediaJob(file);
    info.added += 1;
  }

  tryPairCues();
  notifyAv();
  return info;
}

function removeJobInternal(job) {
  revokeJob(job);
  av.jobs = av.jobs.filter((item) => item.id !== job.id);
  if (job.kind === 'cue-track' && job.sourceJobId != null) {
    const stillUsed = av.jobs.some((item) => item.sourceJobId === job.sourceJobId);
    if (!stillUsed) {
      const source = findJob(job.sourceJobId);
      if (source) {
        source.hidden = false;
        source.usedByCue = false;
      }
    }
  }
}

export function removeAvJob(id) {
  const job = findJob(id);
  if (!job || job.status === 'converting') return false;
  removeJobInternal(job);
  notifyAv();
  return true;
}

export function clearAvJobs(mode = 'all') {
  if (av.processing) return 0;
  const targets = av.jobs.filter((job) => {
    if (mode === 'finished') return ['done', 'error', 'cancelled'].includes(job.status);
    return true;
  });
  if (!targets.length && mode === 'all') av.pendingCues = [];
  targets.forEach((job) => revokeJob(job));
  const ids = new Set(targets.map((job) => job.id));
  if (mode === 'all') {
    av.jobs = [];
    av.pendingCues = [];
    av.subtitleFiles = [];
    av.nextSubtitleId = 1;
  } else {
    av.jobs = av.jobs.filter((job) => !ids.has(job.id));
    av.jobs.forEach((job) => {
      if (job.kind === 'cue-track' && job.sourceJobId != null && !av.jobs.some((item) => item.sourceJobId === job.sourceJobId)) {
        const source = findJob(job.sourceJobId);
        if (source) {
          source.hidden = false;
          source.usedByCue = false;
        }
      }
    });
  }
  notifyAv();
  return targets.length;
}

export function cancelAvJob(id) {
  const job = findJob(id);
  if (!job) return;
  if (job.status === 'queued') {
    job.status = 'cancelled';
    job.progress = 0;
    job.error = null;
    notifyAv();
    return;
  }
  if (job.status === 'converting' && av.processing && av.activeJobId === id) {
    av.cancelInfo = { jobId: id };
    terminateFFmpeg();
    notifyAv();
  }
}

export function retryAvJob(id) {
  if (av.processing) return false;
  const job = findJob(id);
  if (!job || !['error', 'cancelled'].includes(job.status)) return false;
  revokeOutputs(job);
  job.status = 'queued';
  job.progress = 0;
  job.error = null;
  notifyAv();
  return true;
}

export function clearAvHistory() {
  av.history = [];
  saveAvHistory();
  notifyAv();
}

function addHistory(job, status) {
  const outputNames = job.outputs.map((output) => output.name).join(', ');
  const record = {
    key: `${Date.now()}-${job.id}-${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
    status,
    sourceName: job.kind === 'merge'
      ? `${job.inputs.length} files merged`
      : (job.kind === 'cue-track' ? `${job.sourceName} · ${job.fileName}` : (job.sourceName || job.fileName || 'File')),
    outputName: outputNames || (status === 'cancelled' ? 'Cancelled' : 'No output'),
    formatLabel: job.outputFormatLabel || '',
    bytes: job.outputs.reduce((sum, output) => sum + output.size, 0),
    operation: job.kind === 'merge' ? 'merge' : (job.kind === 'cue-track' ? 'cue-split' : (av.settings.task || 'convert'))
  };
  av.history.unshift(record);
  av.history = av.history.slice(0, 8);
  saveAvHistory();
}

async function executeSpec(job, spec) {
  const profile = spec.engine === 'hevc' ? 'hevc' : 'default';
  return withFFmpeg(profile, async (ff) => {
    for (const input of spec.inputs) {
      await ff.writeFile(input.vfsName, new Uint8Array(await input.file.arrayBuffer()));
    }
    if (spec.listWrite) await ff.writeFile(spec.listWrite.name, spec.listWrite.content);
    if (spec.subtitleWrite) {
      await ff.writeFile(spec.subtitleWrite.name, new Uint8Array(await spec.subtitleWrite.file.arrayBuffer()));
    }

    const written = spec.inputs.map((input) => input.vfsName);
    if (spec.listWrite) written.push(spec.listWrite.name);
    if (spec.subtitleWrite) written.push(spec.subtitleWrite.name);
    if (spec.output) written.push(spec.output.vfsName);
    let segmentNames = [];

    setProgressHandler((data) => {
      const value = Number(data && data.progress);
      if (!Number.isFinite(value) || !isJobInQueue(job)) return;
      const clamped = Math.max(0, Math.min(1, value));
      if (clamped !== job.progress) {
        job.progress = clamped;
        notifyAv();
      }
    });

    try {
      if (av.cancelInfo && av.cancelInfo.jobId === job.id) throw new Error('cancelled');
      const code = await ff.exec(spec.args);
      if (av.cancelInfo && av.cancelInfo.jobId === job.id) throw new Error('cancelled');
      if (code !== 0) throw new Error(summarizeLogs(getLogs()) || `FFmpeg stopped with code ${code}.`);

      const outputs = [];
      if (spec.output) {
        const data = await ff.readFile(spec.output.vfsName);
        outputs.push(makeOutput(data, spec.output.name, spec.output.formatLabel, spec.output.ext));
      } else if (spec.segments) {
        const entries = await ff.listDir('/');
        segmentNames = entries
          .filter((entry) => !entry.isDir && entry.name.startsWith(spec.segments.prefix) && entry.name.endsWith(`.${spec.segments.ext}`))
          .map((entry) => entry.name)
          .sort();
        if (!segmentNames.length) throw new Error('FFmpeg did not create any output parts.');
        for (let index = 0; index < segmentNames.length; index += 1) {
          const data = await ff.readFile(segmentNames[index]);
          const part = String(index + 1).padStart(3, '0');
          outputs.push(makeOutput(
            data,
            `${spec.segments.base}_part${part}.${spec.segments.ext}`,
            spec.segments.formatLabel,
            spec.segments.ext
          ));
        }
      }
      return {
        outputs,
        formatLabel: spec.output ? spec.output.formatLabel : (spec.segments ? spec.segments.formatLabel : null)
      };
    } finally {
      setProgressHandler(null);
      for (const name of [...written, ...segmentNames]) {
        try { await ff.deleteFile(name); } catch (error) { /* Worker may be stopped after a cancel. */ }
      }
    }
  });
}

async function runJobs(ids) {
  if (av.processing) return;
  av.processing = true;
  av.runQueue = ids.slice();
  av.runTotal = ids.length;
  av.runFinished = 0;
  av.activeJobId = null;
  av.cancelInfo = null;
  notifyAv();

  for (const id of av.runQueue) {
    const job = findJob(id);
    if (!job || job.hidden || job.status !== 'queued') {
      av.runFinished = Math.min(av.runTotal, av.runFinished + 1);
      continue;
    }

    if (job.metaStatus === 'loading') {
      try { await av.probeChain; } catch (error) { /* Metadata is optional. */ }
      if (!isJobInQueue(job) || job.hidden || job.status !== 'queued') {
        av.runFinished = Math.min(av.runTotal, av.runFinished + 1);
        continue;
      }
    }

    av.activeJobId = id;
    job.status = 'converting';
    job.progress = 0;
    job.error = null;
    revokeOutputs(job);
    job.outputFormatLabel = null;
    notifyAv();

    let spec = null;
    try {
      const subtitle = av.subtitleFiles.find((item) => item.id === av.settings.subtitleFileId) || null;
      spec = buildJobSpec(job, av.settings, { subtitleFile: subtitle ? subtitle.file : null });
      const result = await executeSpec(job, spec);
      if (av.cancelInfo && av.cancelInfo.jobId === id) throw new Error('cancelled');
      job.status = 'done';
      job.progress = 1;
      job.outputs = result.outputs;
      job.outputFormatLabel = result.formatLabel || null;
      addHistory(job, 'done');
    } catch (error) {
      if (av.cancelInfo && av.cancelInfo.jobId === id) {
        job.status = 'cancelled';
        job.progress = 0;
        job.error = null;
        job.outputs = [];
        addHistory(job, 'cancelled');
      } else {
        job.status = 'error';
        job.progress = 0;
        job.outputs = [];
        job.error = isStopError(error)
          ? 'Conversion stopped unexpectedly. Try again.'
          : (error && error.message ? error.message : 'Conversion failed.');
        addHistory(job, 'error');
      }
    }

    av.activeJobId = null;
    av.runFinished = Math.min(av.runTotal, av.runFinished + 1);
    notifyAv();
  }

  av.activeJobId = null;
  av.processing = false;
  av.runQueue = [];
  av.cancelInfo = null;
  setProgressHandler(null);
  notifyAv();
}

export function startBatch() {
  if (av.processing) return false;
  const ids = av.jobs
    .filter((job) => !job.hidden && job.status === 'queued')
    .map((job) => job.id);
  if (!ids.length) return false;
  runJobs(ids);
  return true;
}

export async function mergeQueuedFiles() {
  if (av.processing) return { ok: false, reason: 'busy' };
  const sources = av.jobs.filter((job) => job.kind === 'media' && !job.hidden && job.file);
  if (sources.length < 2) return { ok: false, reason: 'few' };

  const mergeJob = {
    ...baseJob(av.nextId++),
    kind: 'merge',
    file: sources[0].file,
    sourceName: `${sources.length} files`,
    sourceExt: '',
    fileName: `Merge ${sources.length} files`,
    fileSize: sources.reduce((sum, job) => sum + (job.fileSize || 0), 0),
    inputs: sources.map((job) => ({ file: job.file, sourceName: job.sourceName, sourceExt: job.sourceExt })),
    metaStatus: 'ready',
    meta: null,
    usedByCue: false
  };
  av.jobs.push(mergeJob);
  notifyAv();
  await runJobs([mergeJob.id]);
  return { ok: true, jobId: mergeJob.id };
}

export function estimateBatch() {
  if (av.settings.task !== 'convert') return null;
  const jobs = av.jobs.filter((job) => !job.hidden && job.kind !== 'merge' && !job.cueTrack);
  if (!jobs.length) return null;
  let totalBytes = 0;
  let counted = 0;
  let pending = 0;
  for (const job of jobs) {
    const bytes = estimateJobBytes(job, av.settings);
    if (bytes == null) {
      if (job.metaStatus === 'loading') pending += 1;
    } else {
      totalBytes += bytes;
      counted += 1;
    }
  }
  return { bytes: totalBytes, counted, pending, total: jobs.length };
}

export function initAvRunner() {
  loadAvHistory();
}

export function resetAvData() {
  if (av.processing) return false;
  terminateFFmpeg();
  av.jobs.forEach(revokeJob);
  av.jobs = [];
  av.pendingCues = [];
  av.subtitleFiles = [];
  av.nextId = 1;
  av.nextCueId = 1;
  av.nextSubtitleId = 1;
  av.settings = defaultAvSettings();
  av.history = [];
  av.processing = false;
  av.activeJobId = null;
  av.runQueue = [];
  av.runTotal = 0;
  av.runFinished = 0;
  av.cancelInfo = null;
  saveAvHistory();
  notifyAv();
  return true;
}

export function retryFailedJobs() {
  if (av.processing) return 0;
  let count = 0;
  av.jobs.forEach((job) => {
    if (!job.hidden && ['error', 'cancelled'].includes(job.status)) {
      revokeOutputs(job);
      job.status = 'queued';
      job.progress = 0;
      job.error = null;
      count += 1;
    }
  });
  if (count) notifyAv();
  return count;
}
