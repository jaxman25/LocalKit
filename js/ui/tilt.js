/* Velocity tilt for queued AV job cards. Tilt follows scroll or drag velocity, capped at 2.5 degrees. */

const MAX_TILT = 2.5;
const SETTLE_MS = 90;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function attachQueueTilt(container) {
  if (!container) return () => {};

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let scrollSettle = 0;
  let dragSettle = 0;
  let lastScrollY = window.scrollY;
  let lastScrollTime = 0;
  let drag = null;

  function cards() {
    return Array.from(container.querySelectorAll('.av-job-card'));
  }

  function setCardTilt(card, degrees) {
    if (!card) return;
    const value = clamp(degrees, -MAX_TILT, MAX_TILT);
    card.style.setProperty('--tilt', `${value.toFixed(2)}deg`);
    card.classList.toggle('is-tilting', Math.abs(value) > 0.01);
    card.style.transform = `perspective(900px) rotateX(${value.toFixed(2)}deg)`;
  }

  function setAllTilt(degrees) {
    cards().forEach((card) => setCardTilt(card, degrees));
  }

  function settleAll() {
    if (scrollSettle) {
      window.clearTimeout(scrollSettle);
      scrollSettle = 0;
    }
    setAllTilt(0);
  }

  function onScroll() {
    if (reduced.matches) return;
    const now = performance.now();
    const y = window.scrollY;
    if (!lastScrollTime) {
      lastScrollY = y;
      lastScrollTime = now;
      return;
    }
    const dt = Math.max(8, now - lastScrollTime);
    const dy = y - lastScrollY;
    lastScrollY = y;
    lastScrollTime = now;
    if (Math.abs(dy) < 0.5) return;
    const velocity = dy / dt;
    const degrees = clamp(velocity * 0.55, -MAX_TILT, MAX_TILT) || MAX_TILT * Math.sign(dy);
    setAllTilt(degrees);
    if (scrollSettle) window.clearTimeout(scrollSettle);
    scrollSettle = window.setTimeout(() => {
      lastScrollTime = 0;
      scrollSettle = 0;
      setAllTilt(0);
    }, SETTLE_MS);
  }

  function clearDragListeners() {
    window.removeEventListener('pointermove', onDragMove);
    window.removeEventListener('pointerup', onDragEnd);
    window.removeEventListener('pointercancel', onDragEnd);
    if (dragSettle) {
      window.clearTimeout(dragSettle);
      dragSettle = 0;
    }
  }

  function onDragMove(event) {
    if (!drag) return;
    const now = performance.now();
    const dt = Math.max(8, now - drag.lastTime);
    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = now;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    const velocity = (dy * 0.7 + dx * 0.3) / dt;
    setCardTilt(drag.card, clamp(velocity * 0.8, -MAX_TILT, MAX_TILT));
    if (dragSettle) window.clearTimeout(dragSettle);
    dragSettle = window.setTimeout(() => {
      if (drag) setCardTilt(drag.card, 0);
    }, SETTLE_MS);
  }

  function onDragEnd() {
    if (drag) setCardTilt(drag.card, 0);
    clearDragListeners();
    drag = null;
  }

  function onPointerDown(event) {
    if (reduced.matches || event.pointerType === 'touch' || event.button !== 0) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('button, a, input, select, label, textarea, summary, [role="button"]')) return;
    const card = target.closest('.av-job-card');
    if (!card || !container.contains(card)) return;
    drag = { card, lastX: event.clientX, lastY: event.clientY, lastTime: performance.now() };
    window.addEventListener('pointermove', onDragMove);
    window.addEventListener('pointerup', onDragEnd);
    window.addEventListener('pointercancel', onDragEnd);
  }

  function onPreferenceChange() {
    if (reduced.matches) {
      settleAll();
      onDragEnd();
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  container.addEventListener('pointerdown', onPointerDown);

  if (typeof reduced.addEventListener === 'function') reduced.addEventListener('change', onPreferenceChange);

  return () => {
    window.removeEventListener('scroll', onScroll);
    container.removeEventListener('pointerdown', onPointerDown);
    if (typeof reduced.removeEventListener === 'function') reduced.removeEventListener('change', onPreferenceChange);
    if (scrollSettle) window.clearTimeout(scrollSettle);
    clearDragListeners();
  };
}
