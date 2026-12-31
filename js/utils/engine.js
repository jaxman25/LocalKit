/* Local Files & Utilities engine: SHA-256, ZIP pack/read/extract, 7z listing/extract, safe paths. */

export const MAX_UTIL_FILES = 40;
export const MAX_UTIL_BYTES = 40 * 1024 * 1024;
export const UNSAFE_ARCHIVE_MESSAGE = 'Archive rejected: it contains a path that could write outside the target folder (../ or an absolute path). Nothing was extracted.';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8');

export async function sha256Hex(input) {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function shortHash(hash, length = 16) {
  const text = String(hash || '');
  return text.length > length ? `${text.slice(0, length)}…` : text;
}

export async function yieldFrame() {
  await new Promise((resolve) => window.setTimeout(resolve, 0));
}

/* Reject absolute paths, drive paths, NUL bytes, and any parent traversal segment. */
export function isUnsafeArchivePath(rawName) {
  const raw = String(rawName || '');
  if (!raw || raw.includes('\0')) return true;
  const name = raw.replace(/\\/g, '/');
  if (name.startsWith('/')) return true;
  if (/^[A-Za-z]:/.test(name)) return true;
  const parts = name.split('/');
  if (parts.some((part) => part === '..')) return true;
  const resolved = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    resolved.push(part);
  }
  if (!resolved.length) return true;
  return resolved.some((part) => part === '..');
}

export function normalizeArchivePath(rawName) {
  const name = String(rawName || '').replace(/\\/g, '/');
  if (isUnsafeArchivePath(name)) return null;
  return name.split('/').filter((part) => part && part !== '.').join('/');
}

export function unsafeEntries(entries) {
  return entries.filter((entry) => isUnsafeArchivePath(entry.path) || (entry.path || '').replace(/\\/g, '/').startsWith('/'));
}

function dosDateTime(dateValue) {
  const date = dateValue instanceof Date && !Number.isNaN(dateValue.getTime()) ? dateValue : new Date();
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  return {
    time: ((date.getHours() & 31) << 11) | ((date.getMinutes() & 63) << 5) | ((Math.floor(date.getSeconds() / 2)) & 31),
    date: (((year - 1980) & 127) << 9) | (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31)
  };
}

async function deflateRaw(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot decompress Zip archives.');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function writeU16(view, offset, value) {
  view.setUint16(offset, value & 0xFFFF, true);
}

function writeU32(view, offset, value) {
  view.setUint32(offset, value >>> 0, true);
}

/* Build a standard ZIP (deflate when smaller, store otherwise) from { path, blob, lastModified }. */
export async function createZip(entries, onProgress) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  let count = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const path = normalizeArchivePath(entry.path || entry.name || '');
    if (!path || path.endsWith('/')) continue;
    const bytes = entry.bytes instanceof Uint8Array ? entry.bytes : new Uint8Array(await (entry.blob || entry.file).arrayBuffer());
    const crc = crc32(bytes);
    const deflated = await deflateRaw(bytes);
    const useDeflate = Boolean(deflated && deflated.length > 0 && deflated.length < bytes.length);
    const data = useDeflate ? deflated : bytes;
    const method = useDeflate ? 8 : 0;
    const nameBytes = encoder.encode(path);
    const stamp = dosDateTime(entry.lastModified ? new Date(entry.lastModified) : new Date());

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    writeU32(lv, 0, 0x04034b50);
    writeU16(lv, 4, 20);
    writeU16(lv, 6, 0x0800);
    writeU16(lv, 8, method);
    writeU16(lv, 10, stamp.time);
    writeU16(lv, 12, stamp.date);
    writeU32(lv, 14, crc);
    writeU32(lv, 18, data.length);
    writeU32(lv, 22, bytes.length);
    writeU16(lv, 26, nameBytes.length);
    writeU16(lv, 28, 0);
    local.set(nameBytes, 30);
    localParts.push(local, data);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    writeU32(cv, 0, 0x02014b50);
    writeU16(cv, 4, 20);
    writeU16(cv, 6, 20);
    writeU16(cv, 8, 0x0800);
    writeU16(cv, 10, method);
    writeU16(cv, 12, stamp.time);
    writeU16(cv, 14, stamp.date);
    writeU32(cv, 16, crc);
    writeU32(cv, 20, data.length);
    writeU32(cv, 24, bytes.length);
    writeU16(cv, 28, nameBytes.length);
    writeU16(cv, 30, 0);
    writeU16(cv, 32, 0);
    writeU16(cv, 34, 0);
    writeU16(cv, 36, 0);
    writeU32(cv, 38, 0);
    writeU32(cv, 42, offset);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length + data.length;
    count += 1;
    if (onProgress) onProgress((i + 1) / (entries.length + 1));
    await yieldFrame();
  }

  if (!count) throw new Error('Add at least one file to pack.');
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  writeU32(ev, 0, 0x06054b50);
  writeU16(ev, 4, 0);
  writeU16(ev, 6, 0);
  writeU16(ev, 8, count);
  writeU16(ev, 10, count);
  writeU32(ev, 12, centralSize);
  writeU32(ev, 16, offset);
  writeU16(ev, 20, 0);

  const total = offset + centralSize + end.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const part of localParts) { out.set(part, pos); pos += part.length; }
  for (const part of centralParts) { out.set(part, pos); pos += part.length; }
  out.set(end, pos);
  if (onProgress) onProgress(1);
  return out;
}

function findEndOfCentralDirectory(bytes) {
  const min = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= min; i -= 1) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) return i;
  }
  return -1;
}

function readZipEntryNames(view) {
  return view;
}

/* Read a ZIP central directory without extracting any file data. */
export function readZip(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = findEndOfCentralDirectory(bytes);
  if (eocd < 0) throw new Error('This file is not a valid ZIP archive.');
  const totalEntries = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (centralOffset + centralSize > bytes.length) throw new Error('This ZIP archive is damaged or incomplete.');
  const entries = [];
  let pos = centralOffset;
  for (let i = 0; i < totalEntries; i += 1) {
    if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) throw new Error('This ZIP archive is damaged or incomplete.');
    const flags = view.getUint16(pos + 8, true);
    const method = view.getUint16(pos + 10, true);
    const crc = view.getUint32(pos + 16, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const size = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const externalAttr = view.getUint32(pos + 38, true);
    const localOffset = view.getUint32(pos + 42, true);
    if (pos + 46 + nameLen > bytes.length) throw new Error('This ZIP archive is damaged or incomplete.');
    const nameBytes = bytes.subarray(pos + 46, pos + 46 + nameLen);
    const path = decoder.decode(nameBytes).replace(/\\/g, '/');
    const dir = path.endsWith('/') || ((externalAttr & 0x10) !== 0 && size === 0);
    entries.push({ path, dir, size, compressedSize, method, flags, crc, localOffset, unsafe: isUnsafeArchivePath(path) });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return { format: 'zip', entries, files: entries.filter((entry) => !entry.dir), unsafe: entries.filter((entry) => entry.unsafe) };
}

async function extractZipEntry(bytes, view, entry) {
  if (entry.flags & 0x1) throw new Error('Encrypted ZIP archives are not supported.');
  const at = entry.localOffset;
  if (at + 30 > bytes.length || view.getUint32(at, true) !== 0x04034b50) throw new Error('This ZIP archive is damaged or incomplete.');
  const nameLen = view.getUint16(at + 26, true);
  const extraLen = view.getUint16(at + 28, true);
  const start = at + 30 + nameLen + extraLen;
  const end = start + entry.compressedSize;
  if (end > bytes.length) throw new Error('This ZIP archive is damaged or incomplete.');
  const raw = bytes.subarray(start, end);
  if (entry.method === 0) return raw.slice();
  if (entry.method === 8) {
    const inflated = await inflateRaw(raw);
    if (inflated.length !== entry.size && entry.size > 0) throw new Error('This ZIP entry could not be decompressed correctly.');
    return inflated;
  }
  throw new Error(`Unsupported ZIP compression method (${entry.method}).`);
}

export async function extractZip(input, onProgress) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const listing = readZip(bytes);
  if (listing.unsafe.length) throw new Error(UNSAFE_ARCHIVE_MESSAGE);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const files = [];
  let total = 0;
  for (let i = 0; i < listing.files.length; i += 1) {
    const entry = listing.files[i];
    const path = normalizeArchivePath(entry.path);
    if (!path) throw new Error(UNSAFE_ARCHIVE_MESSAGE);
    const data = await extractZipEntry(bytes, view, entry);
    total += data.length;
    if (total > 512 * 1024 * 1024) throw new Error('This archive is too large to extract safely in the browser tab.');
    files.push({ path, bytes: data, size: data.length });
    if (onProgress) onProgress((i + 1) / (listing.files.length + 1));
    await yieldFrame();
  }
  if (!files.length) throw new Error('This archive has no files to extract.');
  if (onProgress) onProgress(1);
  return { entries: listing.entries, files };
}

/* ---------- 7z (7z-wasm) ---------- */

let sevenZipPromise = null;
let sevenZipStdout = [];
let sevenZipStderr = [];

async function loadSevenZip() {
  if (!sevenZipPromise) {
    sevenZipPromise = import('../../vendor/7z/7zz.es6.js')
      .then((mod) => mod.default({
        locateFile: (name) => new URL(`../../vendor/7z/${String(name).replace(/^\//, '')}`, import.meta.url).href,
        print: (line) => sevenZipStdout.push(String(line)),
        printErr: (line) => sevenZipStderr.push(String(line))
      }))
      .catch((error) => {
        sevenZipPromise = null;
        throw new Error(`7z support could not load: ${error.message || error}`);
      });
  }
  return sevenZipPromise;
}

function clearSevenZipLog() {
  sevenZipStdout = [];
  sevenZipStderr = [];
}

function runSevenZip(sz, args) {
  clearSevenZipLog();
  let threw = null;
  try {
    sz.callMain(args);
  } catch (error) {
    threw = error;
  }
  const text = sevenZipStdout.join('\n');
  const err = sevenZipStderr.join('\n');
  if (threw && !/ExitStatus|Program terminated/i.test(String(threw.message || threw))) throw threw;
  if (/Everything is Ok/i.test(text)) return { text, err };
  if (threw || /ERROR|Can not open|Cannot open|Unsupported Method|Data Error/i.test(`${text}\n${err}`)) {
    if (/Wrong password|Can not open encrypted archive/i.test(`${text}\n${err}`)) throw new Error('Encrypted 7z archives are not supported.');
    throw new Error('7-Zip could not read this archive. It may be damaged or use an unsupported format.');
  }
  return { text, err };
}

function parseSevenZipListing(text) {
  const entries = [];
  const sections = text.split(/\r?\n-{10}\r?\n/);
  const body = sections.slice(1).join('\n');
  const chunks = body.split(/\r?\n\s*\r?\n/);
  for (const chunk of chunks) {
    const fields = {};
    for (const line of chunk.split(/\r?\n/)) {
      const match = line.match(/^([A-Za-z ]+?) = (.*)$/);
      if (match) fields[match[1].trim()] = match[2].trim();
    }
    if (!fields.Path) continue;
    const dir = /^D/.test(fields.Attributes || '') || (fields.Folder === '+');
    const rawPath = fields.Path.replace(/\\/g, '/');
    entries.push({
      path: rawPath,
      dir,
      size: Number(fields.Size) || 0,
      unsafe: isUnsafeArchivePath(rawPath)
    });
  }
  return entries;
}

function resetMemFsDir(sz, dir) {
  const remove = (target) => {
    let stat = null;
    try { stat = sz.FS.stat(target); } catch { return; }
    const isDir = typeof stat.isDir === 'boolean' ? stat.isDir : (typeof sz.FS.isDir === 'function' ? sz.FS.isDir(stat.mode) : false);
    if (isDir) {
      for (const name of sz.FS.readdir(target)) {
        if (name === '.' || name === '..') continue;
        remove(`${target}/${name}`);
      }
      sz.FS.rmdir(target);
    } else {
      sz.FS.unlink(target);
    }
  };
  remove(dir);
  sz.FS.mkdir(dir);
}

async function writeSevenZipInput(sz, bytes) {
  const archivePath = '/utils-input.7z';
  try { sz.FS.unlink(archivePath); } catch {}
  const stream = sz.FS.open(archivePath, 'w+');
  sz.FS.write(stream, bytes, 0, bytes.length);
  sz.FS.close(stream);
  return archivePath;
}

export async function read7z(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const sz = await loadSevenZip();
  const archivePath = await writeSevenZipInput(sz, bytes);
  const { text } = runSevenZip(sz, ['l', '-slt', archivePath]);
  const entries = parseSevenZipListing(text);
  return { format: '7z', entries, files: entries.filter((entry) => !entry.dir), unsafe: entries.filter((entry) => entry.unsafe) };
}

export async function extract7z(input, onProgress) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const sz = await loadSevenZip();
  const archivePath = await writeSevenZipInput(sz, bytes);
  const listing = runSevenZip(sz, ['l', '-slt', archivePath]);
  const entries = parseSevenZipListing(listing.text);
  if (entries.some((entry) => entry.unsafe)) throw new Error(UNSAFE_ARCHIVE_MESSAGE);
  const outDir = '/utils-output';
  resetMemFsDir(sz, outDir);
  if (onProgress) onProgress(0.15);
  runSevenZip(sz, ['x', archivePath, `-o${outDir}`, '-y']);
  const files = [];
  const walk = (dir, prefix) => {
    const names = sz.FS.readdir(dir);
    for (const name of names) {
      if (name === '.' || name === '..') continue;
      const full = `${dir}/${name}`;
      const rel = prefix ? `${prefix}/${name}` : name;
      const stat = sz.FS.stat(full);
      const isDir = typeof stat.isDir === 'boolean' ? stat.isDir : (typeof sz.FS.isDir === 'function' ? sz.FS.isDir(stat.mode) : false);
      if (isDir) {
        walk(full, rel);
      } else {
        const data = sz.FS.readFile(full);
        if (isUnsafeArchivePath(rel)) throw new Error(UNSAFE_ARCHIVE_MESSAGE);
        files.push({ path: rel, bytes: new Uint8Array(data), size: data.length });
      }
    }
  };
  walk(outDir, '');
  if (!files.length) throw new Error('This archive has no files to extract.');
  if (onProgress) onProgress(1);
  return { entries, files };
}

export function readArchiveBytes(input) {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

export { readZipEntryNames };
