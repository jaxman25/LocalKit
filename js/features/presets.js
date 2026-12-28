/* Preset list rendering and preset actions. */

import { DEFAULT_PRESETS, FORMATS } from '../config.js';
import { state } from '../state.js';
import { dom, icon } from '../dom.js';
import { allPresets, presetQualityText, isPresetActive, saveSettings, persistPresets } from '../storage.js';
import { invalidateOutputs } from './converter.js';
import { switchView } from '../ui/navigation.js';
import { bindHold, clearDynamicHolds } from '../ui/hold.js';
import { showToast } from '../ui/toast.js';
import { renderAll } from '../main.js';

function setPresetError(message) {
  dom.presetFormError.textContent = message || '';
  dom.presetFormError.hidden = !message;
}

function renderPresets() {
  clearDynamicHolds();
  const presets = allPresets();
  const customCount = state.customPresets.length;
  dom.presetSummary.textContent = `${presets.length} total · ${DEFAULT_PRESETS.length} built-in${customCount ? ` · ${customCount} saved` : ''}`;

  const fragment = document.createDocumentFragment();
  presets.forEach((preset) => {
    const active = isPresetActive(preset);
    const card = document.createElement('article');
    card.className = 'preset-card';

    const top = document.createElement('div');
    top.className = 'preset-top';
    const presetIcon = document.createElement('span');
    presetIcon.className = 'preset-icon';
    presetIcon.setAttribute('aria-hidden', 'true');
    presetIcon.textContent = FORMATS[preset.format].ext.toUpperCase();
    const info = document.createElement('div');
    info.className = 'preset-info';
    const name = document.createElement('p');
    name.className = 'preset-name';
    name.textContent = preset.name;
    const desc = document.createElement('p');
    desc.className = 'preset-desc';
    desc.textContent = `${FORMATS[preset.format].label} · ${presetQualityText(preset)} · ${preset.builtIn ? 'Built-in' : 'Saved by you'}`;
    info.append(name, desc);
    top.append(presetIcon, info);
    if (active) {
      const badge = document.createElement('span');
      badge.className = 'badge preset-active-badge';
      badge.textContent = 'In use';
      top.append(badge);
    }
    card.append(top);

    const bottom = document.createElement('div');
    bottom.className = 'preset-bottom';
    const apply = document.createElement('button');
    apply.type = 'button';
    apply.className = 'btn btn--primary';
    apply.dataset.applyPreset = preset.id;
    apply.disabled = state.converting || active;
    apply.textContent = active ? 'In use' : 'Apply preset';
    bottom.append(apply);

    if (!preset.builtIn) {
      const actions = document.createElement('div');
      actions.className = 'preset-actions';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'hold-btn hold-btn--small';
      remove.dataset.deletePreset = preset.id;
      const fill = document.createElement('span');
      fill.className = 'hold-fill';
      fill.setAttribute('aria-hidden', 'true');
      const removeIcon = icon('x', 14);
      const label = document.createElement('span');
      label.className = 'hold-label';
      label.textContent = 'Hold to delete';
      remove.append(fill, removeIcon, label);
      const reset = bindHold(remove, label, 'Hold to delete', () => deleteCustomPreset(preset.id));
      state.dynamicHolds.push(reset);
      actions.append(remove);
      bottom.append(actions);
    }

    card.append(bottom);
    fragment.append(card);
  });
  dom.presetList.replaceChildren(fragment);
}

function applyPreset(id, { goToConvert = false } = {}) {
  if (state.converting) {
    showToast('Wait for the current conversion to finish.');
    return;
  }
  const preset = allPresets().find((item) => item.id === id);
  if (!preset) return;

  const changed = state.format !== preset.format
    || (preset.format !== 'image/png' && preset.quality !== null && state.quality !== preset.quality);

  if (changed) {
    state.format = preset.format;
    if (preset.format !== 'image/png' && Number.isFinite(preset.quality)) state.quality = preset.quality;
    invalidateOutputs();
    saveSettings();
  }

  if (goToConvert) switchView('convert');
  renderAll();
  showToast(`Applied "${preset.name}".`);
}

function saveCurrentPreset() {
  const name = dom.presetName.value.trim().replace(/\s+/g, ' ');
  if (!name) {
    setPresetError('Give this preset a name.');
    dom.presetName.focus();
    return;
  }
  if (name.length > 32) {
    setPresetError('Keep the name to 32 characters or fewer.');
    dom.presetName.focus();
    return;
  }
  if (allPresets().some((preset) => preset.name.toLowerCase() === name.toLowerCase())) {
    setPresetError('A preset with that name already exists.');
    dom.presetName.focus();
    return;
  }

  const preset = {
    id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    format: state.format,
    quality: state.format === 'image/png' ? null : state.quality,
    builtIn: false
  };
  state.customPresets.push(preset);
  persistPresets();
  dom.presetName.value = '';
  setPresetError('');
  renderAll();
  showToast(`Preset "${name}" saved.`);
}

function deleteCustomPreset(id) {
  const preset = state.customPresets.find((item) => item.id === id);
  if (!preset) return;
  state.customPresets = state.customPresets.filter((item) => item.id !== id);
  persistPresets();
  renderAll();
  showToast(`Preset "${preset.name}" deleted.`);
}

export { setPresetError, renderPresets, applyPreset, saveCurrentPreset, deleteCustomPreset };
