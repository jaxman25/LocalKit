/* Hold-to-confirm control for destructive actions. */

import { HOLD_MS } from '../config.js';
import { state } from '../state.js';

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

export { bindHold, clearDynamicHolds };
