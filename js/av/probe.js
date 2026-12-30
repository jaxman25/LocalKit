/* Read FFmpeg's `-i` log output and describe the media on queue cards. */

import { formatTime } from './formats.js';

const VIDEO_CODEC_LABELS = {
  h264: 'H.264', hevc: 'HEVC', av1: 'AV1', vp9: 'VP9', vp8: 'VP8', mpeg4: 'MPEG-4',
  mpeg2video: 'MPEG-2', theora: 'Theora', prores: 'ProRes', gif: 'GIF', mjpeg: 'MJPEG'
};

const AUDIO_CODEC_LABELS = {
  aac: 'AAC', mp3: 'MP3', mp2: 'MP2', opus: 'Opus', vorbis: 'Vorbis', flac: 'FLAC',
  alac: 'ALAC', wmav1: 'WMA', wmav2: 'WMA', wmapro: 'WMA Pro', pcm_s16le: 'PCM',
  pcm_s24le: 'PCM', pcm_s16be: 'PCM', pcm_s24be: 'PCM', pcm_f32le: 'PCM', amr_nb: 'AMR',
  amr_wb: 'AMR', speex: 'Speex', ac3: 'AC-3', eac3: 'E-AC-3', dts: 'DTS', truehd: 'TrueHD'
};

export function codecLabel(name) {
  if (!name) return '';
  const key = String(name).toLowerCase();
  return VIDEO_CODEC_LABELS[key] || AUDIO_CODEC_LABELS[key] || key.toUpperCase();
}

function parseClock(value) {
  const parts = String(value || '').split(':').map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return null;
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

function detectHdr(text) {
  const lower = String(text || '').toLowerCase();
  const isHlg = /arib-std-b67/.test(lower);
  const isPq = /smpte2084/.test(lower);
  const isDynamic = /hdr10\+|smpte2094-40|dynamic hdr|hdr10plus/.test(lower);
  const isDovi = /dolby vision|\bdovi\b|dvhe|dvh1/.test(lower);
  if (!isHlg && !isPq && !isDynamic && !isDovi) return null;

  let type = 'HDR';
  if (isDovi) type = 'Dolby Vision';
  else if (isDynamic) type = 'HDR10+';
  else if (isHlg) type = 'HLG';
  else if (isPq) type = 'HDR10';

  return {
    type,
    transfer: isHlg ? 'arib-std-b67' : (isPq || isDynamic ? 'smpte2084' : null),
    primaries: /bt2020|bt\.2020/.test(lower) || isPq || isHlg || isDynamic || isDovi ? 'bt2020' : null,
    matrix: /bt2020nc|bt\.2020nc/.test(lower) || isPq || isHlg || isDynamic || isDovi ? 'bt2020nc' : null
  };
}

export function parseProbeLog(input) {
  const text = Array.isArray(input) ? input.join('\n') : String(input || '');
  const lines = text.split(/\r?\n/);
  const meta = {
    duration: null,
    hasVideo: false,
    hasAudio: false,
    hasSubtitle: false,
    videoCodec: null,
    audioCodec: null,
    width: null,
    height: null,
    hdr: null,
    hdrType: null,
    source: 'ffmpeg'
  };

  const durationMatch = /Duration:\s*(\d+:\d+:\d+(?:\.\d+)?)/.exec(text);
  if (durationMatch) meta.duration = parseClock(durationMatch[1]);

  for (const line of lines) {
    if (!meta.hasVideo && /Stream #\d+:\d+.*: Video:/.test(line)) {
      meta.hasVideo = true;
      const codec = /Video:\s*([^\s,(]+)/.exec(line);
      if (codec) meta.videoCodec = codec[1];
      const dims = /,\s*(\d{2,5})x(\d{2,5})(?:[\s,\[]|$)/.exec(line);
      if (dims) {
        meta.width = Number(dims[1]);
        meta.height = Number(dims[2]);
      }
    }
    if (!meta.hasAudio && /Stream #\d+:\d+.*: Audio:/.test(line)) {
      meta.hasAudio = true;
      const codec = /Audio:\s*([^\s,(]+)/.exec(line);
      if (codec) meta.audioCodec = codec[1];
    }
    if (/Stream #\d+:\d+.*: Subtitle:/.test(line)) meta.hasSubtitle = true;
  }

  meta.hdr = detectHdr(text);
  meta.hdrType = meta.hdr ? meta.hdr.type : null;
  return meta;
}

export function mergeBrowserMeta(meta, browser) {
  const next = { ...(meta || {}) };
  if (!Number.isFinite(next.duration) && browser && Number.isFinite(browser.duration)) next.duration = browser.duration;
  if (!next.hasVideo && browser && browser.hasVideo) next.hasVideo = true;
  if ((!next.width || !next.height) && browser && browser.width && browser.height) {
    next.width = browser.width;
    next.height = browser.height;
  }
  if (next.hasVideo === false && browser && browser.forceVideo) next.hasVideo = true;
  if (!next.hasAudio && browser && browser.hasAudio) next.hasAudio = true;
  if (!next.source && browser) next.source = 'browser';
  return next;
}

export function describeMeta(job, fallbackExt = '') {
  const meta = job && job.meta;
  const extLabel = String(fallbackExt || (job && job.sourceExt) || '').toUpperCase();
  if (!meta) return extLabel || 'Media';
  const parts = [];
  const codecs = [];
  if (meta.videoCodec) codecs.push(codecLabel(meta.videoCodec));
  if (meta.audioCodec) codecs.push(codecLabel(meta.audioCodec));
  if (codecs.length) parts.push(codecs.join(' / '));
  else if (extLabel) parts.push(extLabel);
  if (meta.width && meta.height) parts.push(`${meta.width}×${meta.height}`);
  if (Number.isFinite(meta.duration)) parts.push(formatTime(meta.duration));
  return parts.join(' · ');
}

export function hasHdrMeta(job) {
  return Boolean(job && job.meta && job.meta.hdr);
}
