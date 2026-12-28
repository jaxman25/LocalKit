/* ISO BMFF (AVIF/HEIF) box reader. */

import { ascii, u16be, u32be } from '../metadata.js';

function parseIsoBmff(bytes) {
  const info = { width: 0, height: 0, bitDepth: 0, transfer: null, gainMap: false };
  const brandSize = u32be(bytes, 0);
  const major = ascii(bytes, 8, 4);
  const brands = [major];
  for (let p = 16; p + 4 <= Math.min(brandSize, 64, bytes.length); p += 4) brands.push(ascii(bytes, p, 4));
  const containers = new Set(['meta', 'iprp', 'ipco', 'moov', 'trak', 'mdia', 'minf', 'stbl']);

  function walk(start, end, depth) {
    let pos = start;
    while (pos + 8 <= end && depth < 8) {
      let size = u32be(bytes, pos);
      const type = ascii(bytes, pos + 4, 4);
      let header = 8;
      if (size === 1) {
        if (pos + 16 > end) break;
        size = u32be(bytes, pos + 8) * 4294967296 + u32be(bytes, pos + 12);
        header = 16;
      } else if (size === 0) {
        size = end - pos;
      }
      if (size < header || pos + size > end) break;
      const dataStart = pos + header;
      const boxEnd = pos + size;

      if (type === 'ispe' && size >= 20) {
        const width = u32be(bytes, dataStart + 4);
        const height = u32be(bytes, dataStart + 8);
        if (width && height && !info.width) {
          info.width = width;
          info.height = height;
        }
      } else if (type === 'pixi' && size >= 16) {
        const channels = bytes[dataStart + 4];
        if (channels > 0 && channels <= 16 && dataStart + 5 + channels <= boxEnd) {
          let bits = 0;
          for (let i = 0; i < channels; i += 1) bits = Math.max(bits, bytes[dataStart + 5 + i]);
          info.bitDepth = Math.max(info.bitDepth, bits);
        }
      } else if (type === 'colr' && size >= 15 && ascii(bytes, dataStart, 4) === 'nclx') {
        info.transfer = u16be(bytes, dataStart + 6);
      } else if (type === 'auxC') {
        const urn = ascii(bytes, dataStart + 4, Math.min(96, size - 4)).toLowerCase();
        if (/gainmap|tmap|hdr/.test(urn)) info.gainMap = true;
      } else if (containers.has(type)) {
        const childStart = pos + header + (type === 'meta' ? 4 : 0);
        if (childStart < boxEnd) walk(childStart, boxEnd, depth + 1);
      }
      pos = boxEnd;
    }
  }

  walk(0, bytes.length, 0);

  let codec = 'AVIF';
  if (brands.some((brand) => /^hei[cx]$|^hev[xm]$|^mif1$/.test(brand)) && !brands.includes('avif')) codec = 'HEIF';

  let hdrValue = 'SDR';
  let hdrNote = 'Standard dynamic range';
  if (info.transfer === 16) {
    hdrValue = 'HDR · PQ';
    hdrNote = `PQ transfer${info.bitDepth ? `, ${info.bitDepth}-bit` : ''}`;
  } else if (info.transfer === 18) {
    hdrValue = 'HDR · HLG';
    hdrNote = `HLG transfer${info.bitDepth ? `, ${info.bitDepth}-bit` : ''}`;
  } else if (info.gainMap) {
    hdrValue = 'HDR gain map';
    hdrNote = 'Contains a gain map image';
  } else if (info.bitDepth >= 10) {
    hdrValue = 'High bit depth';
    hdrNote = `${info.bitDepth}-bit. HDR depends on the color box.`;
  }

  return {
    codec: 'AVIF',
    codecNote: `${info.bitDepth ? `${info.bitDepth}-bit` : 'ISO BMFF image'}${codec === 'HEIF' ? ' · HEIF brand' : ''}`,
    width: info.width,
    height: info.height,
    hdrValue,
    hdrNote,
    durationMs: null,
    tags: []
  };
}

export { parseIsoBmff };
