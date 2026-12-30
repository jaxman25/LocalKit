/* Magnetic hover for the primary AV Convert button (desktop pointer only, max 6px). */

const MAX_PULL = 6;

export function attachMagnetic(button, { strength = 0.16 } = {}) {
  if (!button) return () => {};

  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let targetX = 0;
  let targetY = 0;
  let frame = 0;
  let observer = null;

  function canPull() {
    return fineHover.matches && !reduced.matches && !button.disabled
      && button.getAttribute('aria-disabled') !== 'true'
      && !button.classList.contains('is-converting');
  }

  function apply() {
    frame = 0;
    /* Truncate toward zero after capping so the rendered pull never exceeds MAX_PULL. */
    const x = Math.trunc(targetX * 100) / 100;
    const y = Math.trunc(targetY * 100) / 100;
    button.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
  }

  function schedule() {
    if (frame) return;
    frame = window.requestAnimationFrame(apply);
  }

  function reset() {
    targetX = 0;
    targetY = 0;
    if (frame) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    }
    button.style.transform = '';
  }

  function onPointerMove(event) {
    if (event.pointerType === 'touch' || !canPull()) {
      reset();
      return;
    }
    const rect = button.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    let x = dx * strength;
    let y = dy * strength;
    const distance = Math.hypot(x, y);
    if (distance > MAX_PULL) {
      x = (x / distance) * MAX_PULL;
      y = (y / distance) * MAX_PULL;
    }
    targetX = x;
    targetY = y;
    schedule();
  }

  function onPointerLeave() {
    reset();
  }

  function onPreferenceChange() {
    if (!fineHover.matches || reduced.matches) reset();
  }

  button.addEventListener('pointermove', onPointerMove);
  button.addEventListener('pointerleave', onPointerLeave);
  button.addEventListener('pointercancel', onPointerLeave);
  button.addEventListener('blur', onPointerLeave);

  if (typeof MutationObserver === 'function') {
    observer = new MutationObserver(() => {
      if (!canPull()) reset();
    });
    observer.observe(button, { attributes: true, attributeFilter: ['class', 'disabled', 'aria-disabled'] });
  }

  if (typeof fineHover.addEventListener === 'function') {
    fineHover.addEventListener('change', onPreferenceChange);
    reduced.addEventListener('change', onPreferenceChange);
  }

  return () => {
    reset();
    button.removeEventListener('pointermove', onPointerMove);
    button.removeEventListener('pointerleave', onPointerLeave);
    button.removeEventListener('pointercancel', onPointerLeave);
    button.removeEventListener('blur', onPointerLeave);
    if (observer) observer.disconnect();
    if (typeof fineHover.removeEventListener === 'function') {
      fineHover.removeEventListener('change', onPreferenceChange);
      reduced.removeEventListener('change', onPreferenceChange);
    }
  };
}
