(() => {
  'use strict';

  const MAX_BYTES = 40 * 1024 * 1024;
  const MAX_FILES = 40;
  const HOLD_MS = 650;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const STORAGE = {
    theme: 'localkit-theme',
    settings: 'localkit-settings-v1',
    presets: 'localkit-presets-v1',
    drawer: 'localkit-queue-open-v1'
  };
  const DB_NAME = 'localkit-db';
  const DB_VERSION = 1;
  const STORE = 'jobs';

  const FORMAT_ORDER = ['image/webp', 'image/png', 'image/jpeg'];
  const FORMATS = {
    'image/webp': {
      label: 'WebP',
      ext: 'webp',
      badge: 'Small & sharp',
      help: 'Small files with good quality. Keeps transparent areas.'
    },
    'image/png': {
      label: 'PNG',
      ext: 'png',
      badge: 'Lossless',
      help: 'Keeps every pixel. Best for screenshots, graphics, and logo files.'
    },
    'image/jpeg': {
      label: 'JPG',
      ext: 'jpg',
      badge: 'Most compatible',
      help: 'Opens almost anywhere. Transparent areas become white.'
    }
  };

  const THEME_ORDER = ['dark', 'light', 'amoled'];
  const THEME_COLORS = { dark: '#0B0B0B', light: '#D9D9D9', amoled: '#000000' };
  const TAB_ORDER = ['convert', 'inspector', 'presets', 'settings'];
  const VIEW_TITLES = { convert: 'Convert', inspector: 'Inspector', presets: 'Presets' };
  const VIEWS = ['convert', 'inspector', 'presets'];

  const MIME_LABELS = {
    'image/png': 'PNG',
    'image/jpeg': 'JPG',
    'image/webp': 'WebP',
    'image/gif': 'GIF',
    'image/bmp': 'BMP',
    'image/avif': 'AVIF'
  };
  const EXT_LABELS = {
    png: 'PNG', jpg: 'JPG', jpeg: 'JPG', webp: 'WebP',
    gif: 'GIF', bmp: 'BMP', avif: 'AVIF'
  };
  const SUPPORTED_MIME = new Set(Object.keys(MIME_LABELS));
  const SUPPORTED_EXT = new Set(Object.keys(EXT_LABELS));

  const DEFAULT_SETTINGS = {
    persistQueue: true,
    autoOpenQueue: true,
    format: 'image/webp',
    quality: 90
  };

  const DEFAULT_PRESETS = [
    { id: 'builtin-web', name: 'Web ready', format: 'image/webp', quality: 80, builtIn: true },
    { id: 'builtin-jpg', name: 'Share-friendly JPG', format: 'image/jpeg', quality: 85, builtIn: true },
    { id: 'builtin-png', name: 'Lossless PNG', format: 'image/png', quality: null, builtIn: true }
  ];

  const $ = (id) => document.getElementById(id);

  const dom = {
    html: document.documentElement,
    metaThemeColor: $('metaThemeColor'),
    app: $('app'),
    workspace: $('workspace'),
    railNav: $('railNav'),
    bottomNav: $('bottomNav'),
    topbar: document.querySelector('.topbar'),
    topbarCrumb: $('topbarCrumb'),
    queueTrigger: $('queueTrigger'),
    triggerCount: $('triggerCount'),
    triggerProgressFill: $('triggerProgressFill'),

    dropzone: $('dropzone'),
    dropTitle: $('dropTitle'),
    dropSub: $('dropSub'),
    fileInput: $('fileInput'),
    formatGroup: $('formatGroup'),
    formatBadge: $('formatBadge'),
    formatHelp: $('formatHelp'),
    qualityField: $('qualityField'),
    quality: $('quality'),
    qualityValue: $('qualityValue'),
    qualityHelp: $('qualityHelp'),
    quickPresets: $('quickPresets'),
    actionNote: $('actionNote'),

    drawerScrim: $('drawerScrim'),
    queueDrawer: $('queueDrawer'),
    drawerCount: $('drawerCount'),
    queueSearchWrap: $('queueSearchWrap'),
    queueSearch: $('queueSearch'),
    queueSearchBtn: $('queueSearchBtn'),
    drawerCloseBtn: $('drawerCloseBtn'),
    drawerBody: $('drawerBody'),
    drawerSearchNote: $('drawerSearchNote'),
    queueList: $('queueList'),
    drawerEmpty: $('drawerEmpty'),
    drawerSearchEmpty: $('drawerSearchEmpty'),
    drawerAddBtn: $('drawerAddBtn'),
    drawerClearSearchBtn: $('drawerClearSearchBtn'),
    drawerNote: $('drawerNote'),
    clearQueueBtn: $('clearQueueBtn'),
    clearQueueLabel: $('clearQueueLabel'),

    contextMenu: $('contextMenu'),

    inspectorFileList: $('inspectorFileList'),
    inspectorFilesEmpty: $('inspectorFilesEmpty'),
    inspectorCount: $('inspectorCount'),
    inspectorDetail: $('inspectorDetail'),

    presetForm: $('presetForm'),
    presetName: $('presetName'),
    presetFormError: $('presetFormError'),
    currentSetupText: $('currentSetupText'),
    presetSummary: $('presetSummary'),
    presetList: $('presetList'),

    settingsModal: $('settingsModal'),
    settingsCloseBtn: $('settingsCloseBtn'),
    settingsDoneBtn: $('settingsDoneBtn'),
    themeGroup: $('themeGroup'),
    togglePersist: $('togglePersist'),
    persistHelp: $('persistHelp'),
    toggleAutoOpen: $('toggleAutoOpen'),
    installBtn: $('installBtn'),
    installHelp: $('installHelp'),
    resetDataBtn: $('resetDataBtn'),
    resetDataLabel: $('resetDataLabel'),

    toast: $('toast'),

    tabNavs: [$('railNav'), $('bottomNav')],
    tabItems: Array.from(document.querySelectorAll('.tab-item')),
    views: Array.from(document.querySelectorAll('.view')),
    viewLinks: Array.from(document.querySelectorAll('[data-view-link]')),
    convertButtons: Array.from(document.querySelectorAll('[data-convert]')),
    formatButtons: Array.from(document.querySelectorAll('button[data-format]')),
    themeButtons: Array.from(document.querySelectorAll('button[data-theme]'))
  };

  const state = {
    jobs: new Map(),
    order: [],
    nextId: 1,
    format: 'image/webp',
    quality: 90,
    converting: false,
    run: null,
    view: 'convert',
    drawerOpen: false,
    selectedJobId: null,
    searchQuery: '',
    restoring: false,
    customPresets: [],
    settings: { ...DEFAULT_SETTINGS },
    theme: 'dark',
    contextJobId: null,
    contextTrigger: null,
    contextFrame: 0,
    installPrompt: null,
    installed: false,
    db: null,
    dbAvailable: false,
    persistTimer: null,
    dynamicHolds: []
  };

  let toastTimer = null;

  /* ---------- Small helpers ---------- */

  function icon(name, size = 16) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', `#icon-${name}`);
    svg.appendChild(use);
    return svg;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) {
      const value = bytes / 1024;
      return `${value < 10 ? value.toFixed(1) : Math.round(value)} KB`;
    }
    const value = bytes / (1024 * 1024);
    return `${value < 10 ? value.toFixed(2) : value.toFixed(1)} MB`;
  }

  function splitName(name) {
    const value = name || '';
    const index = value.lastIndexOf('.');
    if (index <= 0) return { base: value || 'image', ext: '' };
    return { base: value.slice(0, index) || 'image', ext: value.slice(index + 1).toLowerCase() };
  }

  function replaceExtension(name, ext) {
    return `${splitName(name).base}.${ext}`;
  }

  function sourceLabel(file) {
    const type = (file.type || '').toLowerCase();
    if (MIME_LABELS[type]) return MIME_LABELS[type];
    const ext = splitName(file.name || '').ext;
    return EXT_LABELS[ext] || 'Image';
  }

  function isSupportedImage(file) {
    const type = (file.type || '').toLowerCase();
    const ext = splitName(file.name || '').ext;
    return SUPPORTED_MIME.has(type) || SUPPORTED_EXT.has(ext);
  }

  function plural(count, singular, pluralForm) {
    return `${count} ${count === 1 ? singular : pluralForm}`;
  }

  function yieldToBrowser() {
    return new Promise((resolve) => window.setTimeout(resolve, 0));
  }

  function motionOK() {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function showToast(text) {
    dom.toast.textContent = text;
    dom.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => dom.toast.classList.remove('is-visible'), 3200);
  }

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

  /* ---------- Stored preferences and presets ---------- */

  function loadInitialState() {
    const rawSettings = readJSON(STORAGE.settings, null);
    const settings = { ...DEFAULT_SETTINGS };
    if (rawSettings && typeof rawSettings === 'object') {
      if (typeof rawSettings.persistQueue === 'boolean') settings.persistQueue = rawSettings.persistQueue;
      if (typeof rawSettings.autoOpenQueue === 'boolean') settings.autoOpenQueue = rawSettings.autoOpenQueue;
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

  /* ---------- Theme, tabs and views ---------- */

  function setTheme(theme, persist = true) {
    const next = THEME_ORDER.includes(theme) ? theme : 'dark';
    state.theme = next;
    dom.html.classList.add('theme-switching');
    dom.html.dataset.theme = next;

    dom.themeGroup.style.setProperty('--seg-index', String(THEME_ORDER.indexOf(next)));
    dom.themeButtons.forEach((button) => {
      const active = button.dataset.theme === next;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    dom.metaThemeColor.setAttribute('content', THEME_COLORS[next]);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => dom.html.classList.remove('theme-switching'));
    });

    if (persist) {
      try {
        window.localStorage.setItem(STORAGE.theme, next);
      } catch (error) {
        /* Theme still applies for this tab when storage is blocked. */
      }
    }
  }

  function setActiveTab(tab) {
    const index = TAB_ORDER.indexOf(tab);
    const safe = index >= 0 ? tab : 'convert';
    dom.tabNavs.forEach((nav) => {
      if (nav) nav.style.setProperty('--tab-index', String(Math.max(0, index)));
    });
    dom.tabItems.forEach((item) => {
      const active = item.dataset.tab === safe;
      item.classList.toggle('is-active', active);
      if (active) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
  }

  function switchView(view) {
    const next = VIEWS.includes(view) ? view : 'convert';
    state.view = next;
    dom.views.forEach((section) => {
      section.hidden = section.dataset.view !== next;
    });
    dom.topbarCrumb.textContent = VIEW_TITLES[next];
    setActiveTab(next);
    closeContextMenu(false);
    if (next === 'inspector') renderInspector();
    window.scrollTo(0, 0);
  }

  function focusVisibleTab(tab) {
    const matches = dom.tabItems.filter((item) => item.dataset.tab === tab && item.offsetParent !== null);
    if (matches.length) matches[0].focus({ preventScroll: true });
  }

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

  /* ---------- Hold to confirm (destructive actions only) ---------- */

  function bindHold(button, labelEl, idleLabel, onConfirm) {
    let holding = false;
    let timer = null;

    function reset() {
      holding = false;
      if (timer) {
        window.clearTimeout(timer);
        timer = null;
      }
      button.classList.remove('is-holding');
      if (labelEl) labelEl.textContent = idleLabel;
    }

    function start(event) {
      if (button.disabled || holding) return;
      if (event.type === 'pointerdown' && event.button !== 0) return;
      holding = true;
      button.classList.add('is-holding');
      if (labelEl) labelEl.textContent = 'Keep holding…';
      timer = window.setTimeout(() => {
        timer = null;
        if (!holding) return;
        holding = false;
        button.classList.remove('is-holding');
        if (labelEl) labelEl.textContent = idleLabel;
        onConfirm();
      }, HOLD_MS);
    }

    function cancel() {
      if (!holding) return;
      reset();
    }

    button.addEventListener('pointerdown', start);
    button.addEventListener('pointerup', cancel);
    button.addEventListener('pointercancel', cancel);
    button.addEventListener('pointerleave', cancel);
    button.addEventListener('blur', cancel);
    button.addEventListener('click', (event) => event.preventDefault());
    button.addEventListener('keydown', (event) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      if (event.repeat) return;
      start(event);
    });
    button.addEventListener('keyup', (event) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      cancel();
    });

    return reset;
  }

  function clearDynamicHolds() {
    state.dynamicHolds.forEach((reset) => reset());
    state.dynamicHolds = [];
  }

  /* ---------- Image conversion ---------- */

  async function decodeImage(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        return await createImageBitmap(file);
      } catch (error) {
        /* Fall back to an image element for files the browser can show but not bitmap-decode. */
      }
    }

    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('decode'));
      };
      image.src = url;
    });
  }

  async function convertImage(file, format, quality) {
    const meta = FORMATS[format];
    let decoded = null;
    let canvas = null;

    try {
      decoded = await decodeImage(file);
      const width = decoded.width || decoded.naturalWidth;
      const height = decoded.height || decoded.naturalHeight;
      if (!width || !height) throw new Error('empty');

      canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext('2d');
      if (!context) throw new Error('context');

      if (format === 'image/jpeg') {
        context.fillStyle = '#FFFFFF';
        context.fillRect(0, 0, width, height);
      }

      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(decoded, 0, 0, width, height);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error('encode'));
          },
          format,
          format === 'image/png' ? undefined : quality
        );
      });

      if (blob.type && blob.type !== format) throw new Error('format');

      return {
        blob,
        format,
        name: replaceExtension(file.name || 'image', meta.ext)
      };
    } finally {
      if (decoded && typeof decoded.close === 'function') decoded.close();
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
  }

  function describeError(error, format) {
    if (error && error.message === 'format') {
      return `This browser could not save ${FORMATS[format].label} files. Try PNG or JPG.`;
    }
    return 'Could not read this image. It may be damaged or use an unsupported variant.';
  }

  /* ---------- IndexedDB queue persistence ---------- */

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
  }

  /* ---------- Metadata readers (best-effort, from file headers) ---------- */

  const EXIF_NAMES = {
    0x010F: 'Camera make',
    0x0110: 'Camera model',
    0x0112: 'Orientation',
    0x0131: 'Software',
    0x0132: 'Modified',
    0x013B: 'Artist',
    0x8298: 'Copyright',
    0x829A: 'Exposure',
    0x829D: 'Aperture',
    0x8827: 'ISO',
    0x9003: 'Taken',
    0x920A: 'Focal length',
    0xA001: 'Color space'
  };

  const ORIENTATION_NAMES = {
    1: 'Normal',
    2: 'Mirrored horizontally',
    3: 'Rotated 180°',
    4: 'Mirrored vertically',
    5: 'Mirrored and rotated',
    6: 'Rotated 90° clockwise',
    7: 'Mirrored and rotated',
    8: 'Rotated 90° counter-clockwise'
  };

  const EMBED_TAG_NAMES = new Map([
    ['title', 'Title'],
    ['author', 'Author'],
    ['artist', 'Artist'],
    ['description', 'Description'],
    ['comment', 'Comment'],
    ['software', 'Software'],
    ['copyright', 'Copyright'],
    ['creation time', 'Created'],
    ['create date', 'Created'],
    ['datetime', 'Date']
  ]);

  function ascii(bytes, start, length) {
    let out = '';
    const end = Math.min(bytes.length, start + length);
    for (let i = Math.max(0, start); i < end; i += 1) out += String.fromCharCode(bytes[i]);
    return out;
  }

  function u16be(bytes, offset) {
    return ((bytes[offset] || 0) << 8) | (bytes[offset + 1] || 0);
  }

  function u16le(bytes, offset) {
    return (bytes[offset] || 0) | ((bytes[offset + 1] || 0) << 8);
  }

  function u32be(bytes, offset) {
    return (((bytes[offset] || 0) * 0x1000000) + (((bytes[offset + 1] || 0) << 16) | ((bytes[offset + 2] || 0) << 8) | (bytes[offset + 3] || 0))) >>> 0;
  }

  function u32le(bytes, offset) {
    return (((bytes[offset + 3] || 0) * 0x1000000) + (((bytes[offset + 2] || 0) << 16) | ((bytes[offset + 1] || 0) << 8) | (bytes[offset] || 0))) >>> 0;
  }

  function u24le(bytes, offset) {
    return (bytes[offset] || 0) | ((bytes[offset + 1] || 0) << 8) | ((bytes[offset + 2] || 0) << 16);
  }

  function decodeBytes(bytes, encoding = 'utf-8') {
    try {
      return new TextDecoder(encoding).decode(bytes);
    } catch (error) {
      return '';
    }
  }

  function cleanText(value, max = 96) {
    return String(value == null ? '' : value)
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max);
  }

  function trimNumber(value) {
    if (!Number.isFinite(value)) return '';
    if (Number.isInteger(value)) return String(value);
    return String(Number(value.toFixed(2)));
  }

  function addTag(tags, name, value, max = 12) {
    const cleanName = cleanText(name, 28);
    const cleanValue = cleanText(value, 96);
    if (!cleanName || !cleanValue) return;
    if (tags.some((tag) => tag.name === cleanName)) return;
    if (tags.length >= max) return;
    tags.push({ name: cleanName, value: cleanValue });
  }

  function formatExifValue(tag, value) {
    if (typeof value === 'string') return cleanText(value, 96);
    if (!Number.isFinite(value)) return '';
    if (tag === 0x0112) return ORIENTATION_NAMES[value] || String(value);
    if (tag === 0xA001) {
      if (value === 1) return 'sRGB';
      if (value === 65535) return 'Uncalibrated';
      return `Color space ${value}`;
    }
    if (tag === 0x829A) {
      if (value > 0 && value < 1) return `1/${Math.round(1 / value)} s`;
      return `${trimNumber(value)} s`;
    }
    if (tag === 0x829D) return `f/${trimNumber(value)}`;
    if (tag === 0x920A) return `${trimNumber(value)} mm`;
    if (tag === 0x8827) return String(Math.round(value));
    return trimNumber(value);
  }

  function readTiffEntry(view, bytes, tiffStart, entry, tag, type, count, little) {
    const sizes = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
    const unit = sizes[type] || 1;
    const total = unit * count;
    const valueOffset = total <= 4 ? entry + 8 : tiffStart + view.getUint32(entry + 8, little);
    if (valueOffset < 0 || valueOffset + total > view.byteLength) return null;

    if (type === 2) {
      const length = Math.min(count, 256);
      let end = valueOffset;
      while (end < valueOffset + length && bytes[end] !== 0) end += 1;
      return decodeBytes(bytes.subarray(valueOffset, end)).trim();
    }
    if (type === 3) return view.getUint16(valueOffset, little);
    if (type === 4) return view.getUint32(valueOffset, little);
    if (type === 5 || type === 10) {
      const numerator = type === 5 ? view.getUint32(valueOffset, little) : view.getInt32(valueOffset, little);
      const denominator = type === 5 ? view.getUint32(valueOffset + 4, little) : view.getInt32(valueOffset + 4, little);
      if (!denominator) return null;
      return numerator / denominator;
    }
    return null;
  }

  function parseTiff(bytes, tiffStart) {
    const tags = [];
    try {
      if (tiffStart + 8 > bytes.length) return tags;
      const marker = ascii(bytes, tiffStart, 2);
      if (marker !== 'II' && marker !== 'MM') return tags;
      const little = marker === 'II';
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      if (view.getUint16(tiffStart + 2, little) !== 42) return tags;
      const firstIfd = view.getUint32(tiffStart + 4, little);
      const seen = new Set();

      function readIfd(relativeOffset, depth) {
        if (depth > 1) return;
        const abs = tiffStart + relativeOffset;
        if (abs < 0 || abs + 2 > view.byteLength) return;
        const count = Math.min(view.getUint16(abs, little), 128);
        for (let i = 0; i < count; i += 1) {
          const entry = abs + 2 + i * 12;
          if (entry + 12 > view.byteLength) break;
          const tag = view.getUint16(entry, little);
          const type = view.getUint16(entry + 2, little);
          const num = view.getUint32(entry + 4, little);

          if (tag === 0x8769 && depth === 0 && type === 4) {
            readIfd(view.getUint32(entry + 8, little), 1);
            continue;
          }

          const name = EXIF_NAMES[tag];
          if (!name || seen.has(tag)) continue;
          const raw = readTiffEntry(view, bytes, tiffStart, entry, tag, type, num, little);
          const value = formatExifValue(tag, raw);
          if (!value) continue;
          seen.add(tag);
          addTag(tags, name, value, 12);
        }
      }

      readIfd(firstIfd, 0);
    } catch (error) {
      /* A damaged or unusual EXIF block is skipped. */
    }
    return tags;
  }

  function parsePng(bytes) {
    if (bytes.length < 33) return null;
    let offset = 8;
    let width = 0;
    let height = 0;
    let bitDepth = 0;
    let colorType = -1;
    let cicp = null;
    const tags = [];

    while (offset + 12 <= bytes.length) {
      const length = u32be(bytes, offset);
      const type = ascii(bytes, offset + 4, 4);
      const start = offset + 8;
      if (start + length + 4 > bytes.length) break;

      if (type === 'IHDR' && length >= 13) {
        width = u32be(bytes, start);
        height = u32be(bytes, start + 4);
        bitDepth = bytes[start + 8];
        colorType = bytes[start + 9];
      } else if (type === 'cICP' && length >= 4) {
        cicp = { primaries: bytes[start], transfer: bytes[start + 1], matrix: bytes[start + 2], fullRange: bytes[start + 3] };
      } else if (type === 'tEXt' || type === 'iTXt') {
        const data = bytes.subarray(start, start + length);
        const zero = data.indexOf(0);
        if (zero > 0) {
          const keyword = decodeBytes(data.subarray(0, zero), 'latin1').toLowerCase();
          const display = EMBED_TAG_NAMES.get(keyword);
          if (display) {
            let textStart = zero + 1;
            if (type === 'iTXt') {
              const compressed = data[zero + 1] === 1;
              if (compressed) textStart = -1;
              else {
                let cursor = zero + 3;
                const languageEnd = data.indexOf(0, cursor);
                if (languageEnd < 0) textStart = -1;
                else {
                  const translatedEnd = data.indexOf(0, languageEnd + 1);
                  textStart = translatedEnd < 0 ? -1 : translatedEnd + 1;
                }
              }
            }
            if (textStart >= 0 && textStart < data.length) {
              addTag(tags, display, decodeBytes(data.subarray(textStart), 'utf-8'), 10);
            }
          }
        }
      } else if (type === 'IEND') {
        break;
      }

      offset = start + length + 4;
    }

    if (!width || !height) return null;

    const colorNames = { 0: 'Gray', 2: 'RGB', 3: 'Indexed', 4: 'Gray + alpha', 6: 'RGBA' };
    const colorName = colorNames[colorType] || 'Color';
    let hdrValue = 'SDR';
    let hdrNote = 'Standard dynamic range';
    if (cicp && (cicp.transfer === 16 || cicp.transfer === 18)) {
      hdrValue = cicp.transfer === 16 ? 'HDR · PQ' : 'HDR · HLG';
      hdrNote = `cICP ${cicp.transfer === 16 ? 'PQ' : 'HLG'} transfer${bitDepth === 16 ? ', 16-bit' : ''}`;
    } else if (bitDepth === 16) {
      hdrValue = 'Extended range';
      hdrNote = '16-bit PNG. HDR depends on the embedded color profile.';
    }

    return {
      codec: 'PNG',
      codecNote: `${bitDepth}-bit ${colorName}`,
      width,
      height,
      hdrValue,
      hdrNote,
      durationMs: null,
      tags
    };
  }

  function parseJpeg(bytes) {
    if (bytes.length < 4) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 2;
    let width = 0;
    let height = 0;
    let precision = 0;
    let components = 0;
    let frameName = '';
    let gainMap = false;
    let tags = [];

    while (offset + 4 <= bytes.length) {
      if (bytes[offset] !== 0xFF) {
        offset += 1;
        continue;
      }
      let marker = bytes[offset + 1];
      while (marker === 0xFF && offset + 3 < bytes.length) {
        offset += 1;
        marker = bytes[offset + 1];
      }
      if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) {
        offset += 2;
        continue;
      }
      if (marker === 0xD9 || marker === 0xDA) break;
      if (offset + 4 > bytes.length) break;
      const length = u16be(bytes, offset + 2);
      if (length < 2 || offset + 2 + length > bytes.length) break;
      const start = offset + 4;
      const segmentLength = length - 2;

      if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC && segmentLength >= 6) {
        precision = bytes[start];
        height = u16be(bytes, start + 1);
        width = u16be(bytes, start + 3);
        components = bytes[start + 5];
        const names = { 0xC0: 'Baseline', 0xC1: 'Extended sequential', 0xC2: 'Progressive', 0xC3: 'Lossless', 0xC5: 'Differential sequential', 0xC6: 'Differential progressive', 0xC7: 'Differential lossless', 0xC9: 'Arithmetic', 0xCA: 'Arithmetic progressive', 0xCB: 'Arithmetic lossless' };
        frameName = names[marker] || 'JPEG';
      } else if (marker === 0xE1 && segmentLength >= 6) {
        const header = ascii(bytes, start, 6);
        if (isExifHeader(bytes, start) || header === 'Exif\u0000\u0000') {
          if (!tags.length) tags = parseTiff(bytes, start + 6);
        } else {
          const xmp = ascii(bytes, start, Math.min(segmentLength, 4096));
          if (/hdr-gain-map|21496/i.test(xmp)) gainMap = true;
        }
      }

      offset += 2 + length;
    }

    if (!width || !height) return null;

    let hdrValue = 'SDR';
    let hdrNote = 'Standard dynamic range';
    if (gainMap) {
      hdrValue = 'HDR gain map';
      hdrNote = 'Contains an HDR gain map';
    } else if (precision > 8) {
      hdrValue = 'High bit depth';
      hdrNote = `${precision}-bit JPEG. HDR depends on the color profile.`;
    }

    return {
      codec: 'JPG',
      codecNote: `${frameName}${precision ? ` · ${precision}-bit` : ''}${components ? ` · ${components} ch` : ''}`,
      width,
      height,
      hdrValue,
      hdrNote,
      durationMs: null,
      tags
    };
  }

  function isExifHeader(bytes, start) {
    return bytes[start] === 0x45 && bytes[start + 1] === 0x78 && bytes[start + 2] === 0x69
      && bytes[start + 3] === 0x66 && bytes[start + 4] === 0 && bytes[start + 5] === 0;
  }

  function parseWebp(bytes) {
    if (bytes.length < 30) return null;
    let offset = 12;
    let width = 0;
    let height = 0;
    let lossless = false;
    let animated = false;
    let frameCount = 0;
    let durationMs = 0;
    let tags = [];

    while (offset + 8 <= bytes.length) {
      const fourcc = ascii(bytes, offset, 4);
      const size = u32le(bytes, offset + 4);
      const start = offset + 8;
      if (start + size > bytes.length) break;

      if (fourcc === 'VP8X' && size >= 10) {
        const flags = bytes[start];
        animated = Boolean(flags & 0x02);
        width = 1 + u24le(bytes, start + 4);
        height = 1 + u24le(bytes, start + 7);
      } else if (fourcc === 'VP8 ' && size >= 10 && !width) {
        if (bytes[start + 3] === 0x9D && bytes[start + 4] === 0x01 && bytes[start + 5] === 0x2A) {
          width = u16le(bytes, start + 6) & 0x3FFF;
          height = u16le(bytes, start + 8) & 0x3FFF;
        }
      } else if (fourcc === 'VP8L' && size >= 5) {
        lossless = true;
        if (!width && bytes[start] === 0x2F) {
          const bits = u32le(bytes, start + 1);
          width = (bits & 0x3FFF) + 1;
          height = ((bits >>> 14) & 0x3FFF) + 1;
        }
      } else if (fourcc === 'ANMF' && size >= 16) {
        frameCount += 1;
        durationMs += u24le(bytes, start + 12);
      } else if (fourcc === 'EXIF' && size >= 8) {
        const tiffStart = start + (isExifHeader(bytes, start) ? 6 : 0);
        if (!tags.length) tags = parseTiff(bytes, tiffStart);
      }

      offset = start + size + (size % 2);
    }

    if (!width || !height) return null;

    if (animated && frameCount === 0) frameCount = 1;
    let codecNote = lossless ? 'Lossless' : 'Lossy';
    if (animated) codecNote = `Animated · ${plural(frameCount, 'frame', 'frames')}`;

    return {
      codec: 'WebP',
      codecNote,
      width,
      height,
      hdrValue: 'SDR',
      hdrNote: 'Standard dynamic range',
      durationMs: animated && durationMs > 0 ? durationMs : null,
      tags
    };
  }

  function parseGif(bytes) {
    if (bytes.length < 14) return null;
    const width = u16le(bytes, 6);
    const height = u16le(bytes, 8);
    if (!width || !height) return null;
    const packed = bytes[10];
    let pos = 13;
    if (packed & 0x80) pos += 3 * (1 << ((packed & 0x07) + 1));

    let frames = 0;
    let durationMs = 0;
    let pendingDelay = 0;
    const tags = [];

    function skipSubBlocks(start) {
      let p = start;
      while (p < bytes.length && bytes[p] !== 0) {
        const size = bytes[p];
        if (size === 0 || p + 1 + size > bytes.length) return -1;
        p += 1 + size;
      }
      return p < bytes.length ? p + 1 : -1;
    }

    while (pos < bytes.length) {
      const block = bytes[pos];
      if (block === 0x3B) break;
      if (block === 0x21) {
        if (pos + 2 > bytes.length) break;
        const label = bytes[pos + 1];
        if (label === 0xF9 && bytes[pos + 2] === 4 && pos + 7 <= bytes.length) {
          pendingDelay = u16le(bytes, pos + 4) * 10;
        } else if (label === 0xFE) {
          let text = '';
          let p = pos + 2;
          while (p < bytes.length && bytes[p] !== 0 && text.length < 300) {
            const size = bytes[p];
            if (p + 1 + size > bytes.length) break;
            text += decodeBytes(bytes.subarray(p + 1, p + 1 + size));
            p += 1 + size;
          }
          if (text.trim()) addTag(tags, 'Comment', text, 10);
        }
        const next = skipSubBlocks(pos + 2);
        if (next < 0) break;
        pos = next;
      } else if (block === 0x2C) {
        if (pos + 10 > bytes.length) break;
        frames += 1;
        durationMs += pendingDelay;
        pendingDelay = 0;
        const imagePacked = bytes[pos + 9];
        pos += 10;
        if (imagePacked & 0x80) pos += 3 * (1 << ((imagePacked & 0x07) + 1));
        pos += 1;
        const next = skipSubBlocks(pos);
        if (next < 0) break;
        pos = next;
      } else {
        break;
      }
    }

    if (frames === 0) frames = 1;
    return {
      codec: 'GIF',
      codecNote: frames > 1 ? `Animated · ${plural(frames, 'frame', 'frames')}` : 'Still image',
      width,
      height,
      hdrValue: 'SDR',
      hdrNote: 'Standard dynamic range',
      durationMs: frames > 1 && durationMs > 0 ? durationMs : null,
      tags
    };
  }

  function parseBmp(bytes) {
    if (bytes.length < 30) return null;
    const dibSize = u32le(bytes, 14);
    let width = 0;
    let height = 0;
    let bitCount = 0;
    if (dibSize === 12) {
      width = u16le(bytes, 18);
      height = u16le(bytes, 20);
      bitCount = Math.round(u16le(bytes, 24) / 3) * 8;
    } else if (dibSize >= 40) {
      width = u32le(bytes, 18) | 0;
      height = (u32le(bytes, 22) | 0);
      bitCount = u16le(bytes, 28);
    }
    if (!width || !height) return null;
    return {
      codec: 'BMP',
      codecNote: bitCount ? `${bitCount}-bit` : 'Bitmap',
      width: Math.abs(width),
      height: Math.abs(height),
      hdrValue: 'SDR',
      hdrNote: 'Standard dynamic range',
      durationMs: null,
      tags: []
    };
  }

  function parseIsoBmff(bytes) {
    const info = { width: 0, height: 0, bitDepth: 0, transfer: null, gainMap: false };
    const brandSize = u32be(bytes, 0);
    const major = ascii(bytes, 8, 4);
    const brands = [major];
    for (let p = 16; p + 4 <= Math.min(brandSize, 64, bytes.length); p += 4) brands.push(ascii(bytes, p, 4));
    const containers = new Set(['meta', 'iprp', 'ipco', 'moov', 'trak', 'mdia', 'minf', 'stbl']);

    function walk(start, end, depth) {
      let pos = start;
      while (pos + 8 <= end && depth < 8) {
        let size = u32be(bytes, pos);
        const type = ascii(bytes, pos + 4, 4);
        let header = 8;
        if (size === 1) {
          if (pos + 16 > end) break;
          size = u32be(bytes, pos + 8) * 4294967296 + u32be(bytes, pos + 12);
          header = 16;
        } else if (size === 0) {
          size = end - pos;
        }
        if (size < header || pos + size > end) break;
        const dataStart = pos + header;
        const boxEnd = pos + size;

        if (type === 'ispe' && size >= 20) {
          const width = u32be(bytes, dataStart + 4);
          const height = u32be(bytes, dataStart + 8);
          if (width && height && !info.width) {
            info.width = width;
            info.height = height;
          }
        } else if (type === 'pixi' && size >= 16) {
          const channels = bytes[dataStart + 4];
          if (channels > 0 && channels <= 16 && dataStart + 5 + channels <= boxEnd) {
            let bits = 0;
            for (let i = 0; i < channels; i += 1) bits = Math.max(bits, bytes[dataStart + 5 + i]);
            info.bitDepth = Math.max(info.bitDepth, bits);
          }
        } else if (type === 'colr' && size >= 15 && ascii(bytes, dataStart, 4) === 'nclx') {
          info.transfer = u16be(bytes, dataStart + 6);
        } else if (type === 'auxC') {
          const urn = ascii(bytes, dataStart + 4, Math.min(96, size - 4)).toLowerCase();
          if (/gainmap|tmap|hdr/.test(urn)) info.gainMap = true;
        } else if (containers.has(type)) {
          const childStart = pos + header + (type === 'meta' ? 4 : 0);
          if (childStart < boxEnd) walk(childStart, boxEnd, depth + 1);
        }
        pos = boxEnd;
      }
    }

    walk(0, bytes.length, 0);

    let codec = 'AVIF';
    if (brands.some((brand) => /^hei[cx]$|^hev[xm]$|^mif1$/.test(brand)) && !brands.includes('avif')) codec = 'HEIF';

    let hdrValue = 'SDR';
    let hdrNote = 'Standard dynamic range';
    if (info.transfer === 16) {
      hdrValue = 'HDR · PQ';
      hdrNote = `PQ transfer${info.bitDepth ? `, ${info.bitDepth}-bit` : ''}`;
    } else if (info.transfer === 18) {
      hdrValue = 'HDR · HLG';
      hdrNote = `HLG transfer${info.bitDepth ? `, ${info.bitDepth}-bit` : ''}`;
    } else if (info.gainMap) {
      hdrValue = 'HDR gain map';
      hdrNote = 'Contains a gain map image';
    } else if (info.bitDepth >= 10) {
      hdrValue = 'High bit depth';
      hdrNote = `${info.bitDepth}-bit. HDR depends on the color box.`;
    }

    return {
      codec: 'AVIF',
      codecNote: `${info.bitDepth ? `${info.bitDepth}-bit` : 'ISO BMFF image'}${codec === 'HEIF' ? ' · HEIF brand' : ''}`,
      width: info.width,
      height: info.height,
      hdrValue,
      hdrNote,
      durationMs: null,
      tags: []
    };
  }

  function parseImageHeaders(bytes, file) {
    if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
      return parsePng(bytes);
    }
    if (bytes.length >= 3 && bytes[0] === 0xFF && bytes[1] === 0xD8) return parseJpeg(bytes);
    if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return parseWebp(bytes);
    if (bytes.length >= 6 && (ascii(bytes, 0, 6) === 'GIF87a' || ascii(bytes, 0, 6) === 'GIF89a')) return parseGif(bytes);
    if (bytes.length >= 2 && ascii(bytes, 0, 2) === 'BM') return parseBmp(bytes);
    if (bytes.length >= 12 && ascii(bytes, 4, 4) === 'ftyp') return parseIsoBmff(bytes);
    return null;
  }

  function fallbackMetadata(file) {
    return {
      codec: sourceLabel(file),
      codecNote: 'Header not recognized',
      width: 0,
      height: 0,
      hdrValue: 'Unknown',
      hdrNote: 'Could not read color information.',
      durationMs: null,
      tags: []
    };
  }

  async function inspectFile(file) {
    let parsed = null;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      parsed = parseImageHeaders(bytes, file);
    } catch (error) {
      parsed = null;
    }
    if (!parsed) parsed = fallbackMetadata(file);

    let width = parsed.width || 0;
    let height = parsed.height || 0;
    if (!width || !height) {
      try {
        const decoded = await decodeImage(file);
        width = decoded.width || decoded.naturalWidth || 0;
        height = decoded.height || decoded.naturalHeight || 0;
        if (typeof decoded.close === 'function') decoded.close();
      } catch (error) {
        /* Dimensions stay unknown when the image cannot be decoded. */
      }
    }

    const bitrateBps = parsed.durationMs && parsed.durationMs > 0
      ? Math.round((file.size * 8) / (parsed.durationMs / 1000))
      : null;

    return {
      codec: parsed.codec,
      codecNote: parsed.codecNote || '',
      width: width || null,
      height: height || null,
      hdrValue: parsed.hdrValue || 'Unknown',
      hdrNote: parsed.hdrNote || '',
      durationMs: parsed.durationMs || null,
      bitrateBps,
      tags: (parsed.tags || []).slice(0, 10)
    };
  }

  function startInspection(job) {
    if (!job) return;
    const token = Symbol('inspect');
    job.inspectToken = token;
    job.metaStatus = 'loading';
    job.metaError = null;

    inspectFile(job.file)
      .then((meta) => {
        if (!state.jobs.has(job.id) || job.inspectToken !== token) return;
        job.meta = meta;
        job.metaStatus = 'ready';
        updateMetaUI(job);
      })
      .catch(() => {
        if (!state.jobs.has(job.id) || job.inspectToken !== token) return;
        job.metaStatus = 'error';
        job.metaError = 'Could not read metadata for this file.';
        updateMetaUI(job);
      });
  }

  /* ---------- Queue, cards and conversion buttons ---------- */

  function statusLabel(job) {
    if (job.status === 'converting') return 'Converting';
    if (job.status === 'done') return 'Done';
    if (job.status === 'error') return 'Failed';
    return 'Queued';
  }

  function statusPill(job) {
    const pill = document.createElement('span');
    pill.className = `status-pill status--${job.status}`;
    if (job.status === 'done') pill.append(icon('check', 12), document.createTextNode('Done'));
    else if (job.status === 'error') pill.append(icon('alert', 12), document.createTextNode('Failed'));
    else pill.textContent = statusLabel(job);
    return pill;
  }

  function setDimsContent(el, job) {
    if (!el) return;
    el.replaceChildren();
    if (job.metaStatus === 'loading' || job.metaStatus === 'idle') {
      const sk = document.createElement('span');
      sk.className = 'skeleton sk-inline';
      sk.setAttribute('aria-hidden', 'true');
      el.append(sk);
      return;
    }
    if (job.meta && job.meta.width && job.meta.height) {
      el.textContent = `${job.meta.width}×${job.meta.height}`;
    } else {
      el.textContent = '—';
    }
  }

  function makeThumb(job, wrapClass, imgClass, fallbackClass, iconSize, skeletonClass) {
    const wrap = document.createElement('span');
    wrap.className = wrapClass;
    if (job.thumbLoaded) wrap.classList.add('is-loaded');

    if (job.thumbFailed) {
      const fallback = document.createElement('span');
      fallback.className = fallbackClass;
      fallback.append(icon('image', iconSize));
      wrap.append(fallback);
      return wrap;
    }

    const img = document.createElement('img');
    img.className = `${imgClass}${job.thumbLoaded ? ' is-loaded' : ''}`;
    img.src = job.thumbUrl;
    img.alt = '';
    img.draggable = false;

    if (job.thumbLoaded) {
      wrap.append(img);
      return wrap;
    }

    const skeleton = document.createElement('span');
    skeleton.className = `skeleton ${skeletonClass}`;
    skeleton.setAttribute('aria-hidden', 'true');

    img.addEventListener('load', () => {
      job.thumbLoaded = true;
      wrap.classList.add('is-loaded');
      img.classList.add('is-loaded');
    }, { once: true });

    img.addEventListener('error', () => {
      job.thumbFailed = true;
      wrap.classList.remove('is-loaded');
      wrap.replaceChildren();
      const fallback = document.createElement('span');
      fallback.className = fallbackClass;
      fallback.append(icon('image', iconSize));
      wrap.append(fallback);
    }, { once: true });

    wrap.append(skeleton, img);
    return wrap;
  }

  function sizeChangeNote(sourceSize, outputSize) {
    if (!sourceSize) return 'same size';
    const diff = Math.round((1 - outputSize / sourceSize) * 100);
    if (diff >= 1) return `${diff}% smaller`;
    if (diff <= -1) return `${Math.abs(diff)}% larger`;
    return 'same size';
  }

  function buildQueueCard(job) {
    const card = document.createElement('article');
    card.className = 'q-card';
    card.dataset.cardId = String(job.id);

    const top = document.createElement('div');
    top.className = 'q-card-top';
    top.append(makeThumb(job, 'q-thumb-wrap', 'q-thumb', 'q-thumb-fallback', 21, 'q-thumb-skeleton'));

    const main = document.createElement('div');
    main.className = 'q-main';

    const nameRow = document.createElement('div');
    nameRow.className = 'q-name-row';
    const name = document.createElement('p');
    name.className = 'q-name';
    name.textContent = job.file.name;
    name.title = job.file.name;
    const menu = document.createElement('button');
    menu.type = 'button';
    menu.className = 'icon-btn q-menu-btn';
    menu.dataset.menu = String(job.id);
    menu.setAttribute('aria-haspopup', 'menu');
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-label', `Actions for ${job.file.name}`);
    menu.title = 'File actions';
    menu.append(icon('more', 17));
    nameRow.append(name, menu);

    const subRow = document.createElement('div');
    subRow.className = 'q-sub-row';
    subRow.append(statusPill(job));

    const meta = document.createElement('span');
    meta.className = 'q-meta';
    const dims = document.createElement('span');
    dims.className = 'q-dims';
    dims.dataset.dims = String(job.id);
    setDimsContent(dims, job);
    const targetLabel = job.status === 'done' && job.output ? FORMATS[job.output.format].label : FORMATS[state.format].label;
    meta.append(
      document.createTextNode(`${sourceLabel(job.file)} · `),
      dims,
      document.createTextNode(` · ${formatBytes(job.file.size)} → ${targetLabel}`)
    );
    subRow.append(meta);
    main.append(nameRow, subRow);
    top.append(main);
    card.append(top);

    if (job.status === 'done' && job.output) {
      const foot = document.createElement('div');
      foot.className = 'q-card-foot';
      const result = document.createElement('p');
      result.className = 'q-result';
      result.textContent = `${FORMATS[job.output.format].label} · ${formatBytes(job.output.blob.size)} · ${sizeChangeNote(job.file.size, job.output.blob.size)}`;
      const download = document.createElement('a');
      download.className = 'btn btn--small btn--primary q-download';
      download.href = job.output.url;
      download.download = job.output.name;
      download.title = `Download ${job.output.name}`;
      download.append(icon('download', 14), document.createTextNode('Download'));
      foot.append(result, download);
      card.append(foot);
    } else if (job.status === 'error') {
      const foot = document.createElement('div');
      foot.className = 'q-card-foot';
      const result = document.createElement('p');
      result.className = 'q-result q-result--error';
      result.append(icon('alert', 14), document.createTextNode(job.error || 'Could not convert this file.'));
      foot.append(result);
      card.append(foot);
    }

    return card;
  }

  function buildSkeletonCard() {
    const card = document.createElement('article');
    card.className = 'q-card q-card--skeleton';
    card.setAttribute('aria-hidden', 'true');

    const top = document.createElement('div');
    top.className = 'q-card-top';
    const thumb = document.createElement('span');
    thumb.className = 'q-thumb-wrap';
    const thumbSkeleton = document.createElement('span');
    thumbSkeleton.className = 'skeleton q-thumb-skeleton';
    thumb.append(thumbSkeleton);

    const main = document.createElement('div');
    main.className = 'q-main';
    const line = document.createElement('span');
    line.className = 'skeleton q-line';
    line.style.width = '72%';
    const shortLine = document.createElement('span');
    shortLine.className = 'skeleton q-line q-line--short';
    main.append(line, shortLine);
    top.append(thumb, main);
    card.append(top);
    return card;
  }

  function jobMatchesQuery(job, query) {
    const parts = [
      job.file.name,
      sourceLabel(job.file),
      statusLabel(job),
      FORMATS[state.format].label,
      job.error || ''
    ];
    if (job.output) parts.push(FORMATS[job.output.format].label, job.output.name);
    if (job.meta) {
      parts.push(job.meta.codec, job.meta.hdrValue);
      if (job.meta.width && job.meta.height) parts.push(`${job.meta.width}x${job.meta.height}`);
      (job.meta.tags || []).forEach((tag) => parts.push(tag.name, tag.value));
    }
    return parts.join(' ').toLowerCase().includes(query);
  }

  function updateQueueViews() {
    const jobs = state.order.map((id) => state.jobs.get(id)).filter(Boolean);
    const count = jobs.length;
    const doneCount = jobs.filter((job) => job.status === 'done').length;
    const errorCount = jobs.filter((job) => job.status === 'error').length;
    const pendingCount = jobs.filter((job) => job.status === 'queued' || job.status === 'error').length;

    dom.drawerCount.textContent = String(count);
    dom.triggerCount.textContent = String(count);

    const fragment = document.createDocumentFragment();
    if (state.restoring) {
      fragment.append(buildSkeletonCard(), buildSkeletonCard());
    } else {
      jobs.forEach((job) => fragment.append(buildQueueCard(job)));
    }
    dom.queueList.replaceChildren(fragment);
    applySearchFilter();

    dom.clearQueueBtn.hidden = count === 0;
    dom.clearQueueBtn.disabled = state.converting;

    dom.queueTrigger.classList.toggle('is-busy', Boolean(state.converting && state.run));
    dom.queueTrigger.setAttribute(
      'aria-label',
      state.converting && state.run
        ? `Open queue, converting ${Math.min(state.run.finished + 1, state.run.total)} of ${state.run.total}`
        : `Open queue, ${plural(count, 'file', 'files')}`
    );
    dom.triggerProgressFill.style.width = state.converting && state.run
      ? `${(state.run.finished / state.run.total) * 100}%`
      : '0%';

    updateConvertButtons({ count, doneCount, errorCount, pendingCount });
  }

  function applySearchFilter() {
    const query = state.searchQuery.trim().toLowerCase();
    const cards = Array.from(dom.queueList.querySelectorAll('.q-card[data-card-id]'));
    const total = state.order.length;
    let visible = 0;

    cards.forEach((card) => {
      const job = state.jobs.get(Number(card.dataset.cardId));
      const show = !query || Boolean(job && jobMatchesQuery(job, query));
      card.hidden = !show;
      if (show) visible += 1;
    });

    const restoring = state.restoring;
    const listEmpty = !restoring && total === 0;
    const searchEmpty = !restoring && total > 0 && Boolean(query) && visible === 0;
    dom.queueList.hidden = restoring ? false : (listEmpty || searchEmpty);
    dom.drawerEmpty.hidden = !listEmpty;
    dom.drawerSearchEmpty.hidden = !searchEmpty;
    dom.drawerSearchNote.hidden = !(query && total > 0 && !restoring);
    dom.drawerSearchNote.textContent = query && total > 0
      ? `Showing ${visible} of ${plural(total, 'file', 'files')} for “${state.searchQuery.trim()}”.`
      : '';
  }

  function updateConvertButtons({ count, doneCount, errorCount, pendingCount }) {
    let label = 'Convert images';
    let disabled = false;
    let converting = false;
    let done = false;
    let iconName = 'arrow-right';
    let progress = 0;
    let convertNote = 'Add images to get started.';
    let drawerNote = 'Add images to start.';

    if (state.converting && state.run) {
      converting = true;
      const current = Math.min(state.run.finished + 1, state.run.total);
      progress = (state.run.finished / state.run.total) * 100;
      label = `Converting ${current} of ${state.run.total}`;
      convertNote = `Working on file ${current} of ${state.run.total}. Keep this tab open.`;
      drawerNote = `Working on file ${current} of ${state.run.total}.`;
    } else if (count === 0) {
      disabled = true;
      label = 'Convert images';
    } else if (pendingCount === 0) {
      disabled = true;
      done = true;
      iconName = 'check';
      label = `All ${count} converted`;
      convertNote = 'Done. Download each file before you close this tab.';
      drawerNote = 'Done. Download each file before closing.';
    } else if (errorCount > 0 && pendingCount === errorCount) {
      label = `Retry ${plural(errorCount, 'failed file', 'failed files')}`;
      convertNote = doneCount === 0
        ? 'Could not convert the files in the queue. Try another format or remove them.'
        : `${doneCount} converted, ${errorCount} failed. Download finished files or retry the rest.`;
      drawerNote = doneCount === 0
        ? 'Conversion failed. Try another format or remove the files.'
        : `${doneCount} converted, ${errorCount} failed. Download or retry.`;
    } else {
      label = `Convert ${plural(pendingCount, 'image', 'images')}`;
      if (doneCount > 0) {
        convertNote = `${doneCount} converted, ${pendingCount} waiting${errorCount ? `, ${errorCount} failed` : ''}.`;
        drawerNote = `${doneCount} done, ${pendingCount} waiting${errorCount ? `, ${errorCount} failed` : ''}.`;
      } else {
        convertNote = `${plural(count, 'image', 'images')} in queue. Press Convert when you are ready.`;
        drawerNote = `${plural(count, 'image', 'images')} ready to convert.`;
      }
    }

    dom.convertButtons.forEach((button) => {
      button.disabled = disabled;
      button.classList.toggle('is-converting', converting);
      button.classList.toggle('is-done', done);
      button.setAttribute('aria-busy', String(converting));
      button.setAttribute('aria-disabled', converting ? 'true' : 'false');
      button.style.setProperty('--progress', `${progress}%`);
      const labelEl = button.querySelector('[data-convert-label]');
      if (labelEl) labelEl.textContent = label;
      const iconEl = button.querySelector('[data-convert-icon]');
      if (iconEl) iconEl.setAttribute('href', `#icon-${iconName}`);
    });

    dom.actionNote.textContent = convertNote;
    dom.drawerNote.textContent = drawerNote;
  }

  function syncControls() {
    const format = FORMATS[state.format];
    const formatIndex = FORMAT_ORDER.indexOf(state.format);
    const isPng = state.format === 'image/png';

    dom.formatGroup.style.setProperty('--seg-index', String(formatIndex));
    dom.formatButtons.forEach((button) => {
      const active = button.dataset.format === state.format;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', String(active));
      button.tabIndex = active ? 0 : -1;
      button.disabled = state.converting;
    });

    dom.formatBadge.textContent = format.badge;
    dom.formatHelp.textContent = format.help;

    dom.quality.disabled = state.converting || isPng;
    dom.qualityField.classList.toggle('is-disabled', isPng);
    dom.qualityValue.textContent = isPng ? 'Lossless' : `${state.quality}%`;
    dom.quality.style.setProperty('--range-progress', isPng ? '100%' : `${((state.quality - 40) / 60) * 100}%`);

    if (isPng) {
      dom.quality.setAttribute('aria-valuetext', 'Lossless');
      dom.qualityHelp.textContent = 'PNG is lossless, so the quality slider is off. Every pixel is kept.';
    } else {
      dom.quality.removeAttribute('aria-valuetext');
      dom.qualityHelp.textContent = 'Lower values make smaller files. Higher values keep more detail.';
    }

    dom.dropzone.disabled = state.converting;
    dom.dropTitle.textContent = state.converting ? 'Converting images…' : 'Drop images here';
    dom.dropSub.textContent = state.converting
      ? 'You can keep browsing. Conversion continues in the background.'
      : 'or pick them from your device. Nothing is uploaded.';

    dom.currentSetupText.textContent = `Current setup: ${format.label} · ${isPng ? 'Lossless' : `Quality ${state.quality}%`}`;
  }

  function updateMetaUI(job) {
    document.querySelectorAll(`[data-card-id="${job.id}"] [data-dims]`).forEach((el) => setDimsContent(el, job));
    if (state.searchQuery.trim()) applySearchFilter();
    if (state.view === 'inspector' && state.selectedJobId === job.id) renderInspector();
  }

  /* ---------- Inspector view ---------- */

  function formatBitrate(bps) {
    if (bps >= 1000000) return `${(bps / 1000000).toFixed(2)} Mbps`;
    if (bps >= 1000) return `${Math.round(bps / 1000)} kbps`;
    return `${Math.round(bps)} bps`;
  }

  function formatDuration(ms) {
    if (ms >= 1000) return `${trimNumber(ms / 1000)} s`;
    return `${Math.round(ms)} ms`;
  }

  function buildInspectorEmpty() {
    const wrap = document.createElement('div');
    wrap.className = 'detail-empty';
    const iconWrap = document.createElement('span');
    iconWrap.className = 'empty-icon';
    iconWrap.setAttribute('aria-hidden', 'true');
    iconWrap.append(icon('inspect', 23));
    const title = document.createElement('p');
    title.className = 'empty-title';
    title.textContent = 'No file selected';
    const copy = document.createElement('p');
    copy.className = 'empty-copy';
    copy.textContent = 'Add images from the Convert screen. Then pick a file to see codec, resolution, HDR, bitrate, and embedded tags.';
    wrap.append(iconWrap, title, copy);
    return wrap;
  }

  function buildMetaSkeleton() {
    const grid = document.createElement('div');
    grid.className = 'meta-grid';
    grid.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 6; i += 1) {
      const cell = document.createElement('div');
      cell.className = 'meta-cell';
      const label = document.createElement('span');
      label.className = 'skeleton sk-label';
      const value = document.createElement('span');
      value.className = 'skeleton sk-value';
      cell.append(label, value);
      grid.append(cell);
    }
    return grid;
  }

  function addMetaCell(grid, label, value, note) {
    const cell = document.createElement('div');
    cell.className = 'meta-cell';
    const labelEl = document.createElement('p');
    labelEl.className = 'meta-label';
    labelEl.textContent = label;
    const valueEl = document.createElement('p');
    valueEl.className = 'meta-value';
    valueEl.textContent = value;
    cell.append(labelEl, valueEl);
    if (note) {
      const noteEl = document.createElement('p');
      noteEl.className = 'meta-note';
      noteEl.textContent = note;
      cell.append(noteEl);
    }
    grid.append(cell);
  }

  function buildInspectorFootnote() {
    const note = document.createElement('p');
    note.className = 'detail-footnote';
    note.append(
      icon('info', 15),
      document.createTextNode('Read from file headers. HDR and color details are best-effort; unusual or proprietary profiles may not be fully detected.')
    );
    return note;
  }

  function buildDetail(job) {
    const fragment = document.createDocumentFragment();

    const head = document.createElement('div');
    head.className = 'detail-head';
    head.append(makeThumb(job, 'detail-thumb-wrap', 'detail-thumb', 'detail-thumb-fallback', 24, 'detail-thumb-skeleton'));
    const copy = document.createElement('div');
    copy.className = 'detail-head-copy';
    const name = document.createElement('p');
    name.className = 'detail-file-name';
    name.textContent = job.file.name;
    const sub = document.createElement('div');
    sub.className = 'detail-sub';
    sub.append(
      statusPill(job),
      document.createElement('span'),
      document.createTextNode(`${sourceLabel(job.file)} · ${formatBytes(job.file.size)}`)
    );
    sub.children[1].remove();
    copy.append(name, sub);
    head.append(copy);
    fragment.append(head);

    if (job.metaStatus === 'loading' || job.metaStatus === 'idle') {
      fragment.append(buildMetaSkeleton());
      const loading = document.createElement('p');
      loading.className = 'detail-loading-note';
      loading.append(icon('inspect', 15), document.createTextNode('Reading metadata from file headers…'));
      fragment.append(loading);
      return fragment;
    }

    if (job.metaStatus === 'error' || !job.meta) {
      const error = document.createElement('p');
      error.className = 'tag-empty';
      error.textContent = job.metaError || 'Could not read metadata for this file.';
      fragment.append(error, buildInspectorFootnote());
      return fragment;
    }

    const meta = job.meta;
    const grid = document.createElement('div');
    grid.className = 'meta-grid handoff';

    addMetaCell(grid, 'Codec', meta.codec, meta.codecNote || 'Container format');

    if (meta.width && meta.height) {
      const megapixels = (meta.width * meta.height) / 1000000;
      addMetaCell(grid, 'Resolution', `${meta.width} × ${meta.height}`, `${megapixels >= 10 ? megapixels.toFixed(1) : megapixels.toFixed(2)} megapixels`);
    } else {
      addMetaCell(grid, 'Resolution', 'Unknown', 'Could not read the image dimensions.');
    }

    addMetaCell(grid, 'HDR', meta.hdrValue, meta.hdrNote);

    if (meta.bitrateBps != null) {
      addMetaCell(grid, 'Bitrate', formatBitrate(meta.bitrateBps), `Estimated from ${formatDuration(meta.durationMs)} of animation.`);
    } else {
      addMetaCell(grid, 'Bitrate', '—', 'Still images have no duration, so bitrate does not apply. Animated GIF and WebP files report it.');
    }

    addMetaCell(grid, 'File size', formatBytes(job.file.size), 'Original input file');
    addMetaCell(grid, 'Output target', FORMATS[job.status === 'done' && job.output ? job.output.format : state.format].label, job.status === 'done' && job.output ? 'Converted file is ready to download.' : 'The format used by the next Convert action.');
    fragment.append(grid);

    const tagsWrap = document.createElement('div');
    tagsWrap.className = 'detail-tags handoff';
    const tagsLabel = document.createElement('p');
    tagsLabel.className = 'meta-label';
    tagsLabel.textContent = 'Embedded tags';
    tagsWrap.append(tagsLabel);

    const tags = meta.tags || [];
    if (tags.length) {
      const list = document.createElement('div');
      list.className = 'tag-list';
      tags.forEach((tag) => {
        const chip = document.createElement('span');
        chip.className = 'tag-chip';
        const key = document.createElement('strong');
        key.textContent = tag.name;
        chip.append(key, document.createTextNode(tag.value));
        list.append(chip);
      });
      tagsWrap.append(list);
    } else {
      const empty = document.createElement('p');
      empty.className = 'tag-empty';
      empty.textContent = 'No embedded tags were found in this file.';
      tagsWrap.append(empty);
    }
    fragment.append(tagsWrap, buildInspectorFootnote());
    return fragment;
  }

  function renderInspector() {
    const jobs = state.order.map((id) => state.jobs.get(id)).filter(Boolean);
    if (!state.selectedJobId || !state.jobs.has(state.selectedJobId)) {
      state.selectedJobId = state.order[0] || null;
    }

    dom.inspectorCount.textContent = String(jobs.length);
    const fragment = document.createDocumentFragment();
    jobs.forEach((job) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `inspector-file${job.id === state.selectedJobId ? ' is-active' : ''}`;
      button.dataset.inspectFile = String(job.id);
      button.setAttribute('aria-pressed', String(job.id === state.selectedJobId));
      button.append(makeThumb(job, 'inspector-file-thumb-wrap', 'inspector-file-thumb', 'inspector-file-thumb-fallback', 16, 'inspector-file-thumb-skeleton'));
      const name = document.createElement('span');
      name.className = 'inspector-file-name';
      name.textContent = job.file.name;
      name.title = job.file.name;
      const type = document.createElement('span');
      type.className = 'inspector-file-type';
      type.textContent = sourceLabel(job.file);
      button.append(name, type);
      fragment.append(button);
    });
    dom.inspectorFileList.replaceChildren(fragment);

    const hasJobs = jobs.length > 0;
    dom.inspectorFileList.hidden = !hasJobs;
    dom.inspectorFilesEmpty.hidden = hasJobs;

    const selected = state.selectedJobId ? state.jobs.get(state.selectedJobId) : null;
    dom.inspectorDetail.replaceChildren(selected ? buildDetail(selected) : buildInspectorEmpty());
  }

  function selectJob(id) {
    const job = state.jobs.get(id);
    if (!job) return;
    state.selectedJobId = id;
    if (job.metaStatus === 'idle') startInspection(job);
    if (state.view === 'inspector') renderInspector();
  }

  /* ---------- Presets ---------- */

  function renderQuickPresets() {
    const fragment = document.createDocumentFragment();
    allPresets().forEach((preset) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `preset-chip${isPresetActive(preset) ? ' is-active' : ''}`;
      button.dataset.presetId = preset.id;
      button.disabled = state.converting;
      button.title = `${preset.name} · ${FORMATS[preset.format].label} · ${presetQualityText(preset)}`;
      const name = document.createElement('span');
      name.textContent = preset.name;
      const meta = document.createElement('span');
      meta.className = 'preset-chip-meta';
      meta.textContent = preset.format === 'image/png' ? 'PNG' : `${FORMATS[preset.format].label} ${preset.quality}`;
      button.append(name, meta);
      fragment.append(button);
    });
    dom.quickPresets.replaceChildren(fragment);
  }

  function setPresetError(message) {
    dom.presetFormError.textContent = message || '';
    dom.presetFormError.hidden = !message;
  }

  function renderPresets() {
    clearDynamicHolds();
    const presets = allPresets();
    const customCount = state.customPresets.length;
    dom.presetSummary.textContent = `${presets.length} total · ${DEFAULT_PRESETS.length} built-in${customCount ? ` · ${customCount} saved` : ''}`;

    const fragment = document.createDocumentFragment();
    presets.forEach((preset) => {
      const active = isPresetActive(preset);
      const card = document.createElement('article');
      card.className = 'preset-card';

      const top = document.createElement('div');
      top.className = 'preset-top';
      const presetIcon = document.createElement('span');
      presetIcon.className = 'preset-icon';
      presetIcon.setAttribute('aria-hidden', 'true');
      presetIcon.textContent = FORMATS[preset.format].ext.toUpperCase();
      const info = document.createElement('div');
      info.className = 'preset-info';
      const name = document.createElement('p');
      name.className = 'preset-name';
      name.textContent = preset.name;
      const desc = document.createElement('p');
      desc.className = 'preset-desc';
      desc.textContent = `${FORMATS[preset.format].label} · ${presetQualityText(preset)} · ${preset.builtIn ? 'Built-in' : 'Saved by you'}`;
      info.append(name, desc);
      top.append(presetIcon, info);
      if (active) {
        const badge = document.createElement('span');
        badge.className = 'badge preset-active-badge';
        badge.textContent = 'In use';
        top.append(badge);
      }
      card.append(top);

      const bottom = document.createElement('div');
      bottom.className = 'preset-bottom';
      const apply = document.createElement('button');
      apply.type = 'button';
      apply.className = 'btn btn--primary';
      apply.dataset.applyPreset = preset.id;
      apply.disabled = state.converting || active;
      apply.textContent = active ? 'In use' : 'Apply preset';
      bottom.append(apply);

      if (!preset.builtIn) {
        const actions = document.createElement('div');
        actions.className = 'preset-actions';
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'hold-btn hold-btn--small';
        remove.dataset.deletePreset = preset.id;
        const fill = document.createElement('span');
        fill.className = 'hold-fill';
        fill.setAttribute('aria-hidden', 'true');
        const removeIcon = icon('x', 14);
        const label = document.createElement('span');
        label.className = 'hold-label';
        label.textContent = 'Hold to delete';
        remove.append(fill, removeIcon, label);
        const reset = bindHold(remove, label, 'Hold to delete', () => deleteCustomPreset(preset.id));
        state.dynamicHolds.push(reset);
        actions.append(remove);
        bottom.append(actions);
      }

      card.append(bottom);
      fragment.append(card);
    });
    dom.presetList.replaceChildren(fragment);
  }

  function renderAll() {
    updateQueueViews();
    syncControls();
    renderQuickPresets();
    renderPresets();
    renderInspector();
    updateSettingsUI();
  }

  /* ---------- Queue drawer ---------- */

  function openDrawer({ focus = true, save = true } = {}) {
    if (state.drawerOpen) {
      if (focus) dom.drawerCloseBtn.focus({ preventScroll: true });
      return;
    }
    collapseSearch({ clear: true });
    state.drawerOpen = true;
    dom.queueDrawer.classList.add('is-open');
    dom.queueDrawer.inert = false;
    dom.queueDrawer.removeAttribute('inert');
    dom.queueDrawer.setAttribute('aria-hidden', 'false');
    dom.queueTrigger.setAttribute('aria-expanded', 'true');
    dom.drawerScrim.classList.add('is-visible');
    dom.app.inert = true;
    document.body.classList.add('drawer-open');
    if (save) writeJSON(STORAGE.drawer, true);
    if (focus) dom.drawerCloseBtn.focus({ preventScroll: true });
  }

  function closeDrawer({ restoreFocus = true, save = true } = {}) {
    if (!state.drawerOpen) return;
    closeContextMenu(false);
    collapseSearch({ clear: true });
    state.drawerOpen = false;
    dom.queueDrawer.classList.remove('is-open');
    dom.queueDrawer.inert = true;
    dom.queueDrawer.setAttribute('inert', '');
    dom.queueDrawer.setAttribute('aria-hidden', 'true');
    dom.queueTrigger.setAttribute('aria-expanded', 'false');
    dom.drawerScrim.classList.remove('is-visible');
    dom.app.inert = false;
    document.body.classList.remove('drawer-open');
    if (save) writeJSON(STORAGE.drawer, false);
    if (restoreFocus) dom.queueTrigger.focus({ preventScroll: true });
  }

  /* Search Expand: opens inline on click or focus, closes on blur. */

  function expandSearch() {
    if (!state.drawerOpen) return;
    dom.queueSearchWrap.classList.add('is-expanded');
    dom.queueSearchBtn.setAttribute('aria-expanded', 'true');
    dom.queueSearch.tabIndex = 0;
    window.requestAnimationFrame(() => {
      if (dom.queueSearchWrap.classList.contains('is-expanded')) {
        dom.queueSearch.focus({ preventScroll: true });
      }
    });
  }

  function collapseSearch({ clear = true, restoreFocus = false } = {}) {
    dom.queueSearchWrap.classList.remove('is-expanded');
    dom.queueSearchBtn.setAttribute('aria-expanded', 'false');
    dom.queueSearch.tabIndex = -1;

    let changed = false;
    if (clear) {
      if (dom.queueSearch.value) dom.queueSearch.value = '';
      if (state.searchQuery) {
        state.searchQuery = '';
        changed = true;
      }
    }
    if (restoreFocus && state.drawerOpen) dom.queueSearchBtn.focus({ preventScroll: true });
    if (changed) applySearchFilter();
  }

  function clearSearchKeepingFocus() {
    dom.queueSearch.value = '';
    if (state.searchQuery) {
      state.searchQuery = '';
      applySearchFilter();
    }
    if (state.drawerOpen) dom.queueSearch.focus({ preventScroll: true });
  }

  /* ---------- Origin-aware context menu ---------- */

  function makeContextButton(label, iconName, action, quiet = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `context-item${quiet ? ' context-item--quiet' : ''}`;
    button.setAttribute('role', 'menuitem');
    button.dataset.menuAction = action;
    button.append(icon(iconName, 17));
    const text = document.createElement('span');
    text.textContent = label;
    button.append(text);
    return button;
  }

  function buildJobMenu(job) {
    const fragment = document.createDocumentFragment();
    fragment.append(makeContextButton('Inspect metadata', 'inspect', 'inspect'));

    if (job.status === 'done' && job.output) {
      const link = document.createElement('a');
      link.className = 'context-item';
      link.setAttribute('role', 'menuitem');
      link.href = job.output.url;
      link.download = job.output.name;
      link.dataset.menuAction = 'download';
      link.append(icon('download', 17));
      const text = document.createElement('span');
      text.textContent = 'Download file';
      link.append(text);
      fragment.append(link);
    }

    if (job.status === 'error') {
      fragment.append(makeContextButton('Retry conversion', 'arrow-right', 'retry'));
    }

    const separator = document.createElement('div');
    separator.className = 'context-sep';
    separator.setAttribute('role', 'separator');
    fragment.append(separator);
    fragment.append(makeContextButton('Remove from queue', 'x', 'remove', true));
    return fragment;
  }

  function openContextMenu(jobId, trigger) {
    const job = state.jobs.get(jobId);
    if (!job || !trigger || !state.drawerOpen) return;

    closeContextMenu(false);
    dom.contextMenu.replaceChildren(buildJobMenu(job));
    state.contextJobId = jobId;
    state.contextTrigger = trigger;
    trigger.setAttribute('aria-expanded', 'true');

    dom.contextMenu.classList.remove('is-open');
    dom.contextMenu.style.left = '0px';
    dom.contextMenu.style.top = '0px';

    const menuRect = dom.contextMenu.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    const margin = 8;
    const width = menuRect.width;
    const height = menuRect.height;

    let left = triggerRect.right - width;
    left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));

    let top = triggerRect.bottom + margin;
    let originY = 'top';
    if (top + height > window.innerHeight - margin) {
      top = triggerRect.top - height - margin;
      originY = 'bottom';
      if (top < margin) top = margin;
    }

    const originX = Math.abs(left + width - triggerRect.right) <= 24 ? 'right' : 'left';
    dom.contextMenu.style.left = `${Math.round(left)}px`;
    dom.contextMenu.style.top = `${Math.round(top)}px`;
    dom.contextMenu.style.transformOrigin = `${originX} ${originY}`;
    dom.contextMenu.setAttribute('aria-hidden', 'false');

    window.cancelAnimationFrame(state.contextFrame);
    state.contextFrame = window.requestAnimationFrame(() => {
      if (state.contextJobId !== jobId) return;
      dom.contextMenu.classList.add('is-open');
      const first = dom.contextMenu.querySelector('.context-item');
      if (first) first.focus({ preventScroll: true });
    });
  }

  function closeContextMenu(restoreFocus = true) {
    if (!state.contextJobId) return;
    window.cancelAnimationFrame(state.contextFrame);
    state.contextFrame = 0;
    const trigger = state.contextTrigger;
    state.contextJobId = null;
    state.contextTrigger = null;
    dom.contextMenu.classList.remove('is-open');
    dom.contextMenu.setAttribute('aria-hidden', 'true');
    if (trigger) {
      trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus && trigger.isConnected && state.drawerOpen) {
        trigger.focus({ preventScroll: true });
      }
    }
  }

  /* ---------- Add, remove and clear queue ---------- */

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

  /* ---------- Conversion run ---------- */

  function invalidateOutputs() {
    let changed = false;
    for (const job of state.jobs.values()) {
      if (job.output) {
        URL.revokeObjectURL(job.output.url);
        job.output = null;
        changed = true;
      }
      if (job.status === 'done' || job.status === 'error') {
        job.status = 'queued';
        job.error = null;
        changed = true;
      }
    }
    if (changed) replaceAllPersisted();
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

  /* ---------- Preset actions ---------- */

  function applyPreset(id, { goToConvert = false } = {}) {
    if (state.converting) {
      showToast('Wait for the current conversion to finish.');
      return;
    }
    const preset = allPresets().find((item) => item.id === id);
    if (!preset) return;

    const changed = state.format !== preset.format
      || (preset.format !== 'image/png' && preset.quality !== null && state.quality !== preset.quality);

    if (changed) {
      state.format = preset.format;
      if (preset.format !== 'image/png' && Number.isFinite(preset.quality)) state.quality = preset.quality;
      invalidateOutputs();
      saveSettings();
    }

    if (goToConvert) switchView('convert');
    renderAll();
    showToast(`Applied "${preset.name}".`);
  }

  function saveCurrentPreset() {
    const name = dom.presetName.value.trim().replace(/\s+/g, ' ');
    if (!name) {
      setPresetError('Give this preset a name.');
      dom.presetName.focus();
      return;
    }
    if (name.length > 32) {
      setPresetError('Keep the name to 32 characters or fewer.');
      dom.presetName.focus();
      return;
    }
    if (allPresets().some((preset) => preset.name.toLowerCase() === name.toLowerCase())) {
      setPresetError('A preset with that name already exists.');
      dom.presetName.focus();
      return;
    }

    const preset = {
      id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      format: state.format,
      quality: state.format === 'image/png' ? null : state.quality,
      builtIn: false
    };
    state.customPresets.push(preset);
    persistPresets();
    dom.presetName.value = '';
    setPresetError('');
    renderAll();
    showToast(`Preset "${name}" saved.`);
  }

  function deleteCustomPreset(id) {
    const preset = state.customPresets.find((item) => item.id === id);
    if (!preset) return;
    state.customPresets = state.customPresets.filter((item) => item.id !== id);
    persistPresets();
    renderAll();
    showToast(`Preset "${preset.name}" deleted.`);
  }

  /* ---------- Settings actions ---------- */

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

  async function promptInstall() {
    if (!state.installPrompt) return;
    const prompt = state.installPrompt;
    state.installPrompt = null;
    try {
      prompt.prompt();
      await prompt.userChoice;
    } catch (error) {
      /* The browser may dismiss the prompt without a choice. */
    }
    updateSettingsUI();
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

  /* ---------- Startup persistence ---------- */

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

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(window.location.protocol)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        /* Offline caching is unavailable, but the local tools still work. */
      });
    });
  }

  /* ---------- Output setting changes ---------- */

  function setFormat(format) {
    if (state.converting || !FORMATS[format] || state.format === format) return;
    state.format = format;
    invalidateOutputs();
    saveSettings();
    renderAll();
  }

  /* ---------- Event wiring ---------- */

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
      if (state.converting || state.format === 'image/png') return;
      const next = Number(dom.quality.value);
      if (!Number.isFinite(next) || next === state.quality) return;
      state.quality = next;
      invalidateOutputs();
      saveSettings();
      renderAll();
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

  /* ---------- Init ---------- */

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
})();
