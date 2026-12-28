/* JPEG header, EXIF/TIFF and XMP gain-map reader. */

import { ascii, u16be, decodeBytes, addTag, cleanText, trimNumber } from '../metadata.js';

const EXIF_NAMES = {
  0x010F: 'Camera make',
  0x0110: 'Camera model',
  0x0112: 'Orientation',
  0x0131: 'Software',
  0x0132: 'Modified',
  0x013B: 'Artist',
  0x8298: 'Copyright',
  0x829A: 'Exposure',
  0x829D: 'Aperture',
  0x8827: 'ISO',
  0x9003: 'Taken',
  0x920A: 'Focal length',
  0xA001: 'Color space'
};

const ORIENTATION_NAMES = {
  1: 'Normal',
  2: 'Mirrored horizontally',
  3: 'Rotated 180°',
  4: 'Mirrored vertically',
  5: 'Mirrored and rotated',
  6: 'Rotated 90° clockwise',
  7: 'Mirrored and rotated',
  8: 'Rotated 90° counter-clockwise'
};

function formatExifValue(tag, value) {
  if (typeof value === 'string') return cleanText(value, 96);
  if (!Number.isFinite(value)) return '';
  if (tag === 0x0112) return ORIENTATION_NAMES[value] || String(value);
  if (tag === 0xA001) {
    if (value === 1) return 'sRGB';
    if (value === 65535) return 'Uncalibrated';
    return `Color space ${value}`;
  }
  if (tag === 0x829A) {
    if (value > 0 && value < 1) return `1/${Math.round(1 / value)} s`;
    return `${trimNumber(value)} s`;
  }
  if (tag === 0x829D) return `f/${trimNumber(value)}`;
  if (tag === 0x920A) return `${trimNumber(value)} mm`;
  if (tag === 0x8827) return String(Math.round(value));
  return trimNumber(value);
}

function readTiffEntry(view, bytes, tiffStart, entry, tag, type, count, little) {
  const sizes = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
  const unit = sizes[type] || 1;
  const total = unit * count;
  const valueOffset = total <= 4 ? entry + 8 : tiffStart + view.getUint32(entry + 8, little);
  if (valueOffset < 0 || valueOffset + total > view.byteLength) return null;

  if (type === 2) {
    const length = Math.min(count, 256);
    let end = valueOffset;
    while (end < valueOffset + length && bytes[end] !== 0) end += 1;
    return decodeBytes(bytes.subarray(valueOffset, end)).trim();
  }
  if (type === 3) return view.getUint16(valueOffset, little);
  if (type === 4) return view.getUint32(valueOffset, little);
  if (type === 5 || type === 10) {
    const numerator = type === 5 ? view.getUint32(valueOffset, little) : view.getInt32(valueOffset, little);
    const denominator = type === 5 ? view.getUint32(valueOffset + 4, little) : view.getInt32(valueOffset + 4, little);
    if (!denominator) return null;
    return numerator / denominator;
  }
  return null;
}

function parseTiff(bytes, tiffStart) {
  const tags = [];
  try {
    if (tiffStart + 8 > bytes.length) return tags;
    const marker = ascii(bytes, tiffStart, 2);
    if (marker !== 'II' && marker !== 'MM') return tags;
    const little = marker === 'II';
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint16(tiffStart + 2, little) !== 42) return tags;
    const firstIfd = view.getUint32(tiffStart + 4, little);
    const seen = new Set();

    function readIfd(relativeOffset, depth) {
      if (depth > 1) return;
      const abs = tiffStart + relativeOffset;
      if (abs < 0 || abs + 2 > view.byteLength) return;
      const count = Math.min(view.getUint16(abs, little), 128);
      for (let i = 0; i < count; i += 1) {
        const entry = abs + 2 + i * 12;
        if (entry + 12 > view.byteLength) break;
        const tag = view.getUint16(entry, little);
        const type = view.getUint16(entry + 2, little);
        const num = view.getUint32(entry + 4, little);

        if (tag === 0x8769 && depth === 0 && type === 4) {
          readIfd(view.getUint32(entry + 8, little), 1);
          continue;
        }

        const name = EXIF_NAMES[tag];
        if (!name || seen.has(tag)) continue;
        const raw = readTiffEntry(view, bytes, tiffStart, entry, tag, type, num, little);
        const value = formatExifValue(tag, raw);
        if (!value) continue;
        seen.add(tag);
        addTag(tags, name, value, 12);
      }
    }

    readIfd(firstIfd, 0);
  } catch (error) {
    /* A damaged or unusual EXIF block is skipped. */
  }
  return tags;
}

function parseJpeg(bytes) {
  if (bytes.length < 4) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;
  let width = 0;
  let height = 0;
  let precision = 0;
  let components = 0;
  let frameName = '';
  let gainMap = false;
  let tags = [];

  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xFF) {
      offset += 1;
      continue;
    }
    let marker = bytes[offset + 1];
    while (marker === 0xFF && offset + 3 < bytes.length) {
      offset += 1;
      marker = bytes[offset + 1];
    }
    if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) {
      offset += 2;
      continue;
    }
    if (marker === 0xD9 || marker === 0xDA) break;
    if (offset + 4 > bytes.length) break;
    const length = u16be(bytes, offset + 2);
    if (length < 2 || offset + 2 + length > bytes.length) break;
    const start = offset + 4;
    const segmentLength = length - 2;

    if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC && segmentLength >= 6) {
      precision = bytes[start];
      height = u16be(bytes, start + 1);
      width = u16be(bytes, start + 3);
      components = bytes[start + 5];
      const names = { 0xC0: 'Baseline', 0xC1: 'Extended sequential', 0xC2: 'Progressive', 0xC3: 'Lossless', 0xC5: 'Differential sequential', 0xC6: 'Differential progressive', 0xC7: 'Differential lossless', 0xC9: 'Arithmetic', 0xCA: 'Arithmetic progressive', 0xCB: 'Arithmetic lossless' };
      frameName = names[marker] || 'JPEG';
    } else if (marker === 0xE1 && segmentLength >= 6) {
      const header = ascii(bytes, start, 6);
      if (isExifHeader(bytes, start) || header === 'Exif\u0000\u0000') {
        if (!tags.length) tags = parseTiff(bytes, start + 6);
      } else {
        const xmp = ascii(bytes, start, Math.min(segmentLength, 4096));
        if (/hdr-gain-map|21496/i.test(xmp)) gainMap = true;
      }
    }

    offset += 2 + length;
  }

  if (!width || !height) return null;

  let hdrValue = 'SDR';
  let hdrNote = 'Standard dynamic range';
  if (gainMap) {
    hdrValue = 'HDR gain map';
    hdrNote = 'Contains an HDR gain map';
  } else if (precision > 8) {
    hdrValue = 'High bit depth';
    hdrNote = `${precision}-bit JPEG. HDR depends on the color profile.`;
  }

  return {
    codec: 'JPG',
    codecNote: `${frameName}${precision ? ` · ${precision}-bit` : ''}${components ? ` · ${components} ch` : ''}`,
    width,
    height,
    hdrValue,
    hdrNote,
    durationMs: null,
    tags
  };
}

function isExifHeader(bytes, start) {
  return bytes[start] === 0x45 && bytes[start + 1] === 0x78 && bytes[start + 2] === 0x69
    && bytes[start + 3] === 0x66 && bytes[start + 4] === 0 && bytes[start + 5] === 0;
}

export { parseJpeg, parseTiff, isExifHeader };
