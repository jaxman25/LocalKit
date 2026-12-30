/* Audio/video formats, input rules, task choices, presets, and default settings. */

export const AV_HISTORY_KEY = 'localkit-av-history-v1';
export const AV_MAX_BYTES = 300 * 1024 * 1024;
export const AV_MAX_FILES = 24;
export const AV_MAX_TRACKS = 30;
export const AV_MAX_JOBS = 60;

export const AV_INPUT_EXT = ['mp4', 'mov', 'mkv', 'webm', 'm4a', 'wav', 'flac', 'mp3', 'aac', 'ogg', 'opus', 'wma', 'mka', 'spx', 'amr'];
export const AV_AUDIO_ONLY_EXT = new Set(['m4a', 'wav', 'flac', 'mp3', 'aac', 'ogg', 'opus', 'wma', 'mka', 'spx', 'amr']);
export const AV_VIDEO_EXT = new Set(['mp4', 'mov', 'mkv', 'webm']);
export const AV_SUB_EXT = new Set(['srt', 'vtt', 'ass', 'ssa']);
export const AV_CUE_EXT = new Set(['cue']);
export const AV_ACCEPT = 'video/*,audio/*,.mp4,.mov,.mkv,.webm,.m4a,.wav,.flac,.mp3,.aac,.ogg,.opus,.wma,.mka,.spx,.amr,.cue,.srt,.vtt,.ass,.ssa';

export const AUDIO_FORMATS = {
  mp3: {
    id: 'mp3', kind: 'audio', label: 'MP3', ext: 'mp3', container: 'mp3', encoder: 'libmp3lame',
    modes: ['cbr', 'vbr', 'abr'], lossless: false, maxSampleRate: 48000, channels51: false,
    help: 'Small audio files that play almost anywhere.'
  },
  aac: {
    id: 'aac', kind: 'audio', label: 'AAC', ext: 'aac', container: 'adts', encoder: 'aac',
    modes: ['cbr', 'vbr', 'abr'], lossless: false, maxSampleRate: 96000, channels51: true,
    help: 'AAC audio in a raw ADTS stream. Pick M4A for the common Apple file type.'
  },
  m4a: {
    id: 'm4a', kind: 'audio', label: 'M4A', ext: 'm4a', container: 'ipod', encoder: 'aac',
    modes: ['cbr', 'vbr', 'abr'], lossless: false, maxSampleRate: 96000, channels51: true,
    help: 'AAC audio in an MP4 container. Good for phones, cars, and podcasts.'
  },
  ogg: {
    id: 'ogg', kind: 'audio', label: 'OGG', ext: 'ogg', container: 'ogg', encoder: 'libvorbis',
    modes: ['vbr', 'abr'], lossless: false, maxSampleRate: 96000, channels51: true,
    help: 'Vorbis audio. Open, patent-free, and good at medium bitrates.'
  },
  opus: {
    id: 'opus', kind: 'audio', label: 'OPUS', ext: 'opus', container: 'ogg', encoder: 'libopus',
    modes: ['vbr', 'cbr', 'abr'], lossless: false, maxSampleRate: 48000, channels51: true,
    help: 'Clear speech and music at low bitrates. Great for voice and streaming.'
  },
  wma: {
    id: 'wma', kind: 'audio', label: 'WMA', ext: 'wma', container: 'asf', encoder: 'wmav2',
    modes: ['cbr'], lossless: false, maxSampleRate: 48000, channels51: false,
    help: 'Windows Media Audio. CBR only in this build.'
  },
  flac: {
    id: 'flac', kind: 'audio', label: 'FLAC', ext: 'flac', container: 'flac', encoder: 'flac',
    modes: [], lossless: true, maxSampleRate: 96000, channels51: true,
    help: 'Lossless audio compression. Always free.'
  },
  wav: {
    id: 'wav', kind: 'audio', label: 'WAV', ext: 'wav', container: 'wav', encoder: 'pcm_s16le',
    modes: [], lossless: true, maxSampleRate: 96000, channels51: true,
    help: 'Uncompressed PCM audio. Always free.'
  },
  alac: {
    id: 'alac', kind: 'audio', label: 'ALAC', ext: 'm4a', container: 'ipod', encoder: 'alac',
    modes: [], lossless: true, maxSampleRate: 96000, channels51: true,
    help: 'Apple Lossless inside M4A. Files play in Apple apps. Always free.'
  },
  aiff: {
    id: 'aiff', kind: 'audio', label: 'AIFF', ext: 'aiff', container: 'aiff', encoder: 'pcm_s16be',
    modes: [], lossless: true, maxSampleRate: 96000, channels51: true,
    help: 'Uncompressed PCM audio for editing tools. Always free.'
  }
};

export const VIDEO_FORMATS = {
  mp4: {
    id: 'mp4', kind: 'video', label: 'MP4', ext: 'mp4', container: 'mp4', codecs: ['h264', 'hevc', 'av1'],
    audioEncoder: 'aac', audioCodec: 'aac', maxSampleRate: 96000, channels51: true,
    help: 'The most compatible video container for phones, TVs, and browsers.'
  },
  mkv: {
    id: 'mkv', kind: 'video', label: 'MKV', ext: 'mkv', container: 'matroska', codecs: ['h264', 'hevc', 'av1'],
    audioEncoder: 'aac', audioCodec: 'aac', maxSampleRate: 96000, channels51: true,
    help: 'Matroska container. Very flexible and good for archives.'
  },
  webm: {
    id: 'webm', kind: 'video', label: 'WebM', ext: 'webm', container: 'webm', codecs: ['av1', 'vp9'],
    audioEncoder: 'libopus', audioCodec: 'libopus', maxSampleRate: 48000, channels51: true,
    help: 'Web video container. Uses AV1 or VP9 with Opus audio.'
  },
  mov: {
    id: 'mov', kind: 'video', label: 'MOV', ext: 'mov', container: 'mov', codecs: ['h264', 'hevc', 'av1'],
    audioEncoder: 'aac', audioCodec: 'aac', maxSampleRate: 96000, channels51: true,
    help: 'QuickTime container for Apple tools.'
  }
};

export const OUTPUT_ORDER = ['mp3', 'aac', 'm4a', 'ogg', 'opus', 'wma', 'flac', 'wav', 'alac', 'aiff', 'mp4', 'mkv', 'webm', 'mov'];
export const AUDIO_FORMAT_ORDER = ['mp3', 'aac', 'm4a', 'ogg', 'opus', 'wma', 'flac', 'wav', 'alac', 'aiff'];
export const VIDEO_FORMAT_ORDER = ['mp4', 'mkv', 'webm', 'mov'];
export const VIDEO_CODEC_ORDER = ['h264', 'hevc', 'av1', 'vp9'];

export const VIDEO_CODECS = {
  h264: {
    id: 'h264', label: 'H.264', encoder: 'libx264',
    help: 'Plays almost everywhere. Fast to encode and a good default.'
  },
  hevc: {
    id: 'hevc', label: 'HEVC', encoder: 'libx265',
    help: 'H.265 with the libx265 encoder. Smaller files than H.264, but slower in this tab.'
  },
  av1: {
    id: 'av1', label: 'AV1', encoder: 'libaom-av1',
    help: 'Modern open codec with strong compression. Encoding is slow in the browser.'
  },
  vp9: {
    id: 'vp9', label: 'VP9', encoder: 'libvpx-vp9', webmOnly: true,
    help: 'WebM video codec. A good alternative to AV1 when speed matters.'
  }
};

export const VIDEO_PRESETS = {
  small: {
    id: 'small', label: 'Small', videoKbps: 1500, maxWidth: 1280, maxHeight: 720,
    help: 'Up to 720p and about 1.5 Mbps. Best for chat, email, and small screens.'
  },
  medium: {
    id: 'medium', label: 'Medium', videoKbps: 4000, maxWidth: 1920, maxHeight: 1080,
    help: 'Up to 1080p and about 4 Mbps. A balanced default for sharing.'
  },
  large: {
    id: 'large', label: 'Large', videoKbps: 8000, maxWidth: 3840, maxHeight: 2160,
    help: 'Up to 4K and about 8 Mbps. Keeps more detail in a bigger file.'
  },
  custom: {
    id: 'custom', label: 'Custom', videoKbps: 4000, maxWidth: null, maxHeight: null,
    help: 'Set your own video bitrate and maximum height.'
  },
  copy: {
    id: 'copy', label: 'Copy', videoKbps: null, maxWidth: null, maxHeight: null, copy: true,
    help: 'Copies the video stream without re-encoding. Keeps original quality and HDR10+ data. Crop, stabilize, and subtitle burn are unavailable.'
  }
};

export const TASKS = [
  { id: 'convert', label: 'Convert', help: 'Changes the format and applies the audio and video settings below. Audio formats extract sound from video.' },
  { id: 'clip-gif', label: 'Clip to GIF', help: 'Makes an animated GIF from a time range of each queued video.' },
  { id: 'split-time', label: 'Split by time', help: 'Cuts each queued file into time segments without re-encoding.' },
  { id: 'extract-subs', label: 'Extract subtitles', help: 'Saves the first subtitle stream of each queued file as an SRT file.' }
];

export const BITRATE_MODES = [
  { id: 'cbr', label: 'CBR', help: 'Constant bitrate. The size is predictable.' },
  { id: 'vbr', label: 'VBR', help: 'Variable bitrate. The encoder spends bits where they help most.' },
  { id: 'abr', label: 'ABR', help: 'Average bitrate. A middle ground between CBR and VBR.' }
];

export const ENCODER_MODES = {
  libmp3lame: ['cbr', 'vbr', 'abr'],
  aac: ['cbr', 'vbr', 'abr'],
  libvorbis: ['vbr', 'abr'],
  libopus: ['vbr', 'cbr', 'abr'],
  wmav2: ['cbr'],
  flac: [],
  pcm_s16le: [],
  pcm_s16be: [],
  alac: []
};

export const BITRATE_OPTIONS = [
  { kbps: 96, label: '96k' },
  { kbps: 128, label: '128k' },
  { kbps: 160, label: '160k' },
  { kbps: 192, label: '192k' },
  { kbps: 256, label: '256k' },
  { kbps: 320, label: '320k' }
];

export const MP3_VBR_Q = { 96: 8, 128: 6, 160: 5, 192: 4, 256: 2, 320: 0 };
export const VORBIS_VBR_Q = { 96: 2, 128: 3, 160: 4, 192: 5, 256: 7, 320: 9 };
export const AAC_VBR_Q = { 96: 0.5, 128: 0.8, 160: 1, 192: 1.2, 256: 1.6, 320: 2 };

export const SAMPLE_RATES = [
  { value: 'auto', label: 'Auto' },
  { value: '22050', label: '22.05 kHz' },
  { value: '32000', label: '32 kHz' },
  { value: '44100', label: '44.1 kHz' },
  { value: '48000', label: '48 kHz' },
  { value: '96000', label: '96 kHz' }
];

export const CHANNEL_OPTIONS = [
  { value: 'auto', label: 'Auto' },
  { value: 'mono', label: 'Mono' },
  { value: 'stereo', label: 'Stereo' },
  { value: '5.1', label: '5.1' }
];

export const LOUDNESS_OPTIONS = [
  { value: 'off', label: 'Off' },
  { value: '-14', label: '-14 LUFS' },
  { value: '-16', label: '-16 LUFS' },
  { value: '-18', label: '-18 LUFS' },
  { value: '-23', label: '-23 LUFS' }
];

export const BALANCE_OPTIONS = [
  { value: 'off', label: 'Off' },
  { value: 'gentle', label: 'Gentle' },
  { value: 'strong', label: 'Strong' }
];

export const EQ_PRESETS = {
  off: { id: 'off', label: 'Flat', filters: [] },
  bass: {
    id: 'bass', label: 'Bass boost',
    filters: ['equalizer=f=80:t=q:w=1:g=5', 'equalizer=f=160:t=q:w=1:g=2']
  },
  vocal: {
    id: 'vocal', label: 'Vocal boost',
    filters: ['equalizer=f=1200:t=q:w=1:g=3', 'equalizer=f=3000:t=q:w=1:g=3']
  },
  treble: {
    id: 'treble', label: 'Treble boost',
    filters: ['equalizer=f=6000:t=q:w=1:g=3', 'equalizer=f=10000:t=q:w=1:g=4']
  },
  podcast: {
    id: 'podcast', label: 'Podcast',
    filters: ['equalizer=f=100:t=q:w=0.7:g=-3', 'equalizer=f=2500:t=q:w=1:g=4']
  }
};
export const EQ_ORDER = ['off', 'bass', 'vocal', 'treble', 'podcast'];

export function defaultAvSettings() {
  return {
    task: 'convert',
    format: 'mp4',
    bitrateMode: 'cbr',
    bitrateKbps: 192,
    sampleRate: 'auto',
    channels: 'auto',
    loudness: 'off',
    balance: 'off',
    eq: 'off',
    videoCodec: 'h264',
    videoPreset: 'medium',
    customVideoKbps: 4000,
    customMaxHeight: '1080',
    crop: '',
    stabilize: false,
    burnSubtitles: false,
    subtitleFileId: null,
    gifStart: 0,
    gifLength: 3,
    gifFps: 12,
    gifWidth: 480,
    splitSeconds: 60
  };
}

export function getFormat(id) {
  return AUDIO_FORMATS[id] || VIDEO_FORMATS[id] || null;
}

export function isVideoFormat(id) {
  return Boolean(VIDEO_FORMATS[id]);
}

export function audioEncoderForFormat(formatId) {
  const format = getFormat(formatId);
  if (!format) return null;
  return format.kind === 'video' ? format.audioEncoder : format.encoder;
}

export function modesForFormat(formatId) {
  const encoder = audioEncoderForFormat(formatId);
  return ENCODER_MODES[encoder] || [];
}

export function supports51(formatId) {
  const format = getFormat(formatId);
  if (!format) return false;
  if (format.kind === 'audio') return Boolean(format.channels51);
  return Boolean(format.channels51);
}

export function maxSampleRate(formatId) {
  const format = getFormat(formatId);
  return format ? format.maxSampleRate : 48000;
}

export function codecAllowed(formatId, codecId) {
  const format = VIDEO_FORMATS[formatId];
  if (!format) return false;
  return format.codecs.includes(codecId);
}

export function defaultVideoCodec(formatId) {
  const format = VIDEO_FORMATS[formatId];
  if (!format) return 'h264';
  return format.codecs[0];
}

export function avExt(name) {
  const match = /\.([a-z0-9]+)$/i.exec(name || '');
  return match ? match[1].toLowerCase() : '';
}

export function avBaseName(name) {
  const value = name || 'file';
  const index = value.lastIndexOf('.');
  return index > 0 ? value.slice(0, index) : value;
}

export function safeName(name, fallback = 'file') {
  const cleaned = String(name || '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function isSupportedAvName(name) {
  const ext = avExt(name);
  return AV_INPUT_EXT.includes(ext) || AV_SUB_EXT.has(ext) || AV_CUE_EXT.has(ext);
}
