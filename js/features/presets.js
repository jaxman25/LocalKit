/* Saved presets across tools: capture, save, apply, route, delete, and built-ins. */

import { FORMATS } from '../config.js';
import { state } from '../state.js';
import { dom, icon, plural } from '../dom.js';
import { allPresets, presetQualityText, isPresetActive, saveSettings, persistPresets } from '../storage.js';
import { invalidateOutputs, captureImageSetup } from './converter.js';
import { captureAvSetup, applyAvSetup } from './av.js';
import { capturePdfSetup, applyPdfSetup } from './pdf.js';
import { captureUtilsSetup, applyUtilsSetup } from './utils.js';
import { PRESET_CATEGORIES, presetCategoryLabel, presetWorkspace } from '../presets/model.js';
import { switchView, registerViewHook } from '../ui/navigation.js';
import { bindHold, clearDynamicHolds } from '../ui/hold.js';
import { showToast } from '../ui/toast.js';
import { renderAll } from '../main.js';

const SETUP_SOURCES = new Set(['image', 'av', 'pdf', 'utils']);

function setupForSource(source) {
  if (source === 'image') return captureImageSetup();
  if (source === 'av') return captureAvSetup();
  if (source === 'pdf') return capturePdfSetup();
  return captureUtilsSetup();
}

function setPresetError(message) {
  dom.presetFormError.textContent = message || '';
  dom.presetFormError.hidden = !message;
}

function setDialogError(message) {
  if (!dom.savePresetError) return;
  dom.savePresetError.textContent = message || '';
  dom.savePresetError.hidden = !message;
}

function validName(raw, input, showError) {
  const name = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!name) {
    showError('Give this preset a name.');
    if (input) input.focus();
    return null;
  }
  if (name.length > 32) {
    showError('Keep the name to 32 characters or fewer.');
    if (input) input.focus();
    return null;
  }
  if (allPresets().some((preset) => preset.name.toLowerCase() === name.toLowerCase())) {
    showError('A preset with that name already exists.');
    if (input) input.focus();
    return null;
  }
  return name;
}

function makePreset(setup, name) {
  const settings = JSON.parse(JSON.stringify(setup.settings || {}));
  const preset = {
    id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    category: setup.category,
    summary: String(setup.summary || '').slice(0, 90),
    icon: String(setup.icon || presetCategoryLabel(setup.category).slice(0, 3)).slice(0, 5),
    settings,
    builtIn: false,
    createdAt: Date.now()
  };
  if (preset.category === 'image') {
    preset.format = settings.format;
    preset.quality = settings.format === 'image/png' ? null : settings.quality;
  }
  return preset;
}

function addSavedPreset(setup, name) {
  if (!setup || !PRESET_CATEGORIES.includes(setup.category)) return null;
  const preset = makePreset(setup, name);
  state.customPresets.push(preset);
  persistPresets();
  return preset;
}

function syncSetupCard() {
  if (!dom.currentSetupText) return null;
  if (!SETUP_SOURCES.has(state.presetSetupSource)) state.presetSetupSource = 'av';
  if (dom.presetToolSelect) dom.presetToolSelect.value = state.presetSetupSource;
  const setup = setupForSource(state.presetSetupSource);
  if (dom.presetSetupBadge) dom.presetSetupBadge.textContent = presetCategoryLabel(setup.category);
  dom.currentSetupText.textContent = setup.summary;
  return setup;
}

function buildPresetCard(preset) {
  const category = preset.category || 'image';
  const active = isPresetActive(preset);
  const card = document.createElement('article');
  card.className = 'preset-card';
  card.dataset.presetCard = preset.id;
  card.dataset.presetCategory = category;

  const top = document.createElement('div');
  top.className = 'preset-top';
  const presetIcon = document.createElement('span');
  presetIcon.className = 'preset-icon';
  presetIcon.setAttribute('aria-hidden', 'true');
  presetIcon.textContent = preset.icon || (preset.format && FORMATS[preset.format] ? FORMATS[preset.format].ext.toUpperCase() : presetCategoryLabel(category).slice(0, 3));

  const info = document.createElement('div');
  info.className = 'preset-info';
  const name = document.createElement('p');
  name.className = 'preset-name';
  name.textContent = preset.name;
  const desc = document.createElement('p');
  desc.className = 'preset-desc';
  desc.textContent = preset.summary || presetQualityText(preset);

  const tags = document.createElement('div');
  tags.className = 'preset-tag-row';
  const categoryBadge = document.createElement('span');
  categoryBadge.className = 'badge preset-category-badge';
  categoryBadge.textContent = presetCategoryLabel(category);
  tags.append(categoryBadge);
  if (preset.builtIn) {
    const builtInBadge = document.createElement('span');
    builtInBadge.className = 'badge preset-builtin-badge';
    builtInBadge.textContent = 'Built-in';
    tags.append(builtInBadge);
  }
  if (active) {
    const activeBadge = document.createElement('span');
    activeBadge.className = 'badge preset-active-badge';
    activeBadge.textContent = 'In use';
    tags.append(activeBadge);
  }
  info.append(name, desc, tags);
  top.append(presetIcon, info);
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
  return card;
}

function renderPresets() {
  clearDynamicHolds();
  if (!dom.presetList) return;
  const builtIns = allPresets().filter((preset) => preset.builtIn);
  const saved = state.customPresets;
  dom.presetSummary.textContent = `${plural(saved.length, 'saved preset', 'saved presets')} · ${builtIns.length} built-in`;
  syncSetupCard();

  const groupsFragment = document.createDocumentFragment();
  PRESET_CATEGORIES.forEach((category) => {
    const items = saved.filter((preset) => (preset.category || 'image') === category);
    if (!items.length) return;
    const group = document.createElement('section');
    group.className = 'preset-group';
    group.dataset.presetGroup = category;
    const head = document.createElement('div');
    head.className = 'preset-group-head';
    const badge = document.createElement('span');
    badge.className = 'badge preset-category-badge';
    badge.textContent = presetCategoryLabel(category);
    const count = document.createElement('span');
    count.className = 'field-help';
    count.textContent = plural(items.length, 'saved preset', 'saved presets');
    head.append(badge, count);
    const list = document.createElement('div');
    list.className = 'preset-list';
    items.forEach((preset) => list.append(buildPresetCard(preset)));
    group.append(head, list);
    groupsFragment.append(group);
  });
  dom.presetList.replaceChildren(groupsFragment);
  if (dom.presetEmpty) dom.presetEmpty.hidden = saved.length > 0;

  if (dom.presetBuiltinList) {
    const builtInFragment = document.createDocumentFragment();
    builtIns.forEach((preset) => builtInFragment.append(buildPresetCard(preset)));
    dom.presetBuiltinList.replaceChildren(builtInFragment);
  }
}

function updatePresetSetupSource(source) {
  if (!SETUP_SOURCES.has(source)) return;
  state.presetSetupSource = source;
  syncSetupCard();
}

function applyPreset(id, { goToConvert = false, navigate = false } = {}) {
  if (state.converting) {
    showToast('Wait for the current conversion to finish.');
    return;
  }
  const preset = allPresets().find((item) => item.id === id);
  if (!preset) return;
  const category = preset.category || 'image';

  if (category === 'image') {
    const settings = preset.settings || { format: preset.format, quality: preset.quality };
    const format = settings.format;
    if (!FORMATS[format]) return;
    const nextQuality = format === 'image/png' ? null : settings.quality;
    const changed = state.format !== format
      || (format !== 'image/png' && Number.isFinite(nextQuality) && state.quality !== nextQuality);
    if (changed) {
      state.format = format;
      if (format !== 'image/png' && Number.isFinite(nextQuality)) state.quality = nextQuality;
      invalidateOutputs();
      saveSettings();
    }
    const shouldRoute = navigate || goToConvert;
    if (shouldRoute) switchView('convert');
    renderAll();
    showToast(shouldRoute ? `Applying "${preset.name}" preset in ${presetWorkspace(category)}…` : `Applied "${preset.name}".`);
    return;
  }

  let ok = false;
  if (category === 'audio' || category === 'video') {
    ok = applyAvSetup(preset);
    if (!ok) { showToast('Could not apply this preset.'); return; }
    switchView('av');
  } else if (category === 'pdf') {
    ok = applyPdfSetup(preset);
    if (!ok) { showToast('Could not apply this preset.'); return; }
    switchView('pdf');
  } else if (category === 'utility') {
    ok = applyUtilsSetup(preset);
    if (!ok) { showToast('Could not apply this preset.'); return; }
    switchView('utils');
  }
  if (!ok) return;
  renderAll();
  showToast(`Applying "${preset.name}" preset in ${presetWorkspace(category)}…`);
}

function saveCurrentPreset() {
  const name = validName(dom.presetName.value, dom.presetName, setPresetError);
  if (!name) return;
  const setup = setupForSource(state.presetSetupSource);
  const preset = addSavedPreset(setup, name);
  if (!preset) {
    setPresetError('Could not save this setup.');
    return;
  }
  dom.presetName.value = '';
  setPresetError('');
  renderAll();
  showToast(`Preset "${name}" saved under ${presetCategoryLabel(preset.category)}.`);
}

function deleteCustomPreset(id) {
  const preset = state.customPresets.find((item) => item.id === id);
  if (!preset) return;
  state.customPresets = state.customPresets.filter((item) => item.id !== id);
  persistPresets();
  renderAll();
  showToast(`Preset "${preset.name}" deleted.`);
}

function openSavePresetDialog(source) {
  if (!dom.savePresetDialog) return;
  const setup = setupForSource(SETUP_SOURCES.has(source) ? source : state.presetSetupSource);
  state.pendingPresetSetup = setup;
  if (dom.savePresetDialogCategory) dom.savePresetDialogCategory.textContent = presetCategoryLabel(setup.category);
  if (dom.savePresetDialogSetup) dom.savePresetDialogSetup.textContent = setup.summary;
  if (dom.savePresetName) dom.savePresetName.value = '';
  setDialogError('');
  if (typeof dom.savePresetDialog.showModal === 'function') {
    if (!dom.savePresetDialog.open) dom.savePresetDialog.showModal();
  } else {
    dom.savePresetDialog.setAttribute('open', '');
  }
  if (dom.savePresetName) {
    window.requestAnimationFrame(() => {
      if (dom.savePresetDialog.open) dom.savePresetName.focus({ preventScroll: true });
    });
  }
}

function closeSavePresetDialog() {
  if (!dom.savePresetDialog) return;
  if (typeof dom.savePresetDialog.close === 'function' && dom.savePresetDialog.open) dom.savePresetDialog.close();
  else dom.savePresetDialog.removeAttribute('open');
  state.pendingPresetSetup = null;
  setDialogError('');
}

function saveDialogPreset() {
  const setup = state.pendingPresetSetup;
  if (!setup) { closeSavePresetDialog(); return; }
  const name = validName(dom.savePresetName.value, dom.savePresetName, setDialogError);
  if (!name) return;
  const preset = addSavedPreset(setup, name);
  if (!preset) { setDialogError('Could not save this setup.'); return; }
  closeSavePresetDialog();
  renderAll();
  showToast(`Preset "${name}" saved under ${presetCategoryLabel(preset.category)}.`);
}

registerViewHook((view) => {
  if (view === 'presets') renderPresets();
});

export {
  setPresetError,
  renderPresets,
  applyPreset,
  saveCurrentPreset,
  deleteCustomPreset,
  updatePresetSetupSource,
  openSavePresetDialog,
  closeSavePresetDialog,
  saveDialogPreset
};
