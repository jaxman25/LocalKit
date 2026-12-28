/* Toast feedback. */

import { dom } from '../dom.js';

let toastTimer = null;

function showToast(text) {
  dom.toast.textContent = text;
  dom.toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => dom.toast.classList.remove('is-visible'), 3200);
}

export { showToast };
