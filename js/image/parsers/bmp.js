/* BMP header reader. */

import { u16le, u32le } from '../metadata.js';

function parseBmp(bytes) {
  if (bytes.length < 30) return null;
  const dibSize = u32le(bytes, 14);
  let width = 0;
  let height = 0;
  let bitCount = 0;
  if (dibSize === 12) {
    width = u16le(bytes, 18);
    height = u16le(bytes, 20);
    bitCount = Math.round(u16le(bytes, 24) / 3) * 8;
  } else if (dibSize >= 40) {
    width = u32le(bytes, 18) | 0;
    height = (u32le(bytes, 22) | 0);
    bitCount = u16le(bytes, 28);
  }
  if (!width || !height) return null;
  return {
    codec: 'BMP',
    codecNote: bitCount ? `${bitCount}-bit` : 'Bitmap',
    width: Math.abs(width),
    height: Math.abs(height),
    hdrValue: 'SDR',
    hdrNote: 'Standard dynamic range',
    durationMs: null,
    tags: []
  };
}

export { parseBmp };
