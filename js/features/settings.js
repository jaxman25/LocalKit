/* Settings view: grouped preferences, presets summary, troubleshooting logs, about dialogs, and local data reset. */

import { STORAGE, DEFAULT_SETTINGS, THEME_ORDER } from '../config.js';
import { AV_HISTORY_KEY } from '../av/formats.js';
import { av } from '../av/state.js';
import { resetAvData } from '../av/runner.js';
import { state } from '../state.js';
import { pdf } from '../pdf/state.js';
import { utils } from '../utils/state.js';
import { dom } from '../dom.js';
import { saveSettings, replaceAllPersisted, clearPersistedJobs, clearPersistedPdfJobs, removeKey, allPresets } from '../storage.js';
import { setTheme } from '../ui/theme.js';
import { closeDrawer, collapseSearch } from '../ui/drawer.js';
import { closeContextMenu } from '../ui/context-menu.js';
import { setPresetError } from './presets.js';
import { releaseJob } from './queue.js';
import { resetPdfData } from './pdf.js';
import { resetUtilsData } from './utils.js';
import { showToast } from '../ui/toast.js';
import { renderAll } from '../main.js';
import { logEvent, persistLogsNow, forgetSavedLogs, clearLogs, downloadLogs } from './logs.js';

function setSwitch(button, on) {
  if (!button) return;
  button.classList.toggle('is-on', on);
  button.setAttribute('aria-checked', String(on));
}

function updateSettingsUI() {
  if (!dom.themeGroup) return;

  dom.themeGroup.style.setProperty('--seg-count', '3');
  dom.themeGroup.style.setProperty('--seg-index', String(Math.max(0, THEME_ORDER.indexOf(state.theme))));
  dom.themeButtons.forEach((button) => {
    const active = button.dataset.theme === state.theme;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });

  setSwitch(dom.togglePersist, state.settings.persistQueue && state.dbAvailable);
  dom.togglePersist.disabled = !state.dbAvailable;
  dom.persistHelp.textContent = !state.dbAvailable
    ? 'Queue storage is not available in this browser. The queue still works until you close the tab.'
    : state.settings.persistQueue
      ? 'Save queue files and finished results in this browser using local storage. They come back after a reload.'
      : 'Off. The queue and finished results stay only until you close this tab.';

  setSwitch(dom.toggleAutoOpen, state.settings.autoOpenQueue);
  dom.toggleAutoOpen.disabled = false;

  setSwitch(dom.toggleSaveLogs, state.settings.saveLogs);
  dom.saveLogsHelp.textContent = state.settings.saveLogs
    ? 'On. App events and errors are saved in this browser so they come back after a reload. Share logs sends the file.'
    : 'Keep a short log of app events on this device so you can share it when something goes wrong.';

  const presets = allPresets();
  const builtIn = presets.length - state.customPresets.length;
  dom.settingsPresetsSummary.textContent = `${presets.length} total · ${builtIn} built-in${state.customPresets.length ? ` · ${state.customPresets.length} saved` : ''}`;

  dom.resetDataBtn.disabled = state.converting || av.processing;

  const standalone = state.installed
    || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
    || window.navigator.standalone === true;

  if (standalone) {
    dom.installRow.hidden = true;
    dom.installBtn.hidden = true;
  } else if (state.installPrompt) {
    dom.installRow.hidden = false;
    dom.installBtn.hidden = false;
    dom.installHelp.textContent = 'Install LocalKit as an app on this device. It opens in its own window and works offline.';
  } else {
    dom.installRow.hidden = true;
    dom.installBtn.hidden = true;
  }
}

function toggleSetting(key) {
  if (key === 'persistQueue') {
    if (!state.dbAvailable) return;
    state.settings.persistQueue = !state.settings.persistQueue;
    saveSettings();
    updateSettingsUI();
    if (state.settings.persistQueue) replaceAllPersisted();
    else {
      clearPersistedJobs();
      clearPersistedPdfJobs();
    }
    return;
  }
  if (key === 'autoOpenQueue') {
    state.settings.autoOpenQueue = !state.settings.autoOpenQueue;
    saveSettings();
    updateSettingsUI();
    return;
  }
  if (key === 'saveLogs') {
    state.settings.saveLogs = !state.settings.saveLogs;
    saveSettings();
    if (state.settings.saveLogs) {
      logEvent('Logs saved to this device.');
      persistLogsNow();
    } else {
      forgetSavedLogs();
    }
    updateSettingsUI();
    showToast(state.settings.saveLogs ? 'Logs will be saved on this device.' : 'Logs stay in this tab only.');
  }
}

function resetAllData() {
  if (state.converting || av.processing || pdf.processing || utils.processing) return;

  closeContextMenu(false);
  collapseSearch({ clear: true });
  state.order.forEach((id) => releaseJob(state.jobs.get(id)));
  state.jobs.clear();
  state.order = [];
  state.selectedJobId = null;
  state.searchQuery = '';
  dom.queueSearch.value = '';
  clearPersistedJobs();
  resetPdfData();
  resetUtilsData();

  resetAvData();

  state.customPresets = [];
  state.settings = { ...DEFAULT_SETTINGS };
  state.format = DEFAULT_SETTINGS.format;
  state.quality = DEFAULT_SETTINGS.quality;
  removeKey(STORAGE.settings);
  removeKey(STORAGE.presets);
  removeKey(STORAGE.presetsLegacy);
  removeKey(STORAGE.theme);
  removeKey(STORAGE.drawer);
  removeKey(AV_HISTORY_KEY);
  clearLogs();
  setTheme('dark', false);
  dom.presetName.value = '';
  setPresetError('');

  if (state.drawerOpen) closeDrawer({ restoreFocus: false, save: false });
  renderAll();
  updateSettingsUI();
  showToast('Local data cleared. Settings are back to defaults.');
}

/* ---------- Settings view interactions ---------- */

function toggleInfoRow(button) {
  const panel = document.getElementById(button.getAttribute('aria-controls'));
  if (!panel) return;
  const open = button.getAttribute('aria-expanded') !== 'true';
  button.setAttribute('aria-expanded', String(open));
  button.classList.toggle('is-open', open);
  panel.hidden = !open;
}

function openDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

function closeDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.close === 'function' && dialog.open) dialog.close();
  else dialog.removeAttribute('open');
}

function bindSettingsView() {
  if (!dom.toggleSaveLogs) return;

  dom.toggleSaveLogs.addEventListener('click', () => toggleSetting('saveLogs'));

  dom.shareLogsBtn.addEventListener('click', () => {
    logEvent('Logs shared as a file.');
    downloadLogs();
    showToast('Log file saved. Attach it to your bug report.');
  });

  document.querySelectorAll('[data-settings-info]').forEach((button) => {
    button.addEventListener('click', () => toggleInfoRow(button));
  });

  dom.aboutBtn.addEventListener('click', () => {
    logEvent('Opened About LocalKit.');
    openDialog(dom.aboutDialog);
  });
  dom.licensesBtn.addEventListener('click', () => openDialog(dom.licensesDialog));

  document.querySelectorAll('[data-close-dialog]').forEach((button) => {
    button.addEventListener('click', () => closeDialog(button.closest('dialog')));
  });
  [dom.aboutDialog, dom.licensesDialog].forEach((dialog) => {
    if (!dialog) return;
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closeDialog(dialog);
    });
  });
}

export { updateSettingsUI, toggleSetting, resetAllData, bindSettingsView };
