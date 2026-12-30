/* In-memory AV workspace state and the small persisted history record. */

import { AV_HISTORY_KEY, defaultAvSettings } from './formats.js';

export const av = {
  jobs: [],
  nextId: 1,
  pendingCues: [],
  nextCueId: 1,
  subtitleFiles: [],
  nextSubtitleId: 1,
  settings: defaultAvSettings(),
  processing: false,
  activeJobId: null,
  runQueue: [],
  runTotal: 0,
  runFinished: 0,
  cancelInfo: null,
  probeChain: Promise.resolve(),
  history: [],
  notify: () => {}
};

function readHistory() {
  try {
    const raw = window.localStorage.getItem(AV_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item === 'object').slice(0, 8);
  } catch (error) {
    return [];
  }
}

export function loadAvHistory() {
  av.history = readHistory();
}

export function saveAvHistory() {
  try {
    window.localStorage.setItem(AV_HISTORY_KEY, JSON.stringify(av.history.slice(0, 8)));
  } catch (error) {
    /* History is a convenience; the queue keeps working without it. */
  }
}

export function notifyAv() {
  if (typeof av.notify === 'function') av.notify();
}
