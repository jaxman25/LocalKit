/* Origin-aware queue card context menu. */

import { state } from '../state.js';
import { dom, icon } from '../dom.js';

function makeContextButton(label, iconName, action, quiet = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `context-item${quiet ? ' context-item--quiet' : ''}`;
  button.setAttribute('role', 'menuitem');
  button.dataset.menuAction = action;
  button.append(icon(iconName, 17));
  const text = document.createElement('span');
  text.textContent = label;
  button.append(text);
  return button;
}

function buildJobMenu(job) {
  const fragment = document.createDocumentFragment();
  fragment.append(makeContextButton('Inspect metadata', 'inspect', 'inspect'));

  if (job.status === 'done' && job.output) {
    const link = document.createElement('a');
    link.className = 'context-item';
    link.setAttribute('role', 'menuitem');
    link.href = job.output.url;
    link.download = job.output.name;
    link.dataset.menuAction = 'download';
    link.append(icon('download', 17));
    const text = document.createElement('span');
    text.textContent = 'Download file';
    link.append(text);
    fragment.append(link);
  }

  if (job.status === 'error') {
    fragment.append(makeContextButton('Retry conversion', 'arrow-right', 'retry'));
  }

  const separator = document.createElement('div');
  separator.className = 'context-sep';
  separator.setAttribute('role', 'separator');
  fragment.append(separator);
  fragment.append(makeContextButton('Remove from queue', 'x', 'remove', true));
  return fragment;
}

function openContextMenu(jobId, trigger) {
  const job = state.jobs.get(jobId);
  if (!job || !trigger || !state.drawerOpen) return;

  closeContextMenu(false);
  dom.contextMenu.replaceChildren(buildJobMenu(job));
  state.contextJobId = jobId;
  state.contextTrigger = trigger;
  trigger.setAttribute('aria-expanded', 'true');

  dom.contextMenu.classList.remove('is-open');
  dom.contextMenu.style.left = '0px';
  dom.contextMenu.style.top = '0px';

  const menuRect = dom.contextMenu.getBoundingClientRect();
  const triggerRect = trigger.getBoundingClientRect();
  const margin = 8;
  const width = menuRect.width;
  const height = menuRect.height;

  let left = triggerRect.right - width;
  left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));

  let top = triggerRect.bottom + margin;
  let originY = 'top';
  if (top + height > window.innerHeight - margin) {
    top = triggerRect.top - height - margin;
    originY = 'bottom';
    if (top < margin) top = margin;
  }

  const originX = Math.abs(left + width - triggerRect.right) <= 24 ? 'right' : 'left';
  dom.contextMenu.style.left = `${Math.round(left)}px`;
  dom.contextMenu.style.top = `${Math.round(top)}px`;
  dom.contextMenu.style.transformOrigin = `${originX} ${originY}`;
  dom.contextMenu.inert = false;
  dom.contextMenu.removeAttribute('inert');
  dom.contextMenu.setAttribute('aria-hidden', 'false');

  window.cancelAnimationFrame(state.contextFrame);
  state.contextFrame = window.requestAnimationFrame(() => {
    if (state.contextJobId !== jobId) return;
    dom.contextMenu.classList.add('is-open');
    const first = dom.contextMenu.querySelector('.context-item');
    if (first) first.focus({ preventScroll: true });
  });
}

function closeContextMenu(restoreFocus = true) {
  if (!state.contextJobId) return;
  window.cancelAnimationFrame(state.contextFrame);
  state.contextFrame = 0;
  const trigger = state.contextTrigger;
  state.contextJobId = null;
  state.contextTrigger = null;
  dom.contextMenu.classList.remove('is-open');
  const activeInside = dom.contextMenu.contains(document.activeElement);
  if (trigger) {
    trigger.setAttribute('aria-expanded', 'false');
    if ((restoreFocus || activeInside) && trigger.isConnected && state.drawerOpen) {
      trigger.focus({ preventScroll: true });
    }
  }
  if (dom.contextMenu.contains(document.activeElement)) document.activeElement.blur();
  dom.contextMenu.inert = true;
  dom.contextMenu.setAttribute('inert', '');
  dom.contextMenu.setAttribute('aria-hidden', 'true');
}

export { openContextMenu, closeContextMenu };
