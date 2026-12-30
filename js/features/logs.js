/* Small in-tab event log for Troubleshooting. Kept in memory; saved to localStorage only when the user turns on "Save logs to a file". */

import { STORAGE } from '../config.js';
import { state } from '../state.js';

const MAX_ENTRIES = 200;
let entries = [];

function readSaved() {
  try {
    const raw = window.localStorage.getItem(STORAGE.logs);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object' && typeof item.message === 'string')
      .map((item) => ({ at: String(item.at || ''), message: item.message.slice(0, 240) }))
      .slice(-MAX_ENTRIES);
  } catch (error) {
    return [];
  }
}

function writeSaved() {
  try {
    window.localStorage.setItem(STORAGE.logs, JSON.stringify(entries.slice(-MAX_ENTRIES)));
  } catch (error) {
    /* Logs are optional; the app keeps working when storage is blocked. */
  }
}

function loadLogs() {
  entries = readSaved();
}

function logEvent(message) {
  const text = String(message || '').trim();
  if (!text) return;
  entries.push({ at: new Date().toISOString(), message: text.slice(0, 240) });
  if (entries.length > MAX_ENTRIES) entries = entries.slice(-MAX_ENTRIES);
  if (state.settings && state.settings.saveLogs) writeSaved();
}

function persistLogsNow() {
  if (state.settings && state.settings.saveLogs) writeSaved();
}

function clearLogs() {
  entries = [];
  forgetSavedLogs();
}

function forgetSavedLogs() {
  try {
    window.localStorage.removeItem(STORAGE.logs);
  } catch (error) {
    /* Ignore storage errors. */
  }
}

function buildLogText() {
  const lines = [
    'LocalKit log',
    `Exported: ${new Date().toISOString()}`,
    `Entries: ${entries.length}`,
    ''
  ];
  if (!entries.length) lines.push('No events recorded yet.');
  else entries.forEach((entry) => lines.push(`${entry.at}  ${entry.message}`));
  return lines.join('\r\n');
}

function downloadLogs() {
  const blob = new Blob([buildLogText()], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  const link = document.createElement('a');
  link.href = url;
  link.download = `localkit-log-${stamp}.txt`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export { loadLogs, logEvent, persistLogsNow, forgetSavedLogs, clearLogs, buildLogText, downloadLogs };
