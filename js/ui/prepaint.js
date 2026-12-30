/* Pre-paint view sync: read the URL hash and show the matching view before main.js starts. */

import { TAB_ORDER, TAB_PARENT, VIEWS, VIEW_TITLES } from '../config.js';
import { DEFAULT_PLACEHOLDER, PLACEHOLDERS } from '../placeholders.js';

function rawHash() {
  try {
    return decodeURIComponent(window.location.hash.replace(/^#/, '')).trim().toLowerCase();
  } catch (error) {
    return '';
  }
}

function placeholderFromRaw(raw) {
  if (!raw.startsWith('soon-')) return null;
  const id = raw.slice(5);
  return PLACEHOLDERS[id] ? id : null;
}

function viewFromHash() {
  const raw = rawHash();
  if (VIEWS.includes(raw)) return raw;
  if (placeholderFromRaw(raw)) return 'soon';
  return null;
}

function initialView() {
  return viewFromHash() || 'home';
}

function initialPlaceholder() {
  return placeholderFromRaw(rawHash()) || DEFAULT_PLACEHOLDER;
}

/* Fill the shared Coming soon view for the chosen placeholder tool. */
function renderPlaceholderView(placeholderId) {
  const id = PLACEHOLDERS[placeholderId] ? placeholderId : DEFAULT_PLACEHOLDER;
  const item = PLACEHOLDERS[id];

  const title = document.getElementById('soonTitle');
  if (title) title.textContent = `${item.title} — Coming soon`;
  const blurb = document.getElementById('soonBlurb');
  if (blurb) blurb.textContent = item.blurb;
  const icon = document.getElementById('soonIcon');
  if (icon) icon.setAttribute('href', `#icon-${item.icon}`);
  const view = document.getElementById('view-soon');
  if (view) view.dataset.placeholder = id;

  return id;
}

function syncViewChrome(view, placeholderId = null) {
  document.body.dataset.view = view;

  const crumb = document.getElementById('topbarCrumb');
  if (crumb) {
    crumb.textContent = view === 'soon'
      ? (PLACEHOLDERS[placeholderId] || PLACEHOLDERS[DEFAULT_PLACEHOLDER]).title
      : (VIEW_TITLES[view] || view);
  }

  const tab = TAB_PARENT[view] || 'home';
  const index = Math.max(0, TAB_ORDER.indexOf(tab));
  document.querySelectorAll('.tab-nav').forEach((nav) => {
    nav.style.setProperty('--tab-index', String(index));
  });
  document.querySelectorAll('.tab-item[data-tab]').forEach((item) => {
    const active = item.dataset.tab === tab;
    item.classList.toggle('is-active', active);
    if (active) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
}

function prepareInitialView() {
  const view = initialView();
  let placeholderId = null;
  if (view === 'soon') placeholderId = renderPlaceholderView(initialPlaceholder());
  document.querySelectorAll('.view[data-view]').forEach((section) => {
    section.hidden = section.dataset.view !== view;
  });
  syncViewChrome(view, placeholderId);
  return view;
}

function writeViewHash(view, placeholderId = null) {
  const target = view === 'soon' ? `#soon-${placeholderId || DEFAULT_PLACEHOLDER}` : `#${view}`;
  if (window.location.hash === target) return;
  try {
    window.history.replaceState(null, '', target);
  } catch (error) {
    /* Some embedded contexts block history updates. The view still switches. */
  }
}

export { initialView, initialPlaceholder, prepareInitialView, renderPlaceholderView, syncViewChrome, writeViewHash };
