/* Output format/quality controls, quick presets, and output invalidation. */

import { FORMATS, FORMAT_ORDER } from '../config.js';
import { state } from '../state.js';
import { dom } from '../dom.js';
import { saveSettings, replaceAllPersisted, presetQualityText, isPresetActive } from '../storage.js';
import { renderAll } from '../main.js';

function captureImageSetup() {
  const format = FORMATS[state.format];
  const isPng = state.format === 'image/png';
  return {
    category: 'image',
    summary: `${format.label} · ${isPng ? 'Lossless' : `Quality ${state.quality}%`}`,
    icon: format.ext.toUpperCase(),
    settings: { format: state.format, quality: isPng ? null : state.quality }
  };
}

function syncControls() {
  const format = FORMATS[state.format];
  const formatIndex = FORMAT_ORDER.indexOf(state.format);
  const isPng = state.format === 'image/png';

  dom.formatGroup.style.setProperty('--seg-index', String(formatIndex));
  dom.formatButtons.forEach((button) => {
    const active = button.dataset.format === state.format;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-checked', String(active));
    button.tabIndex = active ? 0 : -1;
    button.disabled = state.converting;
  });

  dom.formatBadge.textContent = format.badge;
  dom.formatHelp.textContent = format.help;

  dom.quality.disabled = state.converting || isPng;
  dom.qualityField.classList.toggle('is-disabled', isPng);
  dom.qualityValue.textContent = isPng ? 'Lossless' : `${state.quality}%`;
  dom.quality.style.setProperty('--range-progress', isPng ? '100%' : `${((state.quality - 40) / 60) * 100}%`);

  if (isPng) {
    dom.quality.setAttribute('aria-valuetext', 'Lossless');
    dom.qualityHelp.textContent = 'PNG is lossless, so the quality slider is off. Every pixel is kept.';
  } else {
    dom.quality.removeAttribute('aria-valuetext');
    dom.qualityHelp.textContent = 'Lower values make smaller files. Higher values keep more detail.';
  }

  dom.dropzone.disabled = state.converting;
  dom.dropTitle.textContent = state.converting ? 'Converting images…' : 'Drop images here';
  dom.dropSub.textContent = state.converting
    ? 'You can keep browsing. Conversion continues in the background.'
    : 'or pick them from your device. Nothing is uploaded.';

}

function renderQuickPresets() {
  const fragment = document.createDocumentFragment();
  const imagePresets = state.customPresets.filter((preset) => (preset.category || 'image') === 'image');
  imagePresets.forEach((preset) => {
    const formatId = preset.format || (preset.settings && preset.settings.format);
    const quality = preset.quality !== undefined ? preset.quality : (preset.settings && preset.settings.quality);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `preset-chip${isPresetActive(preset) ? ' is-active' : ''}`;
    button.dataset.presetId = preset.id;
    button.disabled = state.converting;
    button.title = `${preset.name} · ${FORMATS[formatId].label} · ${presetQualityText(preset)}`;
    const name = document.createElement('span');
    name.textContent = preset.name;
    const meta = document.createElement('span');
    meta.className = 'preset-chip-meta';
    meta.textContent = formatId === 'image/png' ? 'PNG' : `${FORMATS[formatId].label} ${quality}`;
    button.append(name, meta);
    fragment.append(button);
  });
  dom.quickPresets.replaceChildren(fragment);
  const row = dom.quickPresets.closest('.quick-presets');
  if (row) row.hidden = imagePresets.length === 0;
}

function invalidateOutputs() {
  let changed = false;
  for (const job of state.jobs.values()) {
    if (job.output) {
      URL.revokeObjectURL(job.output.url);
      job.output = null;
      changed = true;
    }
    if (job.status === 'done' || job.status === 'error') {
      job.status = 'queued';
      job.error = null;
      changed = true;
    }
  }
  if (changed) replaceAllPersisted();
}

function setFormat(format) {
  if (state.converting || !FORMATS[format] || state.format === format) return;
  state.format = format;
  invalidateOutputs();
  saveSettings();
  renderAll();
}

function setQuality(next) {
  if (state.converting || state.format === 'image/png') return;
  if (!Number.isFinite(next) || next === state.quality) return;
  state.quality = next;
  invalidateOutputs();
  saveSettings();
  renderAll();
}

export { captureImageSetup, syncControls, renderQuickPresets, invalidateOutputs, setFormat, setQuality };
