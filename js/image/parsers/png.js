/* PNG header and text-chunk reader. */

import { ascii, u32be, decodeBytes, addTag, EMBED_TAG_NAMES } from '../metadata.js';

function parsePng(bytes) {
  if (bytes.length < 33) return null;
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = -1;
  let cicp = null;
  const tags = [];

  while (offset + 12 <= bytes.length) {
    const length = u32be(bytes, offset);
    const type = ascii(bytes, offset + 4, 4);
    const start = offset + 8;
    if (start + length + 4 > bytes.length) break;

    if (type === 'IHDR' && length >= 13) {
      width = u32be(bytes, start);
      height = u32be(bytes, start + 4);
      bitDepth = bytes[start + 8];
      colorType = bytes[start + 9];
    } else if (type === 'cICP' && length >= 4) {
      cicp = { primaries: bytes[start], transfer: bytes[start + 1], matrix: bytes[start + 2], fullRange: bytes[start + 3] };
    } else if (type === 'tEXt' || type === 'iTXt') {
      const data = bytes.subarray(start, start + length);
      const zero = data.indexOf(0);
      if (zero > 0) {
        const keyword = decodeBytes(data.subarray(0, zero), 'latin1').toLowerCase();
        const display = EMBED_TAG_NAMES.get(keyword);
        if (display) {
          let textStart = zero + 1;
          if (type === 'iTXt') {
            const compressed = data[zero + 1] === 1;
            if (compressed) textStart = -1;
            else {
              let cursor = zero + 3;
              const languageEnd = data.indexOf(0, cursor);
              if (languageEnd < 0) textStart = -1;
              else {
                const translatedEnd = data.indexOf(0, languageEnd + 1);
                textStart = translatedEnd < 0 ? -1 : translatedEnd + 1;
              }
            }
          }
          if (textStart >= 0 && textStart < data.length) {
            addTag(tags, display, decodeBytes(data.subarray(textStart), 'utf-8'), 10);
          }
        }
      }
    } else if (type === 'IEND') {
      break;
    }

    offset = start + length + 4;
  }

  if (!width || !height) return null;

  const colorNames = { 0: 'Gray', 2: 'RGB', 3: 'Indexed', 4: 'Gray + alpha', 6: 'RGBA' };
  const colorName = colorNames[colorType] || 'Color';
  let hdrValue = 'SDR';
  let hdrNote = 'Standard dynamic range';
  if (cicp && (cicp.transfer === 16 || cicp.transfer === 18)) {
    hdrValue = cicp.transfer === 16 ? 'HDR · PQ' : 'HDR · HLG';
    hdrNote = `cICP ${cicp.transfer === 16 ? 'PQ' : 'HLG'} transfer${bitDepth === 16 ? ', 16-bit' : ''}`;
  } else if (bitDepth === 16) {
    hdrValue = 'Extended range';
    hdrNote = '16-bit PNG. HDR depends on the embedded color profile.';
  }

  return {
    codec: 'PNG',
    codecNote: `${bitDepth}-bit ${colorName}`,
    width,
    height,
    hdrValue,
    hdrNote,
    durationMs: null,
    tags
  };
}

export { parsePng };
