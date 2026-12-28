/* Theme selection and saved theme preference. */

import { STORAGE, THEME_ORDER, THEME_COLORS } from '../config.js';
import { state } from '../state.js';
import { dom } from '../dom.js';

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

export { setTheme };
