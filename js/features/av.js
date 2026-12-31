/* Audio/video workspace: controls, queue cards, CTA morph, history, and micro-interactions. */

import { av } from '../av/state.js';
import { pdf } from '../pdf/state.js';
import { state } from '../state.js';
import {
  AUDIO_FORMATS,
  VIDEO_FORMATS,
  AUDIO_FORMAT_ORDER,
  VIDEO_FORMAT_ORDER,
  VIDEO_CODEC_ORDER,
  VIDEO_CODECS,
  VIDEO_PRESETS,
  TASKS,
  BITRATE_MODES,
  BITRATE_OPTIONS,
  SAMPLE_RATES,
  CHANNEL_OPTIONS,
  LOUDNESS_OPTIONS,
  BALANCE_OPTIONS,
  EQ_PRESETS,
  EQ_ORDER,
  getFormat,
  modesForFormat,
  supports51,
  maxSampleRate,
  codecAllowed,
  defaultVideoCodec,
  defaultAvSettings
} from '../av/formats.js';
import {
  addAvFiles,
  startBatch,
  mergeQueuedFiles,
  cancelAvJob,
  retryAvJob,
  removeAvJob,
  clearAvJobs,
  clearAvHistory,
  estimateBatch,
  retryFailedJobs,
  initAvRunner
} from '../av/runner.js';
import { describeMeta } from '../av/probe.js';
import { attachMagnetic } from '../ui/magnetic.js';
import { attachQueueTilt } from '../ui/tilt.js';
import { showToast } from '../ui/toast.js';
import { bindHold } from '../ui/hold.js';
import { icon, formatBytes, plural } from '../dom.js';
import { renderLibrary } from './library.js';
import { avOutputGroup, buildOutputBundleControls } from './output-bundles.js';
import { refreshQueueCounts } from './queue-view.js';
import { logEvent } from './logs.js';

let ui = null;
let initialized = false;

const DEFAULT_AV_TITLE = 'Audio & Video';
const DEFAULT_AV_LEDE = 'Convert, compress, trim, and extract with FFmpeg in this browser. No uploads, no accounts, and every format is free.';

/* Each tool opens this workspace with the right task, format, and open groups. */
const AV_TOOLS = {
  'convert-audio': {
    title: 'Convert Audio',
    lede: 'Change the audio format, or pull the sound out of a video. Nothing is uploaded.',
    settings: { task: 'convert', format: 'mp3' },
    open: ['format', 'audio']
  },
  'video-to-audio': {
    title: 'Video to Audio',
    lede: 'Extract the sound from a video as MP3, WAV, FLAC, or another audio format.',
    settings: { task: 'convert', format: 'mp3' },
    open: ['format', 'audio']
  },
  'video-to-video': {
    title: 'Video to Video',
    lede: 'Change the container or codec, compress, crop, or stabilize a video.',
    settings: { task: 'convert', format: 'mp4' },
    open: ['format', 'video']
  },
  'video-to-gif': {
    title: 'Video to GIF',
    lede: 'Make a short animated GIF from any video. Pick the start time, length, frame rate, and width.',
    settings: { task: 'clip-gif' },
    open: ['format']
  },
  'video-compressor': {
    title: 'Video compressor',
    lede: 'Make a smaller video with the Small or Medium preset. The estimated size updates as you choose.',
    settings: { task: 'convert', format: 'mp4', videoPreset: 'small' },
    open: ['format', 'video']
  },
  'noise-reduction': {
    title: 'Noise reduction',
    lede: 'Even out quiet and loud parts and shape the tone with the Sound polish controls.',
    settings: { task: 'convert', format: 'mp3' },
    open: ['format', 'polish']
  },
  'equalizer': {
    title: 'Equalizer',
    lede: 'Shape the tone with an equalizer preset before loudness. Bass, vocal, treble, and podcast presets are free.',
    settings: { task: 'convert', format: 'mp3' },
    open: ['format', 'polish']
  },
  'stabilize-video': {
    title: 'Stabilize video',
    lede: 'Reduce camera shake with the FFmpeg deshake filter. Works best on short clips.',
    settings: { task: 'convert', format: 'mp4' },
    open: ['format', 'tools']
  },
  'ringtone-maker': {
    title: 'Ringtone maker',
    lede: 'Make an audio file for a ringtone in MP3, M4A, or another audio format.',
    settings: { task: 'convert', format: 'mp3' },
    open: ['format', 'audio']
  },
  'level-volume': {
    title: 'Level volume',
    lede: 'Match loudness and even out quiet and loud parts with loudness normalization and volume balance.',
    settings: { task: 'convert', format: 'mp3' },
    open: ['format', 'polish']
  }
};
const AV_TOOL_IDS = new Set(Object.keys(AV_TOOLS));

/* Which settings groups are open. Details are native <details> elements. */
const groupOpen = { format: true, video: true, audio: false, polish: false, tools: false };

const el = (id) => document.getElementById(id);

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function cacheUi() {
  ui = {
    title: el('avTitle'),
    lede: el('avLede'),
    queueCard: el('avQueueCard'),
    avQueueMount: el('avQueueMount'),
    homeQueueMount: el('homeQueueMount'),
    homeView: el('view-home'),
    homeEmpty: el('homeEmpty'),
    formatGroup: el('avGroupFormat'),
    sumFormat: el('avSumFormat'),
    sumVideo: el('avSumVideo'),
    sumAudio: el('avSumAudio'),
    sumPolish: el('avSumPolish'),
    sumTools: el('avSumTools'),
    groups: {
      format: el('avGroupFormat'),
      video: el('avVideoSettings'),
      audio: el('avAudioSettings'),
      polish: el('avPolishSettings'),
      tools: el('avVideoTools')
    },
    dropzone: el('avDropzone'),
    fileInput: el('avFileInput'),
    queueList: el('avQueueList'),
    queueEmpty: el('avQueueEmpty'),
    queueBadge: el('avQueueBadge'),
    queueHint: el('avQueueHint'),
    clearFinishedBtn: el('avClearFinishedBtn'),
    clearQueueBtn: el('avClearQueueBtn'),
    clearQueueLabel: el('avClearQueueLabel'),
    taskGroup: el('avTaskGroup'),
    taskHelp: el('avTaskHelp'),
    formatField: el('avFormatField'),
    formatBadge: el('avFormatBadge'),
    formatHelp: el('avFormatHelp'),
    audioFormats: el('avAudioFormats'),
    videoFormats: el('avVideoFormats'),
    videoSettings: el('avVideoSettings'),
    codecGroup: el('avCodecGroup'),
    codecHelp: el('avCodecHelp'),
    presetGroup: el('avPresetGroup'),
    presetHelp: el('avPresetHelp'),
    customFields: el('avCustomFields'),
    customBitrate: el('avCustomBitrate'),
    customBitrateValue: el('avCustomBitrateValue'),
    customHeight: el('avCustomHeight'),
    estimate: el('avEstimate'),
    estimateNote: el('avEstimateNote'),
    audioSettings: el('avAudioSettings'),
    audioLosslessNote: el('avAudioLosslessNote'),
    modeField: el('avModeField'),
    modeGroup: el('avModeGroup'),
    modeHelp: el('avModeHelp'),
    bitrateField: el('avBitrateField'),
    bitrateLabel: el('avBitrateLabel'),
    bitrateGroup: el('avBitrateGroup'),
    rateGroup: el('avRateGroup'),
    channelsGroup: el('avChannelsGroup'),
    channelsHelp: el('avChannelsHelp'),
    polishSettings: el('avPolishSettings'),
    loudnessGroup: el('avLoudnessGroup'),
    balanceGroup: el('avBalanceGroup'),
    eqGroup: el('avEqGroup'),
    gifSettings: el('avGifSettings'),
    gifStart: el('avGifStart'),
    gifLength: el('avGifLength'),
    gifFps: el('avGifFps'),
    gifWidth: el('avGifWidth'),
    splitSettings: el('avSplitSettings'),
    splitSeconds: el('avSplitSeconds'),
    subsSettings: el('avSubsSettings'),
    videoTools: el('avVideoTools'),
    crop: el('avCrop'),
    stabilize: el('avStabilize'),
    burnSubs: el('avBurnSubs'),
    subtitleSelect: el('avSubtitleSelect'),
    mergeBtn: el('avMergeBtn'),
    mergeHelp: el('avMergeHelp'),
    actionNote: el('avActionNote'),
    convertBtn: el('avConvertBtn'),
    ctaLabel: el('avCtaLabel'),
    ctaIcon: el('avCtaIcon'),
    ctaJob: el('avCtaJob'),
    ctaPct: el('avCtaPct'),
    ctaFill: el('avCtaFill'),
    historyList: el('avHistoryList'),
    historyClearBtn: el('avHistoryClearBtn')
  };
}

function syncInput(input, value) {
  if (!input) return;
  const next = String(value);
  if (input.value !== next) input.value = next;
}

function syncRangeProgress(input) {
  if (!input) return;
  const min = Number(input.min) || 0;
  const max = Number(input.max) || 100;
  const value = Number(input.value) || 0;
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
  input.style.setProperty('--range-progress', `${Math.max(0, Math.min(100, percent))}%`);
}

function renderPills(container, items, activeValue, onSelect) {
  if (!container) return;
  container.replaceChildren();
  let hasActive = false;
  const buttons = items.map((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'radio');
    button.dataset.value = String(item.value);
    button.textContent = item.label;
    const active = item.value !== null && item.value !== undefined && String(item.value) === String(activeValue);
    if (active) hasActive = true;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-checked', String(active));
    button.disabled = Boolean(item.disabled);
    if (item.title) button.title = item.title;
    button.tabIndex = active ? 0 : -1;
    if (!item.disabled) button.addEventListener('click', () => onSelect(item.value));
    container.append(button);
    return button;
  });
  if (!hasActive) {
    const first = buttons.find((button) => !button.disabled);
    if (first) first.tabIndex = 0;
  }
}

function modeHelp(mode, format, modes) {
  const info = BITRATE_MODES.find((item) => item.id === mode);
  if (!info) return '';
  if (format && format.kind === 'audio' && format.lossless) return '';
  const parts = [info.help];
  if (mode === 'vbr') parts.push('VBR maps the selected target to the encoder quality scale.');
  if (!modes.includes(mode)) parts.push(`Not available for ${format ? format.label : 'this format'} in this build.`);
  return parts.join(' ');
}

/* ---------- Settings changes ---------- */

function setFormat(formatId) {
  const format = getFormat(formatId);
  if (!format) return;
  const s = av.settings;
  s.format = formatId;
  if (format.kind === 'video') {
    if (!codecAllowed(formatId, s.videoCodec)) s.videoCodec = defaultVideoCodec(formatId);
  }
  const modes = modesForFormat(formatId);
  if (format.kind === 'video' || !format.lossless) {
    if (!modes.includes(s.bitrateMode)) s.bitrateMode = modes[0] || 'cbr';
  }
  if (s.sampleRate !== 'auto' && Number(s.sampleRate) > maxSampleRate(formatId)) s.sampleRate = 'auto';
  if (s.channels === '5.1' && !supports51(formatId)) s.channels = 'auto';
  if (format.kind === 'video') groupOpen.video = true;
  else groupOpen.audio = true;
  renderAv();
}

function setSetting(key, value) {
  av.settings[key] = value;
  if (key === 'task') {
    groupOpen.format = true;
    if (value === 'clip-gif' || value === 'split-time') {
      groupOpen.video = false;
      groupOpen.audio = false;
      groupOpen.polish = false;
      groupOpen.tools = false;
    } else {
      const current = getFormat(av.settings.format);
      if (current && current.kind === 'video') groupOpen.video = true;
      else groupOpen.audio = true;
    }
  }
  renderAv();
}

function describeAvSetup(settings, category) {
  const task = settings.task || 'convert';
  if (task === 'clip-gif') return `GIF clip · ${settings.gifLength}s · ${settings.gifFps} fps · ${settings.gifWidth}px`;
  if (task === 'split-time') return `Split every ${settings.splitSeconds}s`;
  if (task === 'extract-subs') return 'Extract subtitles · SRT';
  const format = getFormat(settings.format) || AUDIO_FORMATS.mp3;
  if (format.kind === 'video') {
    const preset = VIDEO_PRESETS[settings.videoPreset] || VIDEO_PRESETS.medium;
    const codecId = format.codecs.includes(settings.videoCodec) ? settings.videoCodec : format.codecs[0];
    const codec = VIDEO_CODECS[codecId] ? VIDEO_CODECS[codecId].label : codecId;
    const base = preset.copy ? `${format.label} · Copy video` : `${format.label} · ${codec} · ${preset.label}`;
    return settings.customMaxHeight && String(settings.customMaxHeight) !== '1080' && preset.id === 'custom'
      ? `${base} · ${settings.customMaxHeight}p`
      : base;
  }
  if (format.lossless) {
    return `${format.label} · Lossless`;
  }
  let summary = `${format.label} · ${settings.bitrateKbps} kbps ${String(settings.bitrateMode || 'cbr').toUpperCase()}`;
  if (settings.sampleRate !== 'auto') summary += ` · ${settings.sampleRate} Hz`;
  if (settings.channels !== 'auto') summary += ` · ${settings.channels === '5.1' ? '5.1' : settings.channels} ch`;
  return summary;
}

function captureAvSetup() {
  const settings = { ...defaultAvSettings(), ...av.settings, subtitleFileId: null, burnSubtitles: false };
  const format = getFormat(settings.format) || AUDIO_FORMATS.mp3;
  const task = settings.task || 'convert';
  const category = task !== 'convert' || format.kind === 'video' ? 'video' : 'audio';
  const icon = task === 'clip-gif' ? 'GIF'
    : task === 'split-time' ? 'SPL'
      : task === 'extract-subs' ? 'SRT'
        : format.label.toUpperCase();
  let summary = describeAvSetup(settings, category);
  if (task === 'convert') {
    const polish = [];
    if (settings.eq && settings.eq !== 'off') polish.push((EQ_PRESETS[settings.eq] || {}).label || settings.eq);
    if (settings.loudness && settings.loudness !== 'off') polish.push(`${settings.loudness} LUFS`);
    if (settings.balance && settings.balance !== 'off') polish.push(`Balance ${settings.balance}`);
    if (polish.length) summary += ` · ${polish.join(' · ')}`;
  }
  return { category, summary, icon, settings };
}

function applyAvSetup(preset) {
  const source = preset && preset.settings;
  if (!source || typeof source !== 'object') return false;
  const defaults = defaultAvSettings();
  const next = defaultAvSettings();
  Object.keys(defaults).forEach((key) => {
    if (key === 'subtitleFileId' || key === 'burnSubtitles') return;
    if (!Object.prototype.hasOwnProperty.call(source, key)) return;
    const fallback = defaults[key];
    const value = source[key];
    if (typeof fallback === 'number') {
      const numeric = Number(value);
      if (Number.isFinite(numeric)) next[key] = numeric;
    } else if (typeof fallback === 'boolean') {
      next[key] = Boolean(value);
    } else if (typeof value === 'string') {
      next[key] = value;
    }
  });
  if (!getFormat(next.format)) return false;
  if (!TASKS.some((item) => item.id === next.task)) next.task = 'convert';
  next.subtitleFileId = null;
  next.burnSubtitles = false;
  const format = getFormat(next.format);
  if (format.kind === 'video' && !codecAllowed(next.format, next.videoCodec)) next.videoCodec = defaultVideoCodec(next.format);
  const modes = modesForFormat(next.format);
  if ((format.kind === 'video' || !format.lossless) && !modes.includes(next.bitrateMode)) next.bitrateMode = modes[0] || 'cbr';
  if (next.sampleRate !== 'auto' && Number(next.sampleRate) > maxSampleRate(next.format)) next.sampleRate = 'auto';
  if (next.channels === '5.1' && !supports51(next.format)) next.channels = 'auto';
  Object.assign(av.settings, next);

  const category = preset.category === 'video' ? 'video' : 'audio';
  let toolId = category === 'video' ? 'video-to-video' : 'convert-audio';
  if (next.task === 'clip-gif') toolId = 'video-to-gif';
  else if (next.task === 'extract-subs') toolId = 'video-to-audio';
  state.activeToolId = toolId;
  const conf = AV_TOOLS[toolId];
  if (ui && conf) {
    ui.title.textContent = conf.title;
    ui.lede.textContent = conf.lede;
  }

  Object.keys(groupOpen).forEach((key) => { groupOpen[key] = false; });
  groupOpen.format = true;
  if (next.task === 'convert') {
    if (format.kind === 'video') {
      groupOpen.video = true;
      if ((next.crop || '').trim() || next.stabilize) groupOpen.tools = true;
    } else {
      groupOpen.audio = true;
    }
    if (next.loudness !== 'off' || next.eq !== 'off' || next.balance !== 'off') groupOpen.polish = true;
  }
  return true;
}

function openAvTool(toolId) {
  const conf = AV_TOOLS[toolId];
  if (!conf) return;
  const s = av.settings;
  Object.assign(s, conf.settings || {});
  const format = getFormat(s.format);
  if (format) {
    if (format.kind === 'video' && !codecAllowed(s.format, s.videoCodec)) s.videoCodec = defaultVideoCodec(s.format);
    const modes = modesForFormat(s.format);
    if (format.kind === 'video' || !format.lossless) {
      if (!modes.includes(s.bitrateMode)) s.bitrateMode = modes[0] || 'cbr';
    }
    if (s.sampleRate !== 'auto' && Number(s.sampleRate) > maxSampleRate(s.format)) s.sampleRate = 'auto';
    if (s.channels === '5.1' && !supports51(s.format)) s.channels = 'auto';
  }
  const open = new Set(conf.open || ['format']);
  open.add('format');
  Object.keys(groupOpen).forEach((key) => {
    groupOpen[key] = open.has(key);
  });
  if (ui) {
    if (ui.title) ui.title.textContent = conf.title;
    if (ui.lede) ui.lede.textContent = conf.lede;
  }
  renderAv();
  logEvent(`Audio/video tool: ${toolId}`);
}

/* ---------- Queue cards ---------- */

function statusText(job) {
  if (job.status === 'converting') return 'Converting';
  if (job.status === 'done') return 'Done';
  if (job.status === 'error') return 'Failed';
  if (job.status === 'cancelled') return 'Cancelled';
  return 'Queued';
}

function targetSummary(job) {
  const s = av.settings;
  if (job.status === 'done' && job.outputFormatLabel) {
    return job.outputs.length > 1
      ? `→ ${job.outputFormatLabel} · ${job.outputs.length} parts`
      : `→ ${job.outputFormatLabel}`;
  }
  if (job.cueTrack) return `→ ${String(job.cueTrack.outputFormat).toUpperCase()} · CUE track`;
  if (job.kind === 'merge') {
    const format = getFormat(s.format);
    return `→ ${format ? format.label : 'Output'} · stream copy`;
  }
  const task = job.fixedOperation || s.task;
  if (task === 'clip-gif') return '→ GIF clip';
  if (task === 'split-time') return `→ parts every ${s.splitSeconds || 60}s · stream copy`;
  if (task === 'extract-subs') return '→ SRT subtitles';
  const format = getFormat(s.format);
  if (!format) return '';
  if (format.kind === 'video') {
    const preset = VIDEO_PRESETS[s.videoPreset] || VIDEO_PRESETS.medium;
    const codecId = format.codecs.includes(s.videoCodec) ? s.videoCodec : format.codecs[0];
    if (preset.copy) return `→ ${format.label} · Copy video · ${s.bitrateKbps}k audio`;
    const codecName = VIDEO_CODECS[codecId] ? VIDEO_CODECS[codecId].label : codecId;
    return `→ ${format.label} · ${codecName} · ${preset.label}`;
  }
  if (format.lossless) return `→ ${format.label} · Lossless`;
  return `→ ${format.label} · ${s.bitrateKbps}k ${String(s.bitrateMode || '').toUpperCase()}`;
}

function buildThumb(job) {
  const wrap = make('span', 'av-job-thumb');
  wrap.setAttribute('aria-hidden', 'true');
  const meta = job.meta;
  const likelyVideo = Boolean(meta && meta.hasVideo);
  const loadingMeta = job.metaStatus === 'loading';

  if (job.thumbFailed || job.metaStatus === 'failed') {
    wrap.classList.add('is-fallback');
    wrap.append(icon(job.kind === 'merge' ? 'layers' : (likelyVideo ? 'video' : 'audio'), 20));
    return wrap;
  }
  if (job.kind === 'merge') {
    wrap.classList.add('is-fallback');
    wrap.append(icon('layers', 20));
    return wrap;
  }
  if (likelyVideo && job.thumbUrl && job.thumbLoaded) {
    wrap.classList.add('is-loaded');
    const img = document.createElement('img');
    img.src = job.thumbUrl;
    img.alt = '';
    img.draggable = false;
    wrap.append(img);
    return wrap;
  }
  if (likelyVideo) {
    wrap.append(make('span', 'skeleton av-thumb-skeleton'));
    return wrap;
  }
  if (loadingMeta) {
    wrap.append(make('span', 'skeleton av-thumb-skeleton'));
    return wrap;
  }
  wrap.classList.add('is-fallback');
  wrap.append(icon('audio', 20));
  return wrap;
}

function buildJobMeta(job) {
  const line = make('div', 'av-job-meta');
  if (job.metaStatus === 'loading' || (job.metaStatus === 'idle' && job.kind !== 'merge')) {
    const sk1 = make('span', 'skeleton av-sk-line av-sk-line--wide');
    const sk2 = make('span', 'skeleton av-sk-line');
    line.classList.add('is-loading');
    line.append(sk1, sk2);
    return line;
  }
  if (job.kind === 'merge') {
    line.append(make('span', 'av-meta-text', `Stream copy · ${plural(job.inputs.length, 'input', 'inputs')} · ${formatBytes(job.fileSize)}`));
    return line;
  }
  if (job.meta) {
    line.append(make('span', 'av-meta-text', describeMeta(job, job.sourceExt)));
    if (job.cueTrack) line.append(make('span', 'av-meta-tag', 'CUE'));
    if (job.meta.hdrType) line.append(make('span', 'av-meta-tag av-meta-tag--hdr', job.meta.hdrType));
  } else {
    line.append(make('span', 'av-meta-text', `${(job.sourceExt || 'file').toUpperCase()} · metadata unavailable`));
  }
  return line;
}

function actionButton(action, job, iconName, text) {
  const button = make('button', `av-job-btn av-job-btn--${action}`);
  button.type = 'button';
  button.dataset.avAction = action;
  button.dataset.avId = String(job.id);
  button.setAttribute('aria-label', `${text} ${job.fileName || job.sourceName || 'job'}`);
  button.append(icon(iconName, 14), make('span', '', text));
  return button;
}

function buildProgress(job) {
  const row = make('div', 'av-job-progress');
  const percent = job.status === 'done' ? 100 : (job.status === 'converting' ? Math.round(Math.max(0, Math.min(1, job.progress)) * 100) : 0);
  const track = make('span', 'av-progress-track');
  const fill = make('span', 'av-progress-fill');
  fill.style.width = `${percent}%`;
  track.style.setProperty('--av-progress', `${percent}%`);
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', '100');
  track.setAttribute('aria-valuenow', String(percent));
  track.append(fill);
  let label = 'Waiting';
  if (job.status === 'converting') label = `${percent}%`;
  else if (job.status === 'done') label = 'Done';
  else if (job.status === 'error') label = 'Stopped';
  else if (job.status === 'cancelled') label = 'Cancelled';
  row.append(track, make('span', 'av-progress-label', label));
  return row;
}

function buildJobCard(job) {
  const card = make('article', `av-job-card is-${job.status}`);
  card.dataset.avJob = String(job.id);
  card.setAttribute('role', 'listitem');
  card.setAttribute('aria-label', job.fileName || job.sourceName || 'Media job');

  const row = make('div', 'av-job-row');
  row.append(buildThumb(job));

  const copy = make('div', 'av-job-copy');
  const top = make('div', 'av-job-top');
  const name = make('p', 'av-job-name', job.kind === 'merge' ? job.fileName : (job.fileName || job.sourceName));
  name.title = job.kind === 'merge' ? job.fileName : (job.sourceName || job.fileName || '');
  const status = make('span', `av-status is-${job.status}`, statusText(job));
  top.append(name, status);
  copy.append(top, buildJobMeta(job));
  const target = make('p', 'av-job-target', targetSummary(job));
  copy.append(target);
  copy.append(buildProgress(job));

  if (job.status === 'error' && job.error) {
    const error = make('p', 'av-job-error');
    error.append(icon('alert', 14), make('span', '', job.error));
    copy.append(error);
  }
  if (job.status === 'cancelled') {
    copy.append(make('p', 'av-job-note', 'Cancelled before it finished. Press Retry to run it again.'));
  }

  const actions = make('div', 'av-job-actions');
  if (job.status === 'converting') actions.append(actionButton('cancel', job, 'x', 'Cancel'));
  else if (job.status === 'queued') actions.append(actionButton('cancel', job, 'x', 'Cancel'));
  else if (job.status === 'error' || job.status === 'cancelled') {
    actions.append(actionButton('retry', job, 'arrow-right', 'Retry'), actionButton('remove', job, 'x', 'Remove'));
  } else {
    actions.append(actionButton('remove', job, 'x', 'Remove'));
  }
  row.append(copy, actions);
  card.append(row);

  if (job.status === 'done' && job.outputs.length) {
    if (job.outputs.length > 1) {
      card.append(buildOutputBundleControls(avOutputGroup(job)));
    } else {
      const list = make('div', 'av-output-list');
      job.outputs.forEach((output) => {
        const link = document.createElement('a');
        link.className = 'av-download';
        link.href = output.url;
        link.download = output.name;
        link.title = `Download ${output.name}`;
        link.append(icon('download', 14), make('span', 'av-download-name', output.name), make('span', 'av-download-size', formatBytes(output.size)));
        list.append(link);
      });
      card.append(list);
    }
  }
  return card;
}

function buildPendingCueCard(cue) {
  const card = make('article', 'av-job-card is-pending av-cue-card');
  card.dataset.avCue = String(cue.id);
  card.setAttribute('role', 'listitem');
  const row = make('div', 'av-job-row');
  const thumb = make('span', 'av-job-thumb is-fallback');
  thumb.append(icon('layers', 20));
  const copy = make('div', 'av-job-copy');
  const top = make('div', 'av-job-top');
  top.append(make('p', 'av-job-name', cue.name), make('span', `av-status is-${cue.status === 'error' ? 'error' : 'pending'}`, cue.status === 'error' ? 'CUE error' : (cue.status === 'loading' ? 'Reading CUE' : 'Needs audio')));
  copy.append(top);
  if (cue.status === 'loading') {
    const line = make('div', 'av-job-meta is-loading');
    line.append(make('span', 'skeleton av-sk-line av-sk-line--wide'), make('span', 'skeleton av-sk-line'));
    copy.append(line);
  } else {
    copy.append(make('p', cue.status === 'error' ? 'av-job-error' : 'av-job-note', cue.error || 'Add the audio file named in this CUE sheet to split it into tracks.'));
  }
  const actions = make('div', 'av-job-actions');
  const remove = make('button', 'av-job-btn av-job-btn--remove');
  remove.type = 'button';
  remove.dataset.avCueRemove = String(cue.id);
  remove.setAttribute('aria-label', `Remove CUE sheet ${cue.name}`);
  remove.append(icon('x', 14), make('span', '', 'Remove'));
  actions.append(remove);
  row.append(thumb, copy, actions);
  card.append(row);
  return card;
}

/* ---------- Render sections ---------- */

function renderQueue() {
  const jobs = av.jobs.filter((job) => !job.hidden);
  const fragment = document.createDocumentFragment();
  jobs.forEach((job) => fragment.append(buildJobCard(job)));
  av.pendingCues.forEach((cue) => fragment.append(buildPendingCueCard(cue)));
  const total = jobs.length + av.pendingCues.length;
  ui.queueList.replaceChildren(fragment);
  ui.queueList.hidden = total === 0;
  ui.queueEmpty.hidden = total !== 0;

  /* The badge shows real state: active, queued, done, and stopped counts. */
  const active = jobs.filter((job) => job.status === 'converting').length;
  const queued = jobs.filter((job) => job.status === 'queued').length + av.pendingCues.filter((cue) => cue.status !== 'error').length;
  const done = jobs.filter((job) => job.status === 'done').length;
  const stopped = jobs.filter((job) => ['error', 'cancelled'].includes(job.status)).length + av.pendingCues.filter((cue) => cue.status === 'error').length;
  if (total === 0) {
    ui.queueBadge.textContent = '0 items';
  } else {
    const parts = [];
    if (active) parts.push(`${active} active`);
    if (queued) parts.push(`${queued} queued`);
    if (done) parts.push(`${done} done`);
    if (stopped) parts.push(`${stopped} stopped`);
    ui.queueBadge.textContent = parts.join(' · ');
  }

  syncQueuePlacement();
  refreshQueueCounts();

  if (av.processing) {
    ui.queueHint.textContent = `Working on file ${Math.min(av.runFinished + 1, Math.max(av.runTotal, 1))} of ${Math.max(av.runTotal, 1)}. Jobs keep running when you switch views. Cancel any job from its card.`;
  } else if (total === 0) {
    ui.queueHint.textContent = 'Add files to get started. Jobs run one at a time in this tab, and files never leave your device.';
  } else {
    ui.queueHint.textContent = 'Jobs run one at a time. Cancel any job from its card; other queued jobs keep going.';
  }

  const hasFinished = jobs.some((job) => ['done', 'error', 'cancelled'].includes(job.status));
  ui.clearFinishedBtn.hidden = !hasFinished || av.processing;
  ui.clearFinishedBtn.disabled = av.processing;
  ui.clearQueueBtn.disabled = av.processing || total === 0;
}

/* The queue card is shared by Home and the AV workspace. */
function syncQueuePlacement() {
  if (!ui || !ui.queueCard) return;
  const avTotal = av.jobs.filter((job) => !job.hidden).length + av.pendingCues.length;
  /* Unified queue: audio/video jobs plus image jobs plus PDF jobs. */
  const total = avTotal + state.order.length + pdf.jobs.length + (state.restoring ? 1 : 0);
  const home = state.view === 'home';
  if (ui.homeView) ui.homeView.classList.toggle('home-view--queued', total > 0);
  if (ui.homeEmpty) ui.homeEmpty.hidden = total !== 0;
  if (home) {
    if (avTotal > 0) {
      if (ui.homeQueueMount && ui.queueCard.parentElement !== ui.homeQueueMount) ui.homeQueueMount.append(ui.queueCard);
      ui.queueCard.hidden = false;
    } else {
      if (ui.avQueueMount && ui.queueCard.parentElement !== ui.avQueueMount) ui.avQueueMount.append(ui.queueCard);
      ui.queueCard.hidden = true;
    }
  } else {
    if (ui.avQueueMount && ui.queueCard.parentElement !== ui.avQueueMount) ui.avQueueMount.append(ui.queueCard);
    ui.queueCard.hidden = false;
  }
}

function onViewChange() {
  syncQueuePlacement();
}

function syncGroupOpen() {
  Object.entries(ui.groups).forEach(([key, details]) => {
    if (!details || details.hidden) return;
    if (details.open !== groupOpen[key]) details.open = groupOpen[key];
  });
}

function renderGroupSummaries() {
  const s = av.settings;
  const format = getFormat(s.format) || AUDIO_FORMATS.mp3;
  const taskInfo = TASKS.find((item) => item.id === s.task);
  const taskLabel = taskInfo ? taskInfo.label : 'Convert';
  const videoOutput = s.task === 'convert' && format.kind === 'video';

  if (s.task === 'convert') {
    ui.sumFormat.textContent = `${taskLabel} · ${format.label}${format.lossless ? ' · Lossless' : ''}`;
  } else {
    ui.sumFormat.textContent = taskLabel;
  }

  if (format.kind === 'video') {
    const preset = VIDEO_PRESETS[s.videoPreset] || VIDEO_PRESETS.medium;
    const codecId = format.codecs.includes(s.videoCodec) ? s.videoCodec : format.codecs[0];
    const codecName = VIDEO_CODECS[codecId] ? VIDEO_CODECS[codecId].label : codecId;
    ui.sumVideo.textContent = preset.copy ? `Copy video · ${s.bitrateKbps}k audio` : `${codecName} · ${preset.label}`;
  } else {
    ui.sumVideo.textContent = 'Only for video output';
  }

  if (s.task === 'convert') {
    if (format.kind === 'audio' && format.lossless) {
      ui.sumAudio.textContent = `${format.label} · Lossless`;
    } else {
      const modeText = String(s.bitrateMode || '').toUpperCase();
      const rateText = s.sampleRate === 'auto' ? 'Auto rate' : `${s.sampleRate} Hz`;
      const channelInfo = CHANNEL_OPTIONS.find((item) => item.value === s.channels);
      const channelText = s.channels === 'auto' ? 'Auto channels' : (channelInfo ? channelInfo.label : s.channels);
      ui.sumAudio.textContent = format.kind === 'video'
        ? `${s.bitrateKbps}k ${modeText} · ${channelText}`
        : `${s.bitrateKbps}k ${modeText} · ${rateText}`;
    }
  } else {
    ui.sumAudio.textContent = 'Only for Convert';
  }

  const loud = s.loudness === 'off' ? 'Loudness off' : `${s.loudness} LUFS`;
  const eqLabel = (EQ_PRESETS[s.eq] || EQ_PRESETS.off).label;
  const balance = s.balance === 'off' ? '' : ` · Balance ${s.balance}`;
  ui.sumPolish.textContent = s.task === 'convert' ? `${loud} · ${eqLabel}${balance}` : 'Only for Convert';

  if (videoOutput) {
    const bits = [];
    if ((s.crop || '').trim()) bits.push('Crop set');
    if (s.stabilize) bits.push('Stabilize on');
    if (s.burnSubtitles) bits.push('Subtitles on');
    ui.sumTools.textContent = bits.length ? bits.join(' · ') : 'Crop, stabilize, subtitles, merge';
  } else {
    ui.sumTools.textContent = 'Only for video output';
  }
}

function renderControls() {
  const s = av.settings;
  const task = s.task;
  const format = getFormat(s.format) || AUDIO_FORMATS.mp3;
  const videoOutput = task === 'convert' && format.kind === 'video';
  const losslessAudio = task === 'convert' && format.kind === 'audio' && format.lossless;

  renderPills(ui.taskGroup, TASKS.map((item) => ({ value: item.id, label: item.label })), task, (value) => setSetting('task', value));
  ui.taskHelp.textContent = (TASKS.find((item) => item.id === task) || {}).help || '';

  ui.formatField.hidden = task !== 'convert';
  ui.gifSettings.hidden = task !== 'clip-gif';
  ui.splitSettings.hidden = task !== 'split-time';
  ui.subsSettings.hidden = task !== 'extract-subs';
  ui.videoSettings.hidden = !videoOutput;
  ui.audioSettings.hidden = task !== 'convert';
  ui.polishSettings.hidden = task !== 'convert';
  ui.videoTools.hidden = !videoOutput;

  renderPills(
    ui.audioFormats,
    AUDIO_FORMAT_ORDER.map((id) => ({ value: id, label: AUDIO_FORMATS[id].label, title: AUDIO_FORMATS[id].help })),
    s.format,
    (value) => setFormat(value)
  );
  renderPills(
    ui.videoFormats,
    VIDEO_FORMAT_ORDER.map((id) => ({ value: id, label: VIDEO_FORMATS[id].label, title: VIDEO_FORMATS[id].help })),
    s.format,
    (value) => setFormat(value)
  );

  if (task === 'clip-gif') ui.formatBadge.textContent = 'GIF';
  else if (task === 'split-time') ui.formatBadge.textContent = 'Stream copy';
  else if (task === 'extract-subs') ui.formatBadge.textContent = 'SRT';
  else ui.formatBadge.textContent = losslessAudio ? `${format.label} · Lossless` : format.label;

  ui.formatHelp.textContent = task === 'convert' ? `${format.help}${losslessAudio ? ' Lossless is always free.' : ''}` : '';

  /* Video compression controls */
  if (videoOutput) {
    const allowed = new Set(format.codecs);
    renderPills(
      ui.codecGroup,
      VIDEO_CODEC_ORDER.map((id) => ({
        value: id,
        label: VIDEO_CODECS[id].label,
        disabled: !allowed.has(id),
        title: allowed.has(id) ? VIDEO_CODECS[id].help : `${VIDEO_CODECS[id].label} is not available in ${format.label}. Pick WebM for VP9.`
      })),
      s.videoCodec,
      (value) => setSetting('videoCodec', value)
    );
    ui.codecHelp.textContent = VIDEO_CODECS[s.videoCodec] ? VIDEO_CODECS[s.videoCodec].help : '';
    renderPills(
      ui.presetGroup,
      ['small', 'medium', 'large', 'custom', 'copy'].map((id) => ({ value: id, label: VIDEO_PRESETS[id].label, title: VIDEO_PRESETS[id].help })),
      s.videoPreset,
      (value) => setSetting('videoPreset', value)
    );
    ui.presetHelp.textContent = (VIDEO_PRESETS[s.videoPreset] || VIDEO_PRESETS.medium).help;
    ui.customFields.hidden = s.videoPreset !== 'custom';
    if (s.videoPreset === 'custom') {
      syncInput(ui.customBitrate, s.customVideoKbps);
      ui.customBitrateValue.textContent = `${(Number(s.customVideoKbps) / 1000).toFixed(1)} Mbps`;
      syncRangeProgress(ui.customBitrate);
      syncInput(ui.customHeight, s.customMaxHeight);
    }
  }

  /* Audio controls */
  const modes = modesForFormat(s.format);
  const modeAvailable = modes.includes(s.bitrateMode);
  renderPills(
    ui.modeGroup,
    BITRATE_MODES.map((item) => ({
      value: item.id,
      label: item.label,
      disabled: !modes.includes(item.id),
      title: modes.includes(item.id) ? item.help : `Not available for ${format.label} in this build.`
    })),
    modeAvailable ? s.bitrateMode : '',
    (value) => setSetting('bitrateMode', value)
  );
  ui.modeField.hidden = losslessAudio;
  ui.bitrateField.hidden = losslessAudio;
  ui.audioLosslessNote.hidden = !losslessAudio;
  if (!losslessAudio) {
    renderPills(
      ui.bitrateGroup,
      BITRATE_OPTIONS.map((item) => ({ value: item.kbps, label: item.label })),
      s.bitrateKbps,
      (value) => setSetting('bitrateKbps', Number(value))
    );
    ui.modeHelp.textContent = modeHelp(modeAvailable ? s.bitrateMode : (modes[0] || ''), format, modes);
    ui.bitrateLabel.textContent = s.bitrateMode === 'vbr' ? 'Bitrate target' : 'Audio bitrate';
  } else {
    ui.modeHelp.textContent = '';
  }

  renderPills(
    ui.rateGroup,
    SAMPLE_RATES.map((item) => {
      const unsupported = item.value !== 'auto' && Number(item.value) > maxSampleRate(s.format);
      return {
        value: item.value,
        label: item.label,
        disabled: unsupported,
        title: unsupported ? `${format.label} does not support ${item.label} in this build.` : undefined
      };
    }),
    s.sampleRate,
    (value) => setSetting('sampleRate', value)
  );
  const can51 = supports51(s.format);
  renderPills(
    ui.channelsGroup,
    CHANNEL_OPTIONS.map((item) => ({
      value: item.value,
      label: item.label,
      disabled: item.value === '5.1' && !can51,
      title: item.value === '5.1' && !can51 ? `${format.label} does not support 5.1 channels in this build.` : undefined
    })),
    s.channels,
    (value) => setSetting('channels', value)
  );
  ui.channelsHelp.textContent = s.channels === '5.1'
    ? '5.1 uses six channels: front left and right, center, low frequency, and surround left and right.'
    : 'Auto keeps the source channel count. Mono and stereo are available for every format.';

  renderPills(ui.loudnessGroup, LOUDNESS_OPTIONS, s.loudness, (value) => setSetting('loudness', value));
  renderPills(ui.balanceGroup, BALANCE_OPTIONS, s.balance, (value) => setSetting('balance', value));
  renderPills(
    ui.eqGroup,
    EQ_ORDER.map((id) => ({ value: id, label: EQ_PRESETS[id].label, title: EQ_PRESETS[id].filters.length ? 'Applies equalizer filters before loudness.' : 'No equalizer filters.' })),
    s.eq,
    (value) => setSetting('eq', value)
  );

  /* Video tools */
  syncInput(ui.crop, s.crop);
  ui.stabilize.checked = Boolean(s.stabilize);
  if (!av.subtitleFiles.length && s.burnSubtitles) s.burnSubtitles = false;
  ui.burnSubs.checked = Boolean(s.burnSubtitles);
  ui.burnSubs.disabled = av.subtitleFiles.length === 0;
  ui.subtitleSelect.replaceChildren();
  const none = document.createElement('option');
  none.value = '';
  none.textContent = av.subtitleFiles.length ? 'Pick a subtitle file' : 'Add an SRT, VTT, or ASS file';
  ui.subtitleSelect.append(none);
  av.subtitleFiles.forEach((sub) => {
    const option = document.createElement('option');
    option.value = String(sub.id);
    option.textContent = sub.name;
    ui.subtitleSelect.append(option);
  });
  const selectedSub = av.subtitleFiles.find((sub) => sub.id === s.subtitleFileId);
  if (!selectedSub && s.subtitleFileId != null) s.subtitleFileId = null;
  ui.subtitleSelect.value = selectedSub ? String(selectedSub.id) : '';
  ui.subtitleSelect.disabled = av.subtitleFiles.length === 0;

  /* Other tasks */
  syncInput(ui.gifStart, s.gifStart);
  syncInput(ui.gifLength, s.gifLength);
  syncInput(ui.gifFps, s.gifFps);
  syncInput(ui.gifWidth, s.gifWidth);
  syncInput(ui.splitSeconds, s.splitSeconds);

  const mergeSources = av.jobs.filter((job) => job.kind === 'media' && !job.hidden && job.file).length;
  ui.mergeBtn.disabled = av.processing || mergeSources < 2;
  ui.mergeHelp.textContent = mergeSources < 2
    ? 'Add 2 or more audio/video files to merge. Pending CUE sheets and subtitle files are not included.'
    : `Joins ${plural(mergeSources, 'queued file', 'queued files')} in queue order into ${format.label} using stream copy. Streams are not re-encoded, so HDR10, HLG, and HDR10+ data stay intact. Inputs must share codec and format.`;

  renderGroupSummaries();
  syncGroupOpen();
}

function renderEstimate() {
  const s = av.settings;
  const format = getFormat(s.format);
  if (s.task !== 'convert') {
    ui.estimate.textContent = 'Estimated size applies to Convert only.';
    ui.estimateNote.textContent = 'Clip to GIF, Split by time, and Extract subtitles use other rules.';
    return;
  }
  const estimate = estimateBatch();
  const isVideo = Boolean(format && format.kind === 'video');
  if (!estimate) {
    ui.estimate.textContent = isVideo ? 'Add a video to see an estimate.' : 'Add media to see an estimate.';
    ui.estimateNote.textContent = 'Estimate uses duration × video and audio bitrate. Real files can be smaller or larger.';
    return;
  }
  const lossless = Boolean(format && format.kind === 'audio' && format.lossless);
  if (estimate.counted === 0) {
    if (estimate.pending > 0) ui.estimate.textContent = 'Reading files…';
    else if (lossless) ui.estimate.textContent = 'No estimate for lossless audio.';
    else ui.estimate.textContent = 'No estimate available yet.';
  } else {
    ui.estimate.textContent = `~${formatBytes(estimate.bytes)}${estimate.pending ? ' (still reading some files)' : ''}`;
  }
  ui.estimateNote.textContent = isVideo && s.videoPreset === 'copy'
    ? 'Stream copy keeps roughly the source video size; audio is still encoded. Real files can differ.'
    : 'Estimate uses duration × video and audio bitrate. Real files can be smaller or larger.';
}

function renderCta() {
  const s = av.settings;
  const task = s.task;
  const visible = av.jobs.filter((job) => !job.hidden);
  const queued = visible.filter((job) => job.status === 'queued');
  const retryable = visible.filter((job) => ['error', 'cancelled'].includes(job.status));
  const activeJob = av.activeJobId != null ? av.jobs.find((job) => job.id === av.activeJobId) : null;
  const active = Boolean(av.processing && activeJob && activeJob.status === 'converting');
  const button = ui.convertBtn;

  if (active) {
    const percent = Math.round(Math.max(0, Math.min(1, activeJob.progress)) * 100);
    button.classList.add('is-converting');
    button.classList.remove('is-done');
    button.disabled = false;
    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-disabled', 'true');
    button.setAttribute('aria-label', `${activeJob.fileName || activeJob.sourceName} ${percent}% done`);
    ui.ctaJob.textContent = activeJob.fileName || activeJob.sourceName || 'Converting';
    ui.ctaJob.title = activeJob.fileName || activeJob.sourceName || '';
    ui.ctaPct.textContent = `${percent}%`;
    ui.ctaFill.style.width = `${(Math.max(0, Math.min(1, activeJob.progress)) * 100).toFixed(2)}%`;
    ui.actionNote.textContent = `Converting file ${Math.min(av.runFinished + 1, Math.max(av.runTotal, 1))} of ${Math.max(av.runTotal, 1)}. Keep this tab open.`;
    return;
  }

  const set = (label, iconName, disabled, done, note) => {
    button.classList.remove('is-converting');
    button.classList.toggle('is-done', Boolean(done));
    button.disabled = Boolean(disabled);
    button.setAttribute('aria-busy', 'false');
    button.setAttribute('aria-disabled', String(Boolean(disabled)));
    button.removeAttribute('aria-label');
    ui.ctaLabel.textContent = label;
    ui.ctaIcon.setAttribute('href', `#icon-${iconName}`);
    ui.actionNote.textContent = note;
  };

  if (av.processing && !active) {
    set('Preparing next job…', 'arrow-right', true, false, 'Getting the next queued file ready.');
    return;
  }

  if (!visible.length) {
    set(task === 'convert' ? 'Convert files' : 'Run task', 'arrow-right', true, false, 'Add audio or video files to get started. Audio formats extract sound from video.');
    return;
  }

  if (!queued.length && retryable.length) {
    set(`Retry ${plural(retryable.length, 'file', 'files')}`, 'arrow-right', false, false,
      `${plural(retryable.length, 'job needs', 'jobs need')} attention. Press Retry to run ${retryable.length === 1 ? 'it' : 'them'} again.`);
    return;
  }

  if (queued.length) {
    let label = `Convert ${plural(queued.length, 'file', 'files')}`;
    let verb = 'convert';
    if (task === 'clip-gif') { label = `Clip ${plural(queued.length, 'file', 'files')} to GIF`; verb = 'clip'; }
    else if (task === 'split-time') { label = `Split ${plural(queued.length, 'file', 'files')}`; verb = 'split'; }
    else if (task === 'extract-subs') { label = queued.length === 1 ? 'Extract subtitles' : `Extract subtitles (${queued.length})`; verb = 'read'; }
    const doneCount = visible.filter((job) => job.status === 'done').length;
    const failedCount = visible.filter((job) => job.status === 'error').length;
    const cancelledCount = visible.filter((job) => job.status === 'cancelled').length;
    let note = `${plural(queued.length, 'file', 'files')} ready to ${verb}.`;
    if (doneCount || failedCount || cancelledCount) {
      note += ` ${doneCount} done${failedCount ? `, ${failedCount} failed` : ''}${cancelledCount ? `, ${cancelledCount} cancelled` : ''}.`;
    }
    if (task === 'convert' && av.subtitleFiles.length && av.settings.burnSubtitles) note += ' Subtitles will be burned into videos.';
    if (task === 'split-time') note += ' Parts are copied without re-encoding.';
    set(label, 'arrow-right', false, false, note);
    return;
  }

  set(`All ${plural(visible.length, 'job', 'jobs')} done`, 'check', true, true, 'Done. Download each file before you close this tab.');
}

function renderHistory() {
  ui.historyList.replaceChildren();
  ui.historyClearBtn.hidden = av.history.length === 0;
  if (!av.history.length) {
    const empty = make('li', 'av-history-empty', 'No recent jobs yet. Finished, cancelled, and failed jobs show up here.');
    ui.historyList.append(empty);
    return;
  }
  const labels = { done: 'Done', cancelled: 'Cancelled', error: 'Failed' };
  av.history.forEach((record) => {
    const item = make('li', `av-history-item is-${record.status}`);
    const dot = make('span', 'av-history-status', labels[record.status] || 'Job');
    const copy = make('span', 'av-history-copy');
    const title = make('strong', 'av-history-title', `${record.sourceName} → ${record.outputName}`);
    title.title = title.textContent;
    const when = new Date(record.at);
    const timeText = Number.isFinite(when.getTime())
      ? when.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '';
    const detail = [record.formatLabel, record.bytes ? formatBytes(record.bytes) : '', timeText].filter(Boolean).join(' · ');
    copy.append(title, make('span', 'av-history-meta', detail));
    item.append(dot, copy);
    ui.historyList.append(item);
  });
}

function renderAv() {
  if (!ui) return;
  renderControls();
  renderQueue();
  renderEstimate();
  renderCta();
  renderHistory();
}

/* ---------- Events ---------- */

function handleFiles(fileList) {
  if (!fileList || !fileList.length) return;
  const info = addAvFiles(fileList);
  const parts = [];
  if (info.added) parts.push(`Added ${plural(info.added, 'file', 'files')}.`);
  if (info.subtitles) parts.push(`Added ${plural(info.subtitles, 'subtitle file', 'subtitle files')}.`);
  if (info.cues) parts.push(`Reading ${plural(info.cues, 'CUE sheet', 'CUE sheets')}…`);
  if (info.skipped.length) parts.push(`Skipped unsupported: ${info.skipped.slice(0, 2).join(', ')}${info.skipped.length > 2 ? '…' : ''}.`);
  if (info.tooLarge.length) parts.push(`Too large (over 300 MB): ${info.tooLarge.slice(0, 2).join(', ')}${info.tooLarge.length > 2 ? '…' : ''}.`);
  if (info.tooMany) parts.push('The queue is full. Clear some files first.');
  if (parts.length) showToast(parts.join(' '));
  if (info.added || info.cues || info.subtitles) logEvent(`Audio/video files added: ${info.added} media, ${info.subtitles} subtitles, ${info.cues} CUE.`);
}

async function handleMerge() {
  if (av.processing) {
    showToast('Wait for the current batch to finish before merging.');
    return;
  }
  const sources = av.jobs.filter((job) => job.kind === 'media' && !job.hidden && job.file).length;
  if (sources < 2) {
    showToast('Add at least 2 queued audio/video files to merge.');
    return;
  }
  showToast('Merging queued files without re-encoding…');
  const result = await mergeQueuedFiles();
  if (!result.ok) showToast('Could not start the merge. Try again.');
}

function onQueueClick(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const cueRemove = target.closest('button[data-av-cue-remove]');
  if (cueRemove) {
    const id = Number(cueRemove.dataset.avCueRemove);
    av.pendingCues = av.pendingCues.filter((cue) => cue.id !== id);
    renderAv();
    return;
  }
  const button = target.closest('button[data-av-action]');
  if (!button) return;
  const id = Number(button.dataset.avId);
  const action = button.dataset.avAction;
  if (action === 'cancel') cancelAvJob(id);
  else if (action === 'retry') retryAvJob(id);
  else if (action === 'remove') {
    if (!removeAvJob(id)) showToast('Wait for the job to finish, or cancel it first.');
  }
}

function onCtaClick() {
  if (av.processing) return;
  const hasQueued = av.jobs.some((job) => !job.hidden && job.status === 'queued');
  if (!hasQueued) {
    const retried = retryFailedJobs();
    if (!retried) return;
  }
  startBatch();
}

function bindNumberInput(input, key) {
  input.addEventListener('input', () => {
    const value = Number(input.value);
    av.settings[key] = Number.isFinite(value) ? value : 0;
  });
}

function bindEvents() {
  ui.dropzone.addEventListener('click', () => ui.fileInput.click());
  ui.fileInput.addEventListener('change', () => {
    handleFiles(ui.fileInput.files);
    ui.fileInput.value = '';
  });

  ['dragenter', 'dragover'].forEach((type) => {
    ui.dropzone.addEventListener(type, (event) => {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      ui.dropzone.classList.add('is-dragover');
    });
  });
  ui.dropzone.addEventListener('dragleave', (event) => {
    if (!ui.dropzone.contains(event.relatedTarget)) ui.dropzone.classList.remove('is-dragover');
  });
  ui.dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    ui.dropzone.classList.remove('is-dragover');
    if (event.dataTransfer && event.dataTransfer.files) handleFiles(event.dataTransfer.files);
  });

  ui.queueList.addEventListener('click', onQueueClick);
  ui.convertBtn.addEventListener('click', onCtaClick);
  ui.clearFinishedBtn.addEventListener('click', () => {
    const count = clearAvJobs('finished');
    if (count) showToast(`Removed ${plural(count, 'finished item', 'finished items')}.`);
  });
  bindHold(ui.clearQueueBtn, ui.clearQueueLabel, 'Hold to clear queue', () => {
    clearAvJobs('all');
    showToast('AV queue cleared.');
  });
  ui.mergeBtn.addEventListener('click', handleMerge);
  ui.historyClearBtn.addEventListener('click', () => {
    clearAvHistory();
    showToast('AV history cleared.');
  });

  ui.crop.addEventListener('input', () => {
    av.settings.crop = ui.crop.value;
  });
  ui.stabilize.addEventListener('change', () => setSetting('stabilize', ui.stabilize.checked));
  ui.burnSubs.addEventListener('change', () => setSetting('burnSubtitles', ui.burnSubs.checked));
  ui.subtitleSelect.addEventListener('change', () => {
    av.settings.subtitleFileId = ui.subtitleSelect.value ? Number(ui.subtitleSelect.value) : null;
    renderAv();
  });
  ui.customBitrate.addEventListener('input', () => {
    const value = Number(ui.customBitrate.value);
    av.settings.customVideoKbps = value;
    ui.customBitrateValue.textContent = `${(value / 1000).toFixed(1)} Mbps`;
    syncRangeProgress(ui.customBitrate);
    renderEstimate();
  });
  ui.customHeight.addEventListener('change', () => setSetting('customMaxHeight', ui.customHeight.value));
  bindNumberInput(ui.gifStart, 'gifStart');
  bindNumberInput(ui.gifLength, 'gifLength');
  bindNumberInput(ui.gifFps, 'gifFps');
  bindNumberInput(ui.gifWidth, 'gifWidth');
  bindNumberInput(ui.splitSeconds, 'splitSeconds');

  /* Remember which settings groups the user opened or closed. */
  Object.entries(ui.groups).forEach(([key, details]) => {
    if (!details) return;
    details.addEventListener('toggle', () => {
      if (!details.hidden) groupOpen[key] = details.open;
    });
  });
}

export function initAv() {
  if (initialized) return;
  initialized = true;
  cacheUi();
  initAvRunner();
  av.notify = () => {
    renderAv();
    renderLibrary();
  };
  bindEvents();
  attachMagnetic(ui.convertBtn);
  attachQueueTilt(ui.queueList);
  renderAv();
}

export { renderAv, openAvTool, onViewChange, AV_TOOL_IDS, captureAvSetup, applyAvSetup };
