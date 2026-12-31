/* Queue drawer open/close and inline search expand/collapse. */

import { STORAGE } from '../config.js';
import { state } from '../state.js';
import { dom } from '../dom.js';
import { writeJSON } from '../storage.js';
import { applySearchFilter, refreshQueueCounts } from '../features/queue-view.js';
import { closeContextMenu } from './context-menu.js';

function openDrawer({ focus = true, save = true } = {}) {
  if (state.drawerOpen) {
    if (focus) dom.drawerCloseBtn.focus({ preventScroll: true });
    return;
  }
  collapseSearch({ clear: true });
  /* Copy and footer actions follow the active tool and the real queue contents. */
  refreshQueueCounts();
  state.drawerOpen = true;
  dom.queueDrawer.classList.add('is-open');
  dom.queueDrawer.inert = false;
  dom.queueDrawer.removeAttribute('inert');
  dom.queueDrawer.setAttribute('aria-hidden', 'false');
  dom.queueTrigger.setAttribute('aria-expanded', 'true');
  dom.drawerScrim.classList.add('is-visible');
  if (save) writeJSON(STORAGE.drawer, true);
  if (focus) dom.drawerCloseBtn.focus({ preventScroll: true });
  dom.app.inert = true;
  document.body.classList.add('drawer-open');
}

function closeDrawer({ restoreFocus = true, save = true } = {}) {
  if (!state.drawerOpen) return;
  closeContextMenu(false);
  collapseSearch({ clear: true });
  state.drawerOpen = false;
  dom.queueDrawer.classList.remove('is-open');
  dom.queueTrigger.setAttribute('aria-expanded', 'false');
  dom.drawerScrim.classList.remove('is-visible');
  dom.app.inert = false;
  document.body.classList.remove('drawer-open');
  if (save) writeJSON(STORAGE.drawer, false);
  const activeInside = dom.queueDrawer.contains(document.activeElement);
  if ((restoreFocus || activeInside) && dom.queueTrigger.isConnected) {
    dom.queueTrigger.focus({ preventScroll: true });
  }
  if (dom.queueDrawer.contains(document.activeElement)) document.activeElement.blur();
  dom.queueDrawer.inert = true;
  dom.queueDrawer.setAttribute('inert', '');
  dom.queueDrawer.setAttribute('aria-hidden', 'true');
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

export { openDrawer, closeDrawer, expandSearch, collapseSearch, clearSearchKeepingFocus };
