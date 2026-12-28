/* GIF header, animation timing and comment reader. */

import { decodeBytes, u16le, addTag } from '../metadata.js';
import { plural } from '../../dom.js';

function parseGif(bytes) {
  if (bytes.length < 14) return null;
  const width = u16le(bytes, 6);
  const height = u16le(bytes, 8);
  if (!width || !height) return null;
  const packed = bytes[10];
  let pos = 13;
  if (packed & 0x80) pos += 3 * (1 << ((packed & 0x07) + 1));

  let frames = 0;
  let durationMs = 0;
  let pendingDelay = 0;
  const tags = [];

  function skipSubBlocks(start) {
    let p = start;
    while (p < bytes.length && bytes[p] !== 0) {
      const size = bytes[p];
      if (size === 0 || p + 1 + size > bytes.length) return -1;
      p += 1 + size;
    }
    return p < bytes.length ? p + 1 : -1;
  }

  while (pos < bytes.length) {
    const block = bytes[pos];
    if (block === 0x3B) break;
    if (block === 0x21) {
      if (pos + 2 > bytes.length) break;
      const label = bytes[pos + 1];
      if (label === 0xF9 && bytes[pos + 2] === 4 && pos + 7 <= bytes.length) {
        pendingDelay = u16le(bytes, pos + 4) * 10;
      } else if (label === 0xFE) {
        let text = '';
        let p = pos + 2;
        while (p < bytes.length && bytes[p] !== 0 && text.length < 300) {
          const size = bytes[p];
          if (p + 1 + size > bytes.length) break;
          text += decodeBytes(bytes.subarray(p + 1, p + 1 + size));
          p += 1 + size;
        }
        if (text.trim()) addTag(tags, 'Comment', text, 10);
      }
      const next = skipSubBlocks(pos + 2);
      if (next < 0) break;
      pos = next;
    } else if (block === 0x2C) {
      if (pos + 10 > bytes.length) break;
      frames += 1;
      durationMs += pendingDelay;
      pendingDelay = 0;
      const imagePacked = bytes[pos + 9];
      pos += 10;
      if (imagePacked & 0x80) pos += 3 * (1 << ((imagePacked & 0x07) + 1));
      pos += 1;
      const next = skipSubBlocks(pos);
      if (next < 0) break;
      pos = next;
    } else {
      break;
    }
  }

  if (frames === 0) frames = 1;
  return {
    codec: 'GIF',
    codecNote: frames > 1 ? `Animated · ${plural(frames, 'frame', 'frames')}` : 'Still image',
    width,
    height,
    hdrValue: 'SDR',
    hdrNote: 'Standard dynamic range',
    durationMs: frames > 1 && durationMs > 0 ? durationMs : null,
    tags
  };
}

export { parseGif };
