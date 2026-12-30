/* Saved preferences, custom presets, and IndexedDB queue records. */

import {
  STORAGE,
  DEFAULT_SETTINGS,
  DEFAULT_PRESETS,
  FORMATS,
  THEME_ORDER,
  DB_NAME,
  DB_VERSION,
  STORE
} from './config.js';
import { state } from './state.js';
import { replaceExtension } from './dom.js';

function readJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (error) {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

function removeKey(key) {
  try {
    window.localStorage.removeItem(key);
  } catch (error) {
    /* Storage can be blocked; the in-memory state still works. */
  }
}

function loadInitialState() {
  const rawSettings = readJSON(STORAGE.settings, null);
  const settings = { ...DEFAULT_SETTINGS };
  if (rawSettings && typeof rawSettings === 'object') {
    if (typeof rawSettings.persistQueue === 'boolean') settings.persistQueue = rawSettings.persistQueue;
    if (typeof rawSettings.autoOpenQueue === 'boolean') settings.autoOpenQueue = rawSettings.autoOpenQueue;
    if (typeof rawSettings.saveLogs === 'boolean') settings.saveLogs = rawSettings.saveLogs;
    if (FORMATS[rawSettings.format]) settings.format = rawSettings.format;
    if (Number.isFinite(rawSettings.quality)) {
      settings.quality = Math.min(100, Math.max(40, Math.round(rawSettings.quality)));
    }
  }
  state.settings = settings;
  state.format = settings.format;
  state.quality = settings.quality;

  let theme = null;
  try {
    theme = window.localStorage.getItem(STORAGE.theme);
  } catch (error) {
    theme = null;
  }
  state.theme = THEME_ORDER.includes(theme) ? theme : 'dark';

  const rawPresets = readJSON(STORAGE.presets, []);
  state.customPresets = Array.isArray(rawPresets)
    ? rawPresets.map(normalizePreset).filter(Boolean)
    : [];
}

function normalizePreset(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || raw.id.startsWith('builtin-')) return null;
  if (typeof raw.name !== 'string' || !raw.name.trim()) return null;
  if (!FORMATS[raw.format]) return null;
  let quality = null;
  if (raw.format !== 'image/png') {
    if (!Number.isFinite(raw.quality)) return null;
    quality = Math.min(100, Math.max(40, Math.round(raw.quality)));
  }
  return {
    id: raw.id,
    name: raw.name.trim().slice(0, 32),
    format: raw.format,
    quality,
    builtIn: false
  };
}

function saveSettings() {
  writeJSON(STORAGE.settings, {
    persistQueue: state.settings.persistQueue,
    autoOpenQueue: state.settings.autoOpenQueue,
    saveLogs: state.settings.saveLogs,
    format: state.format,
    quality: state.quality
  });
}

function persistPresets() {
  writeJSON(STORAGE.presets, state.customPresets);
}

function allPresets() {
  return [...DEFAULT_PRESETS, ...state.customPresets];
}

function presetQualityText(preset) {
  return preset.format === 'image/png' ? 'Lossless' : `Quality ${preset.quality}%`;
}

function isPresetActive(preset) {
  if (preset.format !== state.format) return false;
  if (preset.format === 'image/png') return true;
  return preset.quality === state.quality;
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('no-indexeddb'));
      return;
    }
    let request;
    try {
      request = window.indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      reject(error);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('db-open-failed'));
  });
}

function canPersist() {
  return Boolean(state.dbAvailable && state.db && state.settings.persistQueue);
}

function makeRecord(job) {
  const record = {
    id: job.id,
    file: job.file,
    createdAt: job.createdAt,
    status: 'queued',
    error: null,
    output: null
  };
  if (job.status === 'done' && job.output) {
    record.status = 'done';
    record.output = { blob: job.output.blob, name: job.output.name, format: job.output.format };
  } else if (job.status === 'error' && job.error) {
    record.status = 'error';
    record.error = job.error;
  }
  return record;
}

function persistJob(job) {
  if (!canPersist() || !job) return;
  try {
    const tx = state.db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(makeRecord(job));
  } catch (error) {
    /* Persistence is best-effort; the queue keeps working in memory. */
  }
}

function deletePersistedJob(id) {
  if (!canPersist()) return;
  try {
    const tx = state.db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
  } catch (error) {
    /* Ignore storage errors. */
  }
}

function replaceAllPersisted() {
  if (!canPersist()) return;
  if (state.persistTimer) {
    window.clearTimeout(state.persistTimer);
    state.persistTimer = null;
  }
  try {
    const tx = state.db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    store.clear();
    state.order.forEach((id) => {
      const job = state.jobs.get(id);
      if (job) store.put(makeRecord(job));
    });
  } catch (error) {
    /* Ignore storage errors. */
  }
}

function clearPersistedJobs() {
  if (state.persistTimer) {
    window.clearTimeout(state.persistTimer);
    state.persistTimer = null;
  }
  if (!state.dbAvailable || !state.db) return;
  try {
    const tx = state.db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
  } catch (error) {
    /* Ignore storage errors. */
  }
}

function readAllRecords() {
  return new Promise((resolve, reject) => {
    if (!state.dbAvailable || !state.db) {
      resolve([]);
      return;
    }
    try {
      const tx = state.db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error || new Error('db-read-failed'));
    } catch (error) {
      reject(error);
    }
  });
}

function restoreJobFromRecord(record) {
  if (!record || typeof record.id !== 'number' || !record.file) return null;

  let status = 'queued';
  let error = null;
  let output = null;

  if (record.status === 'done' && record.output && record.output.blob && FORMATS[record.output.format]) {
    status = 'done';
    const format = record.output.format;
    output = {
      blob: record.output.blob,
      format,
      name: record.output.name || replaceExtension(record.file.name || 'image', FORMATS[format].ext),
      url: URL.createObjectURL(record.output.blob)
    };
  } else if (record.status === 'error' && typeof record.error === 'string') {
    status = 'error';
    error = record.error;
  }

  return {
    id: record.id,
    file: record.file,
    createdAt: Number.isFinite(record.createdAt) ? record.createdAt : Date.now(),
    thumbUrl: URL.createObjectURL(record.file),
    status,
    error,
    output,
    metaStatus: 'loading',
    meta: null,
    metaError: null,
    thumbLoaded: false,
    thumbFailed: false
  };
}

export {
  readJSON,
  writeJSON,
  removeKey,
  loadInitialState,
  saveSettings,
  persistPresets,
  allPresets,
  presetQualityText,
  isPresetActive,
  openDatabase,
  persistJob,
  deletePersistedJob,
  replaceAllPersisted,
  clearPersistedJobs,
  readAllRecords,
  restoreJobFromRecord
};
