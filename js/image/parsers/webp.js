/* WebP container reader. */

import { ascii, u16le, u24le, u32le } from '../metadata.js';
import { parseTiff, isExifHeader } from './jpeg.js';
import { plural } from '../../dom.js';

function parseWebp(bytes) {
  if (bytes.length < 30) return null;
  let offset = 12;
  let width = 0;
  let height = 0;
  let lossless = false;
  let animated = false;
  let frameCount = 0;
  let durationMs = 0;
  let tags = [];

  while (offset + 8 <= bytes.length) {
    const fourcc = ascii(bytes, offset, 4);
    const size = u32le(bytes, offset + 4);
    const start = offset + 8;
    if (start + size > bytes.length) break;

    if (fourcc === 'VP8X' && size >= 10) {
      const flags = bytes[start];
      animated = Boolean(flags & 0x02);
      width = 1 + u24le(bytes, start + 4);
      height = 1 + u24le(bytes, start + 7);
    } else if (fourcc === 'VP8 ' && size >= 10 && !width) {
      if (bytes[start + 3] === 0x9D && bytes[start + 4] === 0x01 && bytes[start + 5] === 0x2A) {
        width = u16le(bytes, start + 6) & 0x3FFF;
        height = u16le(bytes, start + 8) & 0x3FFF;
      }
    } else if (fourcc === 'VP8L' && size >= 5) {
      lossless = true;
      if (!width && bytes[start] === 0x2F) {
        const bits = u32le(bytes, start + 1);
        width = (bits & 0x3FFF) + 1;
        height = ((bits >>> 14) & 0x3FFF) + 1;
      }
    } else if (fourcc === 'ANMF' && size >= 16) {
      frameCount += 1;
      durationMs += u24le(bytes, start + 12);
    } else if (fourcc === 'EXIF' && size >= 8) {
      const tiffStart = start + (isExifHeader(bytes, start) ? 6 : 0);
      if (!tags.length) tags = parseTiff(bytes, tiffStart);
    }

    offset = start + size + (size % 2);
  }

  if (!width || !height) return null;

  if (animated && frameCount === 0) frameCount = 1;
  let codecNote = lossless ? 'Lossless' : 'Lossy';
  if (animated) codecNote = `Animated · ${plural(frameCount, 'frame', 'frames')}`;

  return {
    codec: 'WebP',
    codecNote,
    width,
    height,
    hdrValue: 'SDR',
    hdrNote: 'Standard dynamic range',
    durationMs: animated && durationMs > 0 ? durationMs : null,
    tags
  };
}

export { parseWebp };
