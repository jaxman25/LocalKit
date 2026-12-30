/* Turn a queue job and the current AV settings into an FFmpeg command plan. */

import {
  VIDEO_CODECS,
  VIDEO_PRESETS,
  EQ_PRESETS,
  ENCODER_MODES,
  BITRATE_OPTIONS,
  MP3_VBR_Q,
  VORBIS_VBR_Q,
  AAC_VBR_Q,
  AV_AUDIO_ONLY_EXT,
  getFormat,
  modesForFormat,
  supports51,
  maxSampleRate,
  avBaseName,
  avExt,
  safeName
} from './formats.js';

function clampKbps(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 192;
  const allowed = BITRATE_OPTIONS.map((item) => item.kbps);
  return allowed.reduce((best, item) => (Math.abs(item - number) < Math.abs(best - number) ? item : best), 192);
}

function inputExtFor(job) {
  return job.sourceExt || avExt(job.sourceName) || 'bin';
}

function makeInput(job, prefix = 'in') {
  const ext = inputExtFor(job);
  return { file: job.file, vfsName: `${prefix}_${job.id}.${ext}`, ext };
}

function mediaFlags(job, inputExt) {
  const meta = job.meta || {};
  const hasKnownVideo = typeof meta.hasVideo === 'boolean';
  const hasKnownAudio = typeof meta.hasAudio === 'boolean';
  return {
    hasVideo: hasKnownVideo ? meta.hasVideo : !AV_AUDIO_ONLY_EXT.has(inputExt),
    hasAudio: hasKnownAudio ? meta.hasAudio : true
  };
}

export function audioFilterChain(settings, formatId, encoder) {
  const filters = [];
  const eq = EQ_PRESETS[settings.eq];
  if (eq && eq.filters.length) filters.push(...eq.filters);

  if (settings.balance === 'gentle') filters.push('dynaudnorm=f=200:g=7');
  else if (settings.balance === 'strong') filters.push('dynaudnorm=f=150:g=15');

  const loud = settings.loudness !== 'off' ? Number(settings.loudness) : null;
  if (Number.isFinite(loud) && [-14, -16, -18, -23].includes(loud)) {
    filters.push(`loudnorm=I=${loud}:TP=-1.5:LRA=11`);
    if (encoder === 'wmav2' || formatId === 'wma') filters.push('aresample=48000');
  }
  return filters;
}

export function buildAudioArgs(format, settings) {
  const encoder = format.kind === 'video' ? format.audioEncoder : format.encoder;
  const lossless = format.kind === 'audio' && format.lossless;
  const modes = modesForFormat(format.id);
  const requestedMode = settings.bitrateMode;
  const mode = modes.includes(requestedMode) ? requestedMode : (modes[0] || null);
  const kbps = clampKbps(settings.bitrateKbps);
  const args = ['-c:a', encoder];

  if (!lossless) {
    if (mode === 'vbr') {
      if (encoder === 'libmp3lame') args.push('-q:a', String(MP3_VBR_Q[kbps] ?? 4));
      else if (encoder === 'aac') args.push('-q:a', String(AAC_VBR_Q[kbps] ?? 1));
      else if (encoder === 'libvorbis') args.push('-q:a', String(VORBIS_VBR_Q[kbps] ?? 5));
      else if (encoder === 'libopus') args.push('-b:a', `${kbps}k`, '-vbr', 'on');
      else args.push('-b:a', `${kbps}k`);
    } else if (mode === 'abr') {
      if (encoder === 'libopus') args.push('-b:a', `${kbps}k`, '-vbr', 'constrained');
      else if (encoder === 'libmp3lame') args.push('-b:a', `${kbps}k`, '-abr', '1');
      else args.push('-b:a', `${kbps}k`);
    } else {
      args.push('-b:a', `${kbps}k`);
      if (encoder === 'libopus') args.push('-vbr', 'off');
    }
  }

  const filters = audioFilterChain(settings, format.id, encoder);
  if (filters.length) args.push('-af', filters.join(','));
  if (encoder === 'flac' && settings.loudness !== 'off') args.push('-frame_size', '4096');

  if (settings.sampleRate !== 'auto') {
    const rate = Number(settings.sampleRate);
    if (!Number.isFinite(rate) || rate <= 0) throw new Error('Pick a valid sample rate.');
    if (rate > maxSampleRate(format.id)) {
      throw new Error(`${format.label} does not support ${rate} Hz in this build. Pick a lower sample rate.`);
    }
    args.push('-ar', String(rate));
  }

  if (settings.channels !== 'auto') {
    if (settings.channels === '5.1') {
      if (!supports51(format.id)) throw new Error(`${format.label} does not support 5.1 channels in this build.`);
      args.push('-ac', '6');
    } else if (settings.channels === 'mono') {
      args.push('-ac', '1');
    } else if (settings.channels === 'stereo') {
      args.push('-ac', '2');
    }
  }
  return args;
}

export function parseCropFilter(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const match = /^(\d+):(\d+):(\d+):(\d+)$/.exec(raw);
  if (!match) throw new Error('Crop must look like width:height:x:y, for example 1280:720:0:0.');
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (width < 2 || height < 2 || width % 2 !== 0 || height % 2 !== 0) {
    throw new Error('Crop width and height must be even numbers, for example 1280:720:0:0.');
  }
  return `crop=${width}:${height}:${Number(match[3])}:${Number(match[4])}`;
}

function customBounds(settings) {
  const height = Number(settings.customMaxHeight);
  if (!Number.isFinite(height) || height <= 0) return null;
  const evenHeight = Math.round(height / 2) * 2;
  return { maxHeight: evenHeight, maxWidth: Math.ceil((evenHeight * 16) / 9 / 2) * 2 };
}

function scaleFilter(width, height) {
  return `scale=w='min(iw,${width})':h='min(ih,${height})':force_original_aspect_ratio=decrease:force_divisible_by=2`;
}

function buildVideoArgs(codecId, settings, format, hdr, context) {
  const codec = VIDEO_CODECS[codecId];
  if (!codec) throw new Error('Pick a video codec.');
  if (!format.codecs.includes(codecId)) throw new Error(`${format.label} cannot hold ${codec.label} video. Pick another codec or container.`);

  const preset = VIDEO_PRESETS[settings.videoPreset] || VIDEO_PRESETS.medium;
  const hdrType = hdr && hdr.type ? hdr.type : null;
  const isHdr = Boolean(hdrType && hdrType !== 'SDR');
  const transfer = isHdr ? (hdr.transfer || (hdrType === 'HLG' ? 'arib-std-b67' : 'smpte2084')) : null;
  const colorArgs = isHdr ? ['-color_primaries', 'bt2020', '-color_trc', transfer, '-colorspace', 'bt2020nc'] : [];

  if (preset.copy) {
    if (parseCropFilter(settings.crop)) throw new Error('Copy preset cannot crop. Pick another video preset.');
    if (settings.stabilize) throw new Error('Copy preset cannot stabilize. Pick another video preset.');
    if (settings.burnSubtitles) throw new Error('Copy preset cannot burn subtitles. Pick another video preset.');
    return { args: ['-c:v', 'copy'], filters: [], engine: 'default' };
  }

  const filters = [];
  const crop = parseCropFilter(settings.crop);
  if (crop) filters.push(crop);
  if (settings.stabilize) filters.push('deshake');

  let bounds = null;
  if (preset.id === 'custom') bounds = customBounds(settings);
  else if (preset.maxWidth && preset.maxHeight) bounds = { maxWidth: preset.maxWidth, maxHeight: preset.maxHeight };
  if (bounds) filters.push(scaleFilter(bounds.maxWidth, bounds.maxHeight));
  if (context && context.burnSubVfs) filters.push(`subtitles=${context.burnSubVfs}`);

  const kbps = preset.id === 'custom'
    ? Math.max(100, Math.min(50000, Math.round(Number(settings.customVideoKbps) || 4000)))
    : preset.videoKbps;
  const args = ['-c:v', codec.encoder, '-b:v', `${kbps}k`];
  let engine = 'default';

  if (codecId === 'h264') {
    args.push('-preset', 'veryfast', '-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`, '-pix_fmt', 'yuv420p');
  } else if (codecId === 'hevc') {
    args.push('-preset', 'veryfast');
    if (format.container === 'mp4' || format.container === 'mov') args.push('-tag:v', 'hvc1');
    args.push('-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`, '-pix_fmt', isHdr ? 'yuv420p10le' : 'yuv420p');
    const params = ['pools=none:frame-threads=1:log-level=error', 'repeat-headers=1'];
    if (isHdr) params.push('colorprim=bt2020', `transfer=${transfer}`, 'colormatrix=bt2020nc');
    args.push('-x265-params', params.join(':'));
    engine = 'hevc';
  } else if (codecId === 'av1') {
    args.push('-usage', 'realtime', '-cpu-used', '8', '-strict', 'experimental', '-pix_fmt', isHdr ? 'yuv420p10le' : 'yuv420p');
  } else if (codecId === 'vp9') {
    args.push('-deadline', 'realtime', '-cpu-used', '5', '-pix_fmt', isHdr ? 'yuv420p10le' : 'yuv420p');
  }

  if (isHdr) args.push(...colorArgs);
  return { args, filters, engine };
}

function baseOutput(job, ext, formatLabel) {
  const base = safeName(avBaseName(job.sourceName || (job.file && job.file.name) || 'media'), 'media');
  return {
    vfsName: `out_${job.id}.${ext}`,
    name: `${base}.${ext}`,
    ext,
    formatLabel
  };
}

function singleSpec(job, input, output, args, engine, extra = {}) {
  return {
    kind: extra.kind || 'convert',
    engine: engine || 'default',
    inputs: [input],
    args,
    output,
    segments: null,
    listWrite: null,
    subtitleWrite: extra.subtitleWrite || null,
    filters: extra.filters || null
  };
}

function buildConvertSpec(job, settings, context) {
  const format = getFormat(settings.format);
  if (!format) throw new Error('Pick an output format.');
  const input = makeInput(job);
  const { hasVideo, hasAudio } = mediaFlags(job, input.ext);
  const meta = job.meta || {};
  const base = safeName(avBaseName(job.sourceName || job.file.name), 'media');
  const output = { vfsName: `out_${job.id}.${format.ext}`, name: `${base}.${format.ext}`, ext: format.ext, formatLabel: format.label };
  const args = ['-hide_banner', '-i', input.vfsName];

  if (format.kind === 'audio') {
    if (!hasAudio) throw new Error('This file has no audio stream to extract.');
    args.push('-vn', '-map', '0:a:0?');
    args.push(...buildAudioArgs(format, settings));
    args.push('-f', format.container, output.vfsName);
    return singleSpec(job, input, output, args, 'default');
  }

  if (!hasVideo && !hasAudio) throw new Error('This file has no audio or video stream.');

  let engine = 'default';
  let subtitleWrite = null;
  let filters = [];

  if (hasVideo) {
    args.push('-map', '0:v:0?');
    if (hasAudio) args.push('-map', '0:a:0?');

    const codecId = format.codecs.includes(settings.videoCodec) ? settings.videoCodec : format.codecs[0];
    const preset = VIDEO_PRESETS[settings.videoPreset] || VIDEO_PRESETS.medium;

    if (preset.copy) {
      const video = buildVideoArgs(codecId, settings, format, meta.hdr, {});
      args.push(...video.args);
    } else {
      if (settings.burnSubtitles) {
        const subtitleFile = context && context.subtitleFile;
        if (!subtitleFile) throw new Error('Add an SRT, VTT, or ASS subtitle file and pick it to burn in subtitles.');
        const subExt = avExt(subtitleFile.name) || 'srt';
        subtitleWrite = { name: `sub_${job.id}.${subExt}`, file: subtitleFile };
      }
      const video = buildVideoArgs(codecId, settings, format, meta.hdr, {
        burnSubVfs: subtitleWrite ? subtitleWrite.name : null
      });
      filters = video.filters;
      engine = video.engine;
      if (filters.length) args.push('-vf', filters.join(','));
      args.push(...video.args);
    }
  } else {
    args.push('-vn', '-map', '0:a:0?');
  }

  if (hasAudio) args.push(...buildAudioArgs(format, settings));
  args.push('-f', format.container, output.vfsName);
  return singleSpec(job, input, output, args, engine, { subtitleWrite, filters });
}

function buildCueSpec(job) {
  const input = makeInput(job);
  const cue = job.cueTrack;
  if (!cue) throw new Error('This CUE job is missing its track data.');
  const outputFormat = cue.outputFormat === 'wav' ? 'wav' : 'flac';
  const ext = outputFormat;
  const formatLabel = outputFormat.toUpperCase();
  const outVfs = `out_${job.id}.${ext}`;
  const title = safeName(cue.title || `Track ${cue.numberLabel}`, `Track ${cue.numberLabel}`);
  const name = `${safeName(`${cue.numberLabel} - ${title}`, `Track ${cue.numberLabel}`)}.${ext}`;
  const output = { vfsName: outVfs, name, ext, formatLabel };
  const args = ['-hide_banner', '-i', input.vfsName, '-ss', Number(cue.startSec).toFixed(3)];
  if (Number.isFinite(cue.durationSec) && cue.durationSec > 0) args.push('-t', Number(cue.durationSec).toFixed(3));
  args.push('-map', '0:a:0', '-map_metadata', '-1', '-metadata', `title=${cue.title || ''}`, '-metadata', `track=${cue.number || ''}`);
  if (outputFormat === 'wav') args.push('-c:a', 'pcm_s16le', '-f', 'wav');
  else args.push('-c:a', 'flac', '-f', 'flac');
  args.push(outVfs);
  return singleSpec(job, input, output, args, 'default', { kind: 'cue-split' });
}

function buildGifSpec(job, settings) {
  const input = makeInput(job);
  const { hasVideo, hasAudio } = mediaFlags(job, input.ext);
  if (!hasVideo && job.meta && job.meta.hasVideo === false) throw new Error('Clip to GIF needs a video file.');
  if (!hasVideo && !job.meta) throw new Error('Clip to GIF needs a video file.');

  const start = Number(settings.gifStart);
  const length = Number(settings.gifLength);
  const fps = Math.round(Number(settings.gifFps));
  const width = Math.round(Number(settings.gifWidth));
  if (!Number.isFinite(start) || start < 0) throw new Error('GIF start must be 0 or more seconds.');
  if (!Number.isFinite(length) || length <= 0) throw new Error('GIF length must be more than 0 seconds.');
  if (!Number.isFinite(fps) || fps < 1 || fps > 30) throw new Error('GIF frame rate must be between 1 and 30 fps.');
  if (!Number.isFinite(width) || width < 64 || width > 1920) throw new Error('GIF width must be between 64 and 1920 pixels.');

  const vf = `fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer`;
  const base = safeName(avBaseName(job.sourceName || job.file.name), 'clip');
  const output = { vfsName: `out_${job.id}.gif`, name: `${base}.gif`, ext: 'gif', formatLabel: 'GIF' };
  const args = ['-hide_banner', '-ss', String(start), '-t', String(length), '-i', input.vfsName, '-vf', vf, '-loop', '0', '-an', output.vfsName];
  return singleSpec(job, input, output, args, 'default', { kind: 'clip-gif' });
}

function buildSplitSpec(job, settings) {
  const input = makeInput(job);
  const seconds = Number(settings.splitSeconds);
  if (!Number.isFinite(seconds) || seconds < 1 || seconds > 3600) throw new Error('Segment length must be between 1 and 3600 seconds.');
  const base = safeName(avBaseName(job.sourceName || job.file.name), 'media');
  const prefix = `seg_${job.id}_`;
  const pattern = `${prefix}%03d.${input.ext}`;
  const args = [
    '-hide_banner', '-i', input.vfsName, '-map', '0', '-c', 'copy', '-f', 'segment',
    '-segment_time', String(Math.round(seconds)), '-reset_timestamps', '1', pattern
  ];
  return {
    kind: 'split-time',
    engine: 'default',
    inputs: [input],
    args,
    output: null,
    segments: { prefix, ext: input.ext, base, formatLabel: input.ext.toUpperCase() },
    listWrite: null,
    subtitleWrite: null
  };
}

function buildSubtitleExtractSpec(job) {
  const input = makeInput(job);
  const base = safeName(avBaseName(job.sourceName || job.file.name), 'video');
  const output = { vfsName: `out_${job.id}.srt`, name: `${base}.srt`, ext: 'srt', formatLabel: 'SRT' };
  const args = ['-hide_banner', '-i', input.vfsName, '-map', '0:s:0', '-c:s', 'subrip', '-f', 'srt', output.vfsName];
  return singleSpec(job, input, output, args, 'default', { kind: 'extract-subs' });
}

function buildMergeSpec(job, settings) {
  const format = getFormat(settings.format);
  if (!format) throw new Error('Pick an output format for the merged file.');
  const sources = Array.isArray(job.inputs) ? job.inputs : [];
  if (sources.length < 2) throw new Error('Add at least two files to merge.');
  const inputs = sources.map((source, index) => {
    const ext = source.sourceExt || avExt(source.sourceName) || 'bin';
    return { file: source.file, vfsName: `merge_${job.id}_${index}.${ext}`, ext };
  });
  const listName = `merge_${job.id}.txt`;
  const listWrite = { name: listName, content: inputs.map((input) => `file '${input.vfsName}'`).join('\n') + '\n' };
  const firstName = sources[0].sourceName || 'merged';
  const base = safeName(avBaseName(firstName), 'merged');
  const output = { vfsName: `out_${job.id}.${format.ext}`, name: `${base}-merged.${format.ext}`, ext: format.ext, formatLabel: format.label };
  const args = ['-hide_banner', '-f', 'concat', '-safe', '0', '-i', listName, '-map', '0', '-c', 'copy', '-f', format.container, output.vfsName];
  return {
    kind: 'merge',
    engine: 'default',
    inputs,
    args,
    output,
    segments: null,
    listWrite,
    subtitleWrite: null
  };
}

export function buildJobSpec(job, settings, context = {}) {
  if (!job || !job.file) throw new Error('This job has no input file.');
  if (job.kind === 'merge') return buildMergeSpec(job, settings);
  if (job.cueTrack) return buildCueSpec(job);
  const task = job.fixedOperation || settings.task || 'convert';
  if (task === 'clip-gif') return buildGifSpec(job, settings);
  if (task === 'split-time') return buildSplitSpec(job, settings);
  if (task === 'extract-subs') return buildSubtitleExtractSpec(job);
  return buildConvertSpec(job, settings, context);
}

export function estimateJobBytes(job, settings) {
  if (!job || job.kind === 'merge') return null;
  if (job.cueTrack || job.fixedOperation || settings.task !== 'convert') return null;
  const format = getFormat(settings.format);
  const meta = job.meta;
  if (!format || !meta || !Number.isFinite(meta.duration)) return null;
  const duration = meta.duration;
  const hasVideo = Boolean(meta.hasVideo);
  const hasAudio = Boolean(meta.hasAudio);

  if (format.kind === 'audio') {
    if (!hasAudio || format.lossless) return null;
    return (duration * clampKbps(settings.bitrateKbps) * 1000) / 8;
  }

  if (!hasVideo && !hasAudio) return null;
  const audioKbps = hasAudio ? clampKbps(settings.bitrateKbps) : 0;
  let videoKbps = 0;
  if (hasVideo) {
    const preset = VIDEO_PRESETS[settings.videoPreset] || VIDEO_PRESETS.medium;
    if (preset.copy) return job.file && Number.isFinite(job.file.size) ? job.file.size : null;
    videoKbps = preset.id === 'custom' ? Number(settings.customVideoKbps) || 0 : preset.videoKbps;
  }
  return (duration * (videoKbps + audioKbps) * 1000) / 8;
}
