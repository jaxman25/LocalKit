/* Settings dialog content, toggles, and local data reset. */

import { STORAGE, DEFAULT_SETTINGS, THEME_ORDER } from '../config.js';
import { state } from '../state.js';
import { dom } from '../dom.js';
import { saveSettings, replaceAllPersisted, clearPersistedJobs, removeKey } from '../storage.js';
import { setTheme } from '../ui/theme.js';
import { setActiveTab } from '../ui/navigation.js';
import { closeDrawer, collapseSearch } from '../ui/drawer.js';
import { closeContextMenu } from '../ui/context-menu.js';
import { setPresetError } from './presets.js';
import { releaseJob } from './queue.js';
import { showToast } from '../ui/toast.js';
import { renderAll } from '../main.js';

function openSettings() {
  if (state.drawerOpen) closeDrawer({ restoreFocus: false });
  closeContextMenu(false);
  setActiveTab('settings');
  updateSettingsUI();
  if (typeof dom.settingsModal.showModal === 'function') {
    if (!dom.settingsModal.open) dom.settingsModal.showModal();
  } else {
    dom.settingsModal.setAttribute('open', '');
  }
}

function closeSettings() {
  if (typeof dom.settingsModal.close === 'function' && dom.settingsModal.open) {
    dom.settingsModal.close();
  } else {
    dom.settingsModal.removeAttribute('open');
  }
}

function updateSettingsUI() {
  dom.themeGroup.style.setProperty('--seg-index', String(THEME_ORDER.indexOf(state.theme)));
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
  dom.resetDataBtn.disabled = state.converting;

  const standalone = state.installed
    || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
    || window.navigator.standalone === true;

  if (standalone) {
    dom.installBtn.hidden = true;
    dom.installHelp.textContent = 'LocalKit is running as an installed app. It opens in its own window and works offline.';
  } else if (state.installPrompt) {
    dom.installBtn.hidden = false;
    dom.installHelp.textContent = 'Install LocalKit as an app on this device. It opens in its own window and works offline.';
  } else {
    dom.installBtn.hidden = true;
    dom.installHelp.textContent = 'Install LocalKit as an app on Windows, macOS, Linux, or Android. Use your browser menu and choose Install app or Add to Home screen.';
  }
}

function setSwitch(button, on) {
  button.classList.toggle('is-on', on);
  button.setAttribute('aria-checked', String(on));
}

function toggleSetting(key) {
  if (key === 'persistQueue') {
    if (!state.dbAvailable) return;
    state.settings.persistQueue = !state.settings.persistQueue;
    saveSettings();
    updateSettingsUI();
    if (state.settings.persistQueue) replaceAllPersisted();
    else clearPersistedJobs();
    return;
  }
  if (key === 'autoOpenQueue') {
    state.settings.autoOpenQueue = !state.settings.autoOpenQueue;
    saveSettings();
    updateSettingsUI();
  }
}

function resetAllData() {
  if (state.converting) return;

  closeContextMenu(false);
  if (typeof dom.settingsModal.close === 'function' && dom.settingsModal.open) dom.settingsModal.close();
  else dom.settingsModal.removeAttribute('open');

  collapseSearch({ clear: true });
  state.order.forEach((id) => releaseJob(state.jobs.get(id)));
  state.jobs.clear();
  state.order = [];
  state.selectedJobId = null;
  state.searchQuery = '';
  dom.queueSearch.value = '';
  clearPersistedJobs();

  state.customPresets = [];
  state.settings = { ...DEFAULT_SETTINGS };
  state.format = DEFAULT_SETTINGS.format;
  state.quality = DEFAULT_SETTINGS.quality;
  removeKey(STORAGE.settings);
  removeKey(STORAGE.presets);
  removeKey(STORAGE.theme);
  removeKey(STORAGE.drawer);
  setTheme('dark', false);
  dom.presetName.value = '';
  setPresetError('');

  if (state.drawerOpen) closeDrawer({ restoreFocus: false, save: false });
  renderAll();
  showToast('Local data cleared. Settings are back to defaults.');
}

export { openSettings, closeSettings, updateSettingsUI, toggleSetting, resetAllData };
