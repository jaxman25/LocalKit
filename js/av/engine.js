/* Lazy FFmpeg engine manager. Loads the AV1 core by default and swaps to the HEVC core only for HEVC encodes. */

import { FFmpeg } from '../../vendor/ffmpeg/index.js';

const CORES = {
  default: {
    coreURL: new URL('../../vendor/ffmpeg/ffmpeg-core.js', import.meta.url).href,
    wasmURL: new URL('../../vendor/ffmpeg/ffmpeg-core.wasm', import.meta.url).href
  },
  hevc: {
    coreURL: new URL('../../vendor/ffmpeg/hevc/ffmpeg-core.js', import.meta.url).href,
    wasmURL: new URL('../../vendor/ffmpeg/hevc/ffmpeg-core.wasm', import.meta.url).href
  }
};

export class EngineStoppedError extends Error {
  constructor(message = 'FFmpeg was stopped.') {
    super(message);
    this.name = 'EngineStoppedError';
  }
}

let ffmpeg = null;
let pendingInstance = null;
let currentProfile = null;
let loadingPromise = null;
let lock = Promise.resolve();
let logLines = [];
let progressHandler = null;

function appendLog(message) {
  logLines.push(String(message));
  if (logLines.length > 700) logLines.splice(0, logLines.length - 700);
}

async function ensureEngine(profile) {
  if (ffmpeg && currentProfile === profile) return ffmpeg;

  terminateFFmpeg();
  currentProfile = profile;
  const instance = new FFmpeg();
  pendingInstance = instance;
  instance.on('log', ({ message }) => appendLog(message));
  instance.on('progress', (data) => {
    if (progressHandler) progressHandler(data);
  });

  const loadPromise = instance.load(CORES[profile]);
  loadingPromise = loadPromise;
  try {
    const loaded = await loadPromise;
    if (pendingInstance !== instance) throw new EngineStoppedError();
    if (!loaded) throw new Error('FFmpeg core did not load.');
    ffmpeg = instance;
    pendingInstance = null;
    return instance;
  } catch (error) {
    if (pendingInstance === instance) {
      pendingInstance = null;
      currentProfile = null;
    }
    throw error;
  } finally {
    if (loadingPromise === loadPromise) loadingPromise = null;
  }
}

export function terminateFFmpeg() {
  progressHandler = null;
  const target = ffmpeg || pendingInstance;
  ffmpeg = null;
  pendingInstance = null;
  currentProfile = null;
  loadingPromise = null;
  if (target) {
    try { target.terminate(); } catch (error) { /* Already stopped. */ }
  }
}

export function setProgressHandler(handler) {
  progressHandler = handler;
}

export function getLogs() {
  return logLines.slice();
}

export function withFFmpeg(profile, task) {
  const run = lock.then(async () => {
    const instance = await ensureEngine(profile);
    logLines = [];
    return task(instance, profile);
  });
  lock = run.then(() => {}, () => {});
  return run;
}

export async function probeFile(file, vfsName) {
  return withFFmpeg('default', async (ff) => {
    await ff.writeFile(vfsName, new Uint8Array(await file.arrayBuffer()));
    try {
      await ff.exec(['-hide_banner', '-i', vfsName], 45000);
    } catch (error) {
      /* `-i` with no output exits nonzero. Logs still hold the metadata we need. */
    }
    const logs = getLogs();
    try { await ff.deleteFile(vfsName); } catch (error) { /* Ignore cleanup errors. */ }
    return logs;
  });
}

export function summarizeLogs(input) {
  const lines = (Array.isArray(input) ? input : [input])
    .map((line) => String(line || '').replace(/\r/g, '').trim())
    .filter(Boolean)
    .filter((line) => !/^frame=|^size=|Exiting with exit code 0|^\[out#/.test(line));
  if (!lines.length) return '';
  const bad = lines.filter((line) =>
    /error|invalid|unknown encoder|unrecognized|not found|no such|does not contain|failed|unable|matches no streams|unable to find/i.test(line)
  );
  const picked = (bad.length ? bad : lines).slice(-2);
  const message = picked.join(' ').replace(/\s+/g, ' ').trim();
  return message.length > 240 ? `${message.slice(0, 237)}...` : message;
}

export function isStopError(error) {
  if (!error) return false;
  if (error instanceof EngineStoppedError) return true;
  const text = String(error.message || error);
  return /terminated|aborted|Message was aborted|not loaded/i.test(text);
}
