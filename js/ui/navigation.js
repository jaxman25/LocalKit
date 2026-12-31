/* Primary tabs (Home, Library, Settings), sub-pages, and tab pill state. */

import { TAB_ORDER, TAB_PARENT, VIEWS, VIEW_TITLES } from '../config.js';
import { DEFAULT_PLACEHOLDER, PLACEHOLDERS } from '../placeholders.js';
import { state } from '../state.js';
import { dom } from '../dom.js';
import { closeContextMenu } from './context-menu.js';
import { renderInspector } from '../features/inspector.js';
import { onViewChange, AV_TOOL_IDS } from '../features/av.js';
import { renderPdf } from '../features/pdf.js';
import { renderUtils } from '../features/utils.js';
import { UTILITY_TOOL_IDS } from '../utils/state.js';
import { renderLibrary } from '../features/library.js';
import { updateSettingsUI } from '../features/settings.js';
import { logEvent } from '../features/logs.js';
import { renderPlaceholderView, writeViewHash } from './prepaint.js';

const INSPECTOR_TOOLS = new Set(['edit-metadata', 'media-info', 'exif-removal', 'clean-exif-folder']);
var viewHooks;

function registerViewHook(fn) {
  if (typeof fn !== 'function') return;
  if (!viewHooks) viewHooks = [];
  if (!viewHooks.includes(fn)) viewHooks.push(fn);
}

function activeTabFor(view) {
  return TAB_PARENT[view] || 'home';
}

function setActiveTab(view) {
  const tab = activeTabFor(view);
  const index = Math.max(0, TAB_ORDER.indexOf(tab));
  dom.tabNavs.forEach((nav) => {
    if (nav) nav.style.setProperty('--tab-index', String(index));
  });
  dom.tabItems.forEach((item) => {
    const active = item.dataset.tab === tab;
    item.classList.toggle('is-active', active);
    if (active) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
}

function switchView(view, options = {}) {
  const next = VIEWS.includes(view) ? view : 'home';
  const changed = state.view !== next || (next === 'soon' && options.placeholderId && options.placeholderId !== state.placeholderId);

  let placeholderId = null;
  if (next === 'soon') {
    placeholderId = PLACEHOLDERS[options.placeholderId]
      ? options.placeholderId
      : (PLACEHOLDERS[state.placeholderId] ? state.placeholderId : DEFAULT_PLACEHOLDER);
    state.placeholderId = placeholderId;
    state.activeToolId = placeholderId;
    renderPlaceholderView(placeholderId);
  }
  if (next === 'convert') state.activeToolId = 'convert-image';
  if (next === 'pdf') state.activeToolId = 'pdf-toolkit';
  if (next === 'utils' && !UTILITY_TOOL_IDS.has(state.activeToolId)) state.activeToolId = 'batch-rename';
  if (next === 'av' && !AV_TOOL_IDS.has(state.activeToolId)) state.activeToolId = 'convert-audio';
  if (next === 'inspector' && !INSPECTOR_TOOLS.has(state.activeToolId)) state.activeToolId = 'edit-metadata';
  if (next === 'convert') state.presetSetupSource = 'image';
  else if (next === 'av') state.presetSetupSource = 'av';
  else if (next === 'pdf') state.presetSetupSource = 'pdf';
  else if (next === 'utils') state.presetSetupSource = 'utils';

  state.view = next;
  dom.views.forEach((section) => {
    section.hidden = section.dataset.view !== next;
  });
  document.body.dataset.view = next;
  dom.topbarCrumb.textContent = next === 'soon'
    ? PLACEHOLDERS[placeholderId].title
    : (VIEW_TITLES[next] || next);
  setActiveTab(next);
  writeViewHash(next, placeholderId);
  closeContextMenu(false);
  if (next === 'inspector') renderInspector();
  if (next === 'library') renderLibrary();
  if (next === 'pdf') renderPdf();
  if (next === 'utils') renderUtils();
  if (next === 'settings') updateSettingsUI();
  onViewChange(next);
  if (viewHooks) viewHooks.forEach((fn) => fn(next));
  if (changed) {
    window.scrollTo(0, 0);
    logEvent(`View: ${placeholderId ? `soon-${placeholderId}` : next}`);
  }
}

function focusVisibleTab(view) {
  const tab = activeTabFor(view);
  const matches = dom.tabItems.filter((item) => item.dataset.tab === tab && item.offsetParent !== null);
  if (matches.length) matches[0].focus({ preventScroll: true });
}

export { setActiveTab, switchView, focusVisibleTab, registerViewHook };
