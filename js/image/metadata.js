/* Metadata entry point. Shared byte/text helpers live here; format readers live in ./parsers. */

import { sourceLabel } from '../dom.js';
import { decodeImage } from './convert.js';
import { parsePng } from './parsers/png.js';
import { parseJpeg } from './parsers/jpeg.js';
import { parseWebp } from './parsers/webp.js';
import { parseGif } from './parsers/gif.js';
import { parseBmp } from './parsers/bmp.js';
import { parseIsoBmff } from './parsers/avif.js';

const EMBED_TAG_NAMES = new Map([
  ['title', 'Title'],
  ['author', 'Author'],
  ['artist', 'Artist'],
  ['description', 'Description'],
  ['comment', 'Comment'],
  ['software', 'Software'],
  ['copyright', 'Copyright'],
  ['creation time', 'Created'],
  ['create date', 'Created'],
  ['datetime', 'Date']
]);

function ascii(bytes, start, length) {
  let out = '';
  const end = Math.min(bytes.length, start + length);
  for (let i = Math.max(0, start); i < end; i += 1) out += String.fromCharCode(bytes[i]);
  return out;
}

function u16be(bytes, offset) {
  return ((bytes[offset] || 0) << 8) | (bytes[offset + 1] || 0);
}

function u16le(bytes, offset) {
  return (bytes[offset] || 0) | ((bytes[offset + 1] || 0) << 8);
}

function u32be(bytes, offset) {
  return (((bytes[offset] || 0) * 0x1000000) + (((bytes[offset + 1] || 0) << 16) | ((bytes[offset + 2] || 0) << 8) | (bytes[offset + 3] || 0))) >>> 0;
}

function u32le(bytes, offset) {
  return (((bytes[offset + 3] || 0) * 0x1000000) + (((bytes[offset + 2] || 0) << 16) | ((bytes[offset + 1] || 0) << 8) | (bytes[offset] || 0))) >>> 0;
}

function u24le(bytes, offset) {
  return (bytes[offset] || 0) | ((bytes[offset + 1] || 0) << 8) | ((bytes[offset + 2] || 0) << 16);
}

function decodeBytes(bytes, encoding = 'utf-8') {
  try {
    return new TextDecoder(encoding).decode(bytes);
  } catch (error) {
    return '';
  }
}

function cleanText(value, max = 96) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function trimNumber(value) {
  if (!Number.isFinite(value)) return '';
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toFixed(2)));
}

function addTag(tags, name, value, max = 12) {
  const cleanName = cleanText(name, 28);
  const cleanValue = cleanText(value, 96);
  if (!cleanName || !cleanValue) return;
  if (tags.some((tag) => tag.name === cleanName)) return;
  if (tags.length >= max) return;
  tags.push({ name: cleanName, value: cleanValue });
}

function parseImageHeaders(bytes, file) {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
    return parsePng(bytes);
  }
  if (bytes.length >= 3 && bytes[0] === 0xFF && bytes[1] === 0xD8) return parseJpeg(bytes);
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return parseWebp(bytes);
  if (bytes.length >= 6 && (ascii(bytes, 0, 6) === 'GIF87a' || ascii(bytes, 0, 6) === 'GIF89a')) return parseGif(bytes);
  if (bytes.length >= 2 && ascii(bytes, 0, 2) === 'BM') return parseBmp(bytes);
  if (bytes.length >= 12 && ascii(bytes, 4, 4) === 'ftyp') return parseIsoBmff(bytes);
  return null;
}

function fallbackMetadata(file) {
  return {
    codec: sourceLabel(file),
    codecNote: 'Header not recognized',
    width: 0,
    height: 0,
    hdrValue: 'Unknown',
    hdrNote: 'Could not read color information.',
    durationMs: null,
    tags: []
  };
}

async function inspectFile(file) {
  let parsed = null;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    parsed = parseImageHeaders(bytes, file);
  } catch (error) {
    parsed = null;
  }
  if (!parsed) parsed = fallbackMetadata(file);

  let width = parsed.width || 0;
  let height = parsed.height || 0;
  if (!width || !height) {
    try {
      const decoded = await decodeImage(file);
      width = decoded.width || decoded.naturalWidth || 0;
      height = decoded.height || decoded.naturalHeight || 0;
      if (typeof decoded.close === 'function') decoded.close();
    } catch (error) {
      /* Dimensions stay unknown when the image cannot be decoded. */
    }
  }

  const bitrateBps = parsed.durationMs && parsed.durationMs > 0
    ? Math.round((file.size * 8) / (parsed.durationMs / 1000))
    : null;

  return {
    codec: parsed.codec,
    codecNote: parsed.codecNote || '',
    width: width || null,
    height: height || null,
    hdrValue: parsed.hdrValue || 'Unknown',
    hdrNote: parsed.hdrNote || '',
    durationMs: parsed.durationMs || null,
    bitrateBps,
    tags: (parsed.tags || []).slice(0, 10)
  };
}

export {
  EMBED_TAG_NAMES,
  ascii,
  u16be,
  u16le,
  u32be,
  u32le,
  u24le,
  decodeBytes,
  cleanText,
  trimNumber,
  addTag,
  inspectFile
};
