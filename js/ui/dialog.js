/* Modal dialog open/close with explicit focus return and inert hidden state. */

const dialogTriggers = new WeakMap();
const boundDialogs = new WeakSet();

function finishDialogClose(dialog, { restoreFocus = true } = {}) {
  const trigger = dialogTriggers.get(dialog);
  if (restoreFocus && trigger && trigger.isConnected) {
    trigger.focus({ preventScroll: true });
  }
  if (dialog.contains(document.activeElement)) {
    document.activeElement.blur();
  }
  dialog.inert = true;
  dialog.setAttribute('inert', '');
  dialogTriggers.delete(dialog);
}

function openModalDialog(dialog, trigger = null) {
  if (!dialog) return;
  const active = trigger || (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  dialogTriggers.set(dialog, active);
  dialog.inert = false;
  dialog.removeAttribute('inert');
  dialog.removeAttribute('aria-hidden');
  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

function closeModalDialog(dialog, { restoreFocus = true } = {}) {
  if (!dialog) return;
  if (typeof dialog.close === 'function' && dialog.open) dialog.close();
  else dialog.removeAttribute('open');
  finishDialogClose(dialog, { restoreFocus });
}

function handleDialogClosed(dialog) {
  if (!dialog || !dialogTriggers.has(dialog)) return;
  finishDialogClose(dialog);
}

function bindDialogClose(dialog) {
  if (!dialog || boundDialogs.has(dialog)) return;
  boundDialogs.add(dialog);
  dialog.addEventListener('close', () => handleDialogClosed(dialog));
}

export { openModalDialog, closeModalDialog, handleDialogClosed, bindDialogClose };
