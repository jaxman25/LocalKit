/* App entry: connect modules, render views, and handle events. */

import { STORAGE, FORMAT_ORDER } from './config.js';
import { state } from './state.js';
import { dom } from './dom.js';
import { loadInitialState, openDatabase, readJSON } from './storage.js';
import { setTheme } from './ui/theme.js';
import { setActiveTab, switchView, focusVisibleTab } from './ui/navigation.js';
import { openSettings, closeSettings, updateSettingsUI, toggleSetting, resetAllData } from './features/settings.js';
import { bindHold } from './ui/hold.js';
import { showToast } from './ui/toast.js';
import { openDrawer, closeDrawer, expandSearch, collapseSearch, clearSearchKeepingFocus } from './ui/drawer.js';
import { openContextMenu, closeContextMenu } from './ui/context-menu.js';
import { updateQueueViews, applySearchFilter } from './features/queue-view.js';
import { addFiles, removeJob, clearQueue, convertAll, restoreQueueFromDatabase } from './features/queue.js';
import { selectJob, renderInspector } from './features/inspector.js';
import { syncControls, renderQuickPresets, setFormat, setQuality } from './features/converter.js';
import { setPresetError, renderPresets, applyPreset, saveCurrentPreset } from './features/presets.js';
import { registerServiceWorker, promptInstall } from './pwa.js';

export function renderAll() {
  updateQueueViews();
  syncControls();
  renderQuickPresets();
  renderPresets();
  renderInspector();
  updateSettingsUI();
}

async function initPersistence() {
  const savedOpen = readJSON(STORAGE.drawer, false) === true;

  try {
    state.db = await openDatabase();
    state.dbAvailable = true;
  } catch (error) {
    state.db = null;
    state.dbAvailable = false;
  }

  if (state.dbAvailable && state.settings.persistQueue) {
    state.restoring = true;
    updateQueueViews();
    if (savedOpen) openDrawer({ focus: false, save: false });
    await restoreQueueFromDatabase();
    state.restoring = false;
    renderAll();
  } else {
    state.restoring = false;
    updateSettingsUI();
    if (savedOpen) openDrawer({ focus: false, save: false });
  }
}

function bindEvents() {
  dom.dropzone.addEventListener('click', () => {
    if (state.converting) return;
    dom.fileInput.click();
  });

  dom.fileInput.addEventListener('change', () => {
    addFiles(dom.fileInput.files);
    dom.fileInput.value = '';
  });

  ['dragenter', 'dragover'].forEach((type) => {
    dom.dropzone.addEventListener(type, (event) => {
      event.preventDefault();
      if (state.converting) return;
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      dom.dropzone.classList.add('is-dragover');
    });
  });

  dom.dropzone.addEventListener('dragleave', (event) => {
    if (!dom.dropzone.contains(event.relatedTarget)) dom.dropzone.classList.remove('is-dragover');
  });

  dom.dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    dom.dropzone.classList.remove('is-dragover');
    if (state.converting) return;
    if (event.dataTransfer && event.dataTransfer.files) addFiles(event.dataTransfer.files);
  });

  window.addEventListener('dragover', (event) => event.preventDefault());
  window.addEventListener('drop', (event) => event.preventDefault());

  dom.formatGroup.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-format]');
    if (button) setFormat(button.dataset.format);
  });

  dom.formatGroup.addEventListener('keydown', (event) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
    if (!keys.includes(event.key) || state.converting) return;
    event.preventDefault();

    let index = FORMAT_ORDER.indexOf(state.format);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') index = (index - 1 + FORMAT_ORDER.length) % FORMAT_ORDER.length;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') index = (index + 1) % FORMAT_ORDER.length;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = FORMAT_ORDER.length - 1;

    const nextFormat = FORMAT_ORDER[index];
    setFormat(nextFormat);
    const activeButton = dom.formatButtons.find((button) => button.dataset.format === nextFormat);
    if (activeButton) activeButton.focus();
  });

  dom.quality.addEventListener('input', () => {
    setQuality(Number(dom.quality.value));
  });

  dom.quickPresets.addEventListener('click', (event) => {
    const chip = event.target.closest('button[data-preset-id]');
    if (chip) applyPreset(chip.dataset.presetId, { goToConvert: false });
  });

  dom.convertButtons.forEach((button) => {
    button.addEventListener('click', () => convertAll());
  });

  dom.tabItems.forEach((item) => {
    item.addEventListener('click', () => {
      if (item.dataset.action === 'settings') openSettings();
      else switchView(item.dataset.view);
    });
  });

  dom.viewLinks.forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      switchView(link.dataset.viewLink);
    });
  });

  /* Drawer open and close */
  dom.queueTrigger.addEventListener('click', () => openDrawer());
  dom.drawerCloseBtn.addEventListener('click', () => closeDrawer());
  dom.drawerScrim.addEventListener('click', () => closeDrawer());
  dom.drawerAddBtn.addEventListener('click', () => {
    closeDrawer({ restoreFocus: false });
    switchView('convert');
    dom.dropzone.focus({ preventScroll: true });
  });

  /* Search Expand */
  dom.queueSearchBtn.addEventListener('pointerdown', (event) => {
    if (dom.queueSearchWrap.classList.contains('is-expanded')) event.preventDefault();
  });
  dom.queueSearchBtn.addEventListener('click', () => {
    if (dom.queueSearchWrap.classList.contains('is-expanded') && document.activeElement === dom.queueSearch) {
      collapseSearch({ clear: true, restoreFocus: true });
    } else {
      expandSearch();
    }
  });
  dom.queueSearch.addEventListener('focus', () => expandSearch());
  dom.queueSearch.addEventListener('input', () => {
    closeContextMenu(false);
    state.searchQuery = dom.queueSearch.value;
    applySearchFilter();
  });
  dom.queueSearch.addEventListener('blur', () => collapseSearch({ clear: true }));
  dom.queueSearch.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    collapseSearch({ clear: true, restoreFocus: true });
  });
  dom.drawerClearSearchBtn.addEventListener('click', clearSearchKeepingFocus);

  /* Queue cards and context menu */
  dom.queueList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-menu]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const id = Number(button.dataset.menu);
    if (state.contextJobId === id) closeContextMenu(true);
    else openContextMenu(id, button);
  });

  dom.contextMenu.addEventListener('click', (event) => {
    const item = event.target.closest('.context-item');
    if (!item) return;
    const action = item.dataset.menuAction;
    const jobId = state.contextJobId;
    if (action !== 'download') event.preventDefault();

    if (action === 'inspect') {
      closeContextMenu(false);
      closeDrawer({ restoreFocus: false });
      switchView('inspector');
      selectJob(jobId);
      focusVisibleTab('inspector');
    } else if (action === 'download') {
      closeContextMenu(true);
    } else if (action === 'retry') {
      closeContextMenu(false);
      convertAll();
    } else if (action === 'remove') {
      closeContextMenu(false);
      removeJob(jobId);
    }
  });

  dom.contextMenu.addEventListener('keydown', (event) => {
    const items = Array.from(dom.contextMenu.querySelectorAll('.context-item'));
    if (!items.length) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeContextMenu(true);
      return;
    }
    if (event.key === 'Tab') {
      closeContextMenu(true);
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement);
    let next = 0;
    if (event.key === 'ArrowDown') next = (current + 1) % items.length;
    else if (event.key === 'ArrowUp') next = (current - 1 + items.length) % items.length;
    else if (event.key === 'End') next = items.length - 1;
    items[next].focus({ preventScroll: true });
  });

  document.addEventListener('pointerdown', (event) => {
    if (!state.contextJobId) return;
    const target = event.target;
    if (dom.contextMenu.contains(target)) return;
    if (target.closest && target.closest('button[data-menu]')) return;
    closeContextMenu(false);
  }, true);

  window.addEventListener('resize', () => {
    if (state.contextJobId) closeContextMenu(false);
  });
  window.addEventListener('scroll', () => {
    if (state.contextJobId) closeContextMenu(false);
  }, true);
  dom.drawerBody.addEventListener('scroll', () => {
    if (state.contextJobId) closeContextMenu(false);
  }, { passive: true });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (dom.settingsModal.open) return;
    if (state.drawerOpen) {
      event.preventDefault();
      closeDrawer();
    }
  });

  /* Inspector */
  dom.inspectorFileList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-inspect-file]');
    if (button) selectJob(Number(button.dataset.inspectFile));
  });

  /* Presets */
  dom.presetForm.addEventListener('submit', (event) => {
    event.preventDefault();
    saveCurrentPreset();
  });
  dom.presetName.addEventListener('input', () => setPresetError(''));
  dom.presetList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-apply-preset]');
    if (button) applyPreset(button.dataset.applyPreset, { goToConvert: true });
  });

  /* Settings modal */
  dom.themeButtons.forEach((button) => {
    button.addEventListener('click', () => setTheme(button.dataset.theme));
  });
  dom.togglePersist.addEventListener('click', () => toggleSetting('persistQueue'));
  dom.toggleAutoOpen.addEventListener('click', () => toggleSetting('autoOpenQueue'));
  dom.installBtn.addEventListener('click', promptInstall);
  dom.settingsCloseBtn.addEventListener('click', closeSettings);
  dom.settingsDoneBtn.addEventListener('click', closeSettings);
  dom.settingsModal.addEventListener('click', (event) => {
    if (event.target === dom.settingsModal) closeSettings();
  });
  dom.settingsModal.addEventListener('close', () => {
    setActiveTab(state.view);
    focusVisibleTab(state.view);
  });

  /* Install prompts */
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.installPrompt = event;
    updateSettingsUI();
  });
  window.addEventListener('appinstalled', () => {
    state.installed = true;
    state.installPrompt = null;
    updateSettingsUI();
    if (!dom.settingsModal.open) showToast('LocalKit is installed.');
  });
  if (window.matchMedia) {
    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    if (typeof standaloneQuery.addEventListener === 'function') {
      standaloneQuery.addEventListener('change', updateSettingsUI);
    }
  }
}

function init() {
  loadInitialState();
  setTheme(state.theme, false);
  dom.queueDrawer.inert = true;
  setActiveTab('convert');

  bindEvents();
  bindHold(dom.clearQueueBtn, dom.clearQueueLabel, 'Hold to clear', clearQueue);
  bindHold(dom.resetDataBtn, dom.resetDataLabel, 'Hold to reset', resetAllData);

  setPresetError('');
  renderAll();
  registerServiceWorker();
  initPersistence();
}

init();
