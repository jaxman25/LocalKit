/* Desktop rail, mobile bottom tabs, view switching, and tab focus. */

import { TAB_ORDER, VIEWS, VIEW_TITLES } from '../config.js';
import { state } from '../state.js';
import { dom } from '../dom.js';
import { closeContextMenu } from './context-menu.js';
import { renderInspector } from '../features/inspector.js';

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

export { setActiveTab, switchView, focusVisibleTab };
