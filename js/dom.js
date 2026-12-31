/* Element lookup and shared DOM helpers. Runs after boot.js has inserted all partials. */

import { SVG_NS, MIME_LABELS, EXT_LABELS, SUPPORTED_MIME, SUPPORTED_EXT } from './config.js';

const $ = (id) => document.getElementById(id);

export const dom = {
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
  drawerEmptyCopy: $('drawerEmptyCopy'),
  drawerEmptyHint: $('drawerEmptyHint'),
  drawerActionBtn: $('drawerActionBtn'),
  drawerActionLabel: $('drawerActionLabel'),
  drawerActionIcon: $('drawerActionIcon'),
  drawerClearSearchBtn: $('drawerClearSearchBtn'),
  drawerAvNote: $('drawerAvNote'),
  drawerNote: $('drawerNote'),
  clearQueueBtn: $('clearQueueBtn'),
  clearQueueLabel: $('clearQueueLabel'),

  homeEmpty: $('homeEmpty'),
  homeView: $('view-home'),
  homeImageMount: $('homeImageMount'),
  homePdfMount: $('homePdfMount'),
  homeQueueMount: $('homeQueueMount'),
  openToolsPill: $('openToolsPill'),

  libraryEmpty: $('libraryEmpty'),
  libraryListWrap: $('libraryListWrap'),
  libraryCount: $('libraryCount'),
  libraryList: $('libraryList'),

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
  presetBuiltinList: $('presetBuiltinList'),
  presetEmpty: $('presetEmpty'),
  presetToolSelect: $('presetToolSelect'),
  presetSetupBadge: $('presetSetupBadge'),
  savePresetDialog: $('savePresetDialog'),
  saveWorkspacePresetForm: $('saveWorkspacePresetForm'),
  savePresetDialogClose: $('savePresetDialogClose'),
  savePresetCancel: $('savePresetCancel'),
  savePresetDialogCategory: $('savePresetDialogCategory'),
  savePresetDialogSetup: $('savePresetDialogSetup'),
  savePresetName: $('savePresetName'),
  savePresetError: $('savePresetError'),

  themeGroup: $('themeGroup'),
  togglePersist: $('togglePersist'),
  persistHelp: $('persistHelp'),
  toggleAutoOpen: $('toggleAutoOpen'),
  toggleSaveLogs: $('toggleSaveLogs'),
  saveLogsHelp: $('saveLogsHelp'),
  shareLogsBtn: $('shareLogsBtn'),
  installRow: $('installRow'),
  installBtn: $('installBtn'),
  installHelp: $('installHelp'),
  settingsPresetsSummary: $('settingsPresetsSummary'),
  resetDataBtn: $('resetDataBtn'),
  resetDataLabel: $('resetDataLabel'),
  aboutBtn: $('aboutBtn'),
  licensesBtn: $('licensesBtn'),
  aboutDialog: $('aboutDialog'),
  licensesDialog: $('licensesDialog'),

  toast: $('toast'),

  tabNavs: [$('railNav'), $('bottomNav')],
  tabItems: Array.from(document.querySelectorAll('.tab-item')),
  views: Array.from(document.querySelectorAll('.view')),
  viewLinks: Array.from(document.querySelectorAll('[data-view-link]')),
  convertButtons: Array.from(document.querySelectorAll('[data-convert]')),
  formatButtons: Array.from(document.querySelectorAll('button[data-format]')),
  themeButtons: Array.from(document.querySelectorAll('button[data-theme]'))
};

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

export {
  icon,
  formatBytes,
  splitName,
  replaceExtension,
  sourceLabel,
  isSupportedImage,
  plural,
  yieldToBrowser,
  statusLabel,
  statusPill,
  setDimsContent,
  makeThumb
};
