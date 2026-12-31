/* App entry: connect modules, render views, and handle events. */

import { STORAGE, FORMAT_ORDER } from './config.js';
import { state } from './state.js';
import { dom } from './dom.js';
import { loadInitialState, openDatabase, readJSON } from './storage.js';
import { setTheme } from './ui/theme.js';
import { setActiveTab, switchView, focusVisibleTab } from './ui/navigation.js';
import { initialView, initialPlaceholder } from './ui/prepaint.js';
import { updateSettingsUI, toggleSetting, resetAllData, bindSettingsView } from './features/settings.js';
import { bindHold } from './ui/hold.js';
import { showToast } from './ui/toast.js';
import { openDrawer, closeDrawer, expandSearch, collapseSearch, clearSearchKeepingFocus } from './ui/drawer.js';
import { handleDialogClosed } from './ui/dialog.js';
import { openContextMenu, closeContextMenu } from './ui/context-menu.js';
import { updateQueueViews, applySearchFilter, getDrawerAction } from './features/queue-view.js';
import { addFiles, removeJob, clearQueue, convertAll, restoreQueueFromDatabase } from './features/queue.js';
import { selectJob, renderInspector } from './features/inspector.js';
import { syncControls, renderQuickPresets, setFormat, setQuality } from './features/converter.js';
import { initAv, renderAv } from './features/av.js';
import { initPdf, renderPdf, restorePdfJobsFromDatabase, clearPdfJobs } from './features/pdf.js';
import { initUtils, renderUtils } from './features/utils.js';
import { setPresetError, renderPresets, applyPreset, saveCurrentPreset, updatePresetSetupSource, openSavePresetDialog, closeSavePresetDialog, saveDialogPreset } from './features/presets.js';
import { openTool } from './features/tools.js';
import { renderLibrary } from './features/library.js';
import { initOutputBundles } from './features/output-bundles.js';
import { loadLogs, logEvent } from './features/logs.js';
import { registerServiceWorker, promptInstall } from './pwa.js';

function goToActiveTool() {
  const target = state.activeToolId || 'convert-audio';
  closeDrawer({ restoreFocus: false });
  openTool(target);
  if (target === 'convert-image') dom.dropzone.focus({ preventScroll: true });
}

function runDrawerAction() {
  const action = getDrawerAction();
  if (!action || action.kind === 'none') return;
  if (action.kind === 'convert') {
    convertAll();
    return;
  }
  goToActiveTool();
}

export function renderAll() {
  updateQueueViews();
  syncControls();
  renderQuickPresets();
  renderPresets();
  renderInspector();
  renderAv();
  renderPdf();
  renderUtils();
  renderLibrary();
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
    /* Show the queue skeleton on Home and in the drawer while saved jobs load. */
    renderAll();
    if (savedOpen) openDrawer({ focus: false, save: false });
    await restoreQueueFromDatabase();
    await restorePdfJobsFromDatabase();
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
    item.addEventListener('click', () => switchView(item.dataset.view));
  });

  /* View links and tool cards work everywhere, including content rendered later. */
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const toolButton = target.closest('[data-tool]');
    if (toolButton) {
      event.preventDefault();
      openTool(toolButton.dataset.tool);
      return;
    }

    const link = target.closest('[data-view-link]');
    if (link) {
      event.preventDefault();
      if (state.drawerOpen) closeDrawer({ restoreFocus: false });
      switchView(link.dataset.viewLink);
      return;
    }

    const savePresetBtn = target.closest('[data-save-preset]');
    if (savePresetBtn) {
      event.preventDefault();
      openSavePresetDialog(savePresetBtn.dataset.savePreset, savePresetBtn);
    }
  });

  /* Drawer open and close */
  dom.queueTrigger.addEventListener('click', () => openDrawer());
  dom.drawerCloseBtn.addEventListener('click', () => closeDrawer());
  dom.drawerScrim.addEventListener('click', () => closeDrawer());
  dom.drawerAddBtn.addEventListener('click', goToActiveTool);
  dom.drawerActionBtn.addEventListener('click', runDrawerAction);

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
  const onCardMenuClick = (event) => {
    const button = event.target.closest('button[data-menu]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const id = Number(button.dataset.menu);
    if (state.contextJobId === id) closeContextMenu(true);
    else openContextMenu(id, button);
  };
  dom.queueList.addEventListener('click', onCardMenuClick);
  if (dom.homeImageMount) dom.homeImageMount.addEventListener('click', onCardMenuClick);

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
  const onPresetApplyClick = (event) => {
    const button = event.target.closest('button[data-apply-preset]');
    if (button) applyPreset(button.dataset.applyPreset, { navigate: true });
  };
  dom.presetList.addEventListener('click', onPresetApplyClick);
  if (dom.presetToolSelect) {
    dom.presetToolSelect.addEventListener('change', () => updatePresetSetupSource(dom.presetToolSelect.value));
  }
  if (dom.savePresetDialog) {
    if (dom.savePresetDialogClose) dom.savePresetDialogClose.addEventListener('click', closeSavePresetDialog);
    if (dom.savePresetCancel) dom.savePresetCancel.addEventListener('click', closeSavePresetDialog);
    dom.savePresetDialog.addEventListener('click', (event) => {
      if (event.target === dom.savePresetDialog) closeSavePresetDialog();
    });
    dom.savePresetDialog.addEventListener('close', () => {
      handleDialogClosed(dom.savePresetDialog);
      state.pendingPresetSetup = null;
      if (dom.savePresetError) { dom.savePresetError.textContent = ''; dom.savePresetError.hidden = true; }
    });
    if (dom.savePresetName) {
      dom.savePresetName.addEventListener('input', () => {
        if (dom.savePresetError) { dom.savePresetError.textContent = ''; dom.savePresetError.hidden = true; }
      });
    }
    if (dom.saveWorkspacePresetForm) {
      dom.saveWorkspacePresetForm.addEventListener('submit', (event) => {
        event.preventDefault();
        saveDialogPreset();
      });
    }
  }

  /* Settings view */
  dom.themeButtons.forEach((button) => {
    button.addEventListener('click', () => setTheme(button.dataset.theme));
  });
  dom.togglePersist.addEventListener('click', () => toggleSetting('persistQueue'));
  dom.toggleAutoOpen.addEventListener('click', () => toggleSetting('autoOpenQueue'));
  dom.installBtn.addEventListener('click', promptInstall);
  bindSettingsView();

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
    showToast('LocalKit is installed.');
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
  loadLogs();
  logEvent('LocalKit started.');
  setTheme(state.theme, false);
  dom.queueDrawer.inert = true;

  bindEvents();
  bindHold(dom.clearQueueBtn, dom.clearQueueLabel, 'Hold to clear', () => {
    clearQueue();
    clearPdfJobs();
  });
  bindHold(dom.resetDataBtn, dom.resetDataLabel, 'Hold to reset', resetAllData);

  setPresetError('');
  initOutputBundles();
  initAv();
  initPdf();
  initUtils();
  renderAll();
  switchView(initialView(), { placeholderId: initialPlaceholder() });
  window.addEventListener('hashchange', () => switchView(initialView(), { placeholderId: initialPlaceholder() }));
  document.body.dataset.ready = 'true';
  registerServiceWorker();
  initPersistence();
}

init();
