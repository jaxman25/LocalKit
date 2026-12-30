/* Local PDF engine: pdf-lib for document writes, pdf.js for rendering and raster ops. */

import { PDFDocument, StandardFonts, degrees, rgb } from '../../vendor/pdf/pdf-lib.esm.min.js';
import * as pdfjsLib from '../../vendor/pdf/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('../../vendor/pdf/pdf.worker.min.mjs', import.meta.url).href;

export function isPdfFile(file) {
  if (!file) return false;
  const type = String(file.type || '').toLowerCase();
  return type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
}

export async function toBytes(blob) {
  if (blob instanceof Uint8Array) return blob;
  if (blob instanceof ArrayBuffer) return new Uint8Array(blob);
  return new Uint8Array(await blob.arrayBuffer());
}

export function baseNameOf(name) {
  const value = String(name || 'document.pdf');
  const index = value.lastIndexOf('.');
  return (index > 0 ? value.slice(0, index) : value) || 'document';
}

export async function openPdfjs(bytes, password) {
  const params = {
    data: (await toBytes(bytes)).slice(),
    useWorkerFetch: false,
    isEvalSupported: false,
    disableAutoFetch: true
  };
  if (password !== undefined) params.password = password;
  return pdfjsLib.getDocument(params).promise;
}

export async function loadPdfInfo(file) {
  const bytes = await toBytes(file);
  let doc;
  try {
    doc = await openPdfjs(bytes);
  } catch (error) {
    if (error && error.name === 'PasswordException') {
      return { encrypted: true, pageCount: 0, sizes: [] };
    }
    throw new Error('Could not read this PDF. It may be damaged or not a PDF file.');
  }
  const sizes = [];
  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 1 });
    sizes.push({ width: viewport.width, height: viewport.height });
  }
  const pageCount = doc.numPages;
  try { await doc.destroy(); } catch {}
  return { encrypted: false, pageCount, sizes };
}

function grayscaleCanvas(ctx, canvas) {
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const gray = Math.round(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
    data[i] = gray;
    data[i + 1] = gray;
    data[i + 2] = gray;
  }
  ctx.putImageData(image, 0, 0);
}

/* Grayscale page thumbnails keep the workspace in the locked palette. */
export async function renderThumb(bytes, pageNumber, options = {}) {
  const { password, maxWidth = 120, maxHeight = 164 } = options;
  const doc = options.doc || await openPdfjs(bytes, password);
  try {
    const page = await doc.getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, maxWidth / base.width, maxHeight / base.height);
    const viewport = page.getViewport({ scale: Math.max(0.12, scale) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    grayscaleCanvas(ctx, canvas);
    return canvas.toDataURL('image/png');
  } finally {
    if (!options.doc) {
      try { await doc.destroy(); } catch {}
    }
  }
}

/* Parse "1-3, 5" into zero-based page indices. */
export function parseRanges(input, pageCount) {
  const text = String(input || '').trim();
  if (!text) throw new Error('Enter page ranges such as 1-3, 5.');
  const result = [];
  const parts = text.split(/[,\s]+/).filter(Boolean);
  for (const part of parts) {
    const match = part.match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (!match) throw new Error(`"${part}" is not a page or range.`);
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end < 1 || start > pageCount || end > pageCount) {
      throw new Error(`Page range "${part}" is outside 1-${pageCount}.`);
    }
    const step = start <= end ? 1 : -1;
    for (let n = start; step > 0 ? n <= end : n >= end; n += step) result.push(n - 1);
  }
  if (!result.length) throw new Error('Enter at least one page.');
  return result;
}

/* Split-only ranges: each comma-separated token becomes its own output part. */
export function parseSplitParts(input, pageCount) {
  const text = String(input || '').trim();
  if (!text) throw new Error('Enter ranges such as 1-4, 5-10.');
  const tokens = text.split(',').map((part) => part.trim()).filter(Boolean);
  if (!tokens.length) throw new Error('Enter at least one page range.');
  return tokens.map((token, index) => ({
    label: `part-${index + 1}`,
    pages: parseRanges(token, pageCount)
  }));
}

function pageRotation(page) {
  try {
    const rotation = page.getRotation();
    return rotation && Number.isFinite(rotation.angle) ? rotation.angle : 0;
  } catch {
    return 0;
  }
}

async function loadWriter(bytes, password) {
  const options = {};
  if (password !== undefined) options.password = password;
  try {
    return await PDFDocument.load(await toBytes(bytes), options);
  } catch (error) {
    const message = String(error && error.message || '');
    if (/encrypt/i.test(message)) throw new Error('This PDF is password protected. Remove the password first or enter it in Security.');
    if (/password/i.test(message)) throw new Error('The password is incorrect.');
    throw new Error('Could not read this PDF. It may be damaged.');
  }
}

export async function mergePdfs(entries, onProgress) {
  const out = await PDFDocument.create();
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const src = await loadWriter(entry.bytes, entry.password);
    const pages = parseRanges(entry.ranges, src.getPageCount());
    const copied = await out.copyPages(src, pages);
    copied.forEach((page) => out.addPage(page));
    if (onProgress) onProgress((i + 1) / (entries.length + 1));
  }
  if (onProgress) onProgress(1);
  return out.save();
}

export async function editPdfPages(bytes, pages, onProgress) {
  if (!pages.length) throw new Error('No pages remain. Keep at least one page.');
  const src = await loadWriter(bytes);
  const out = await PDFDocument.create();
  for (let i = 0; i < pages.length; i += 1) {
    const item = pages[i];
    const [page] = await out.copyPages(src, [item.index]);
    const base = pageRotation(page);
    page.setRotation(degrees(((base + (Number(item.rotation) || 0)) % 360 + 360) % 360));
    out.addPage(page);
    if (onProgress) onProgress((i + 1) / (pages.length + 1));
  }
  if (onProgress) onProgress(1);
  return out.save();
}

export async function splitPdf(bytes, options, onProgress) {
  const { mode = 'ranges', ranges = '', baseName = 'document', password } = options;
  const src = await loadWriter(bytes, password);
  const total = src.getPageCount();
  const parts = mode === 'explode'
    ? Array.from({ length: total }, (_, index) => ({ label: `page-${String(index + 1).padStart(2, '0')}`, pages: [index] }))
    : parseSplitParts(ranges, total);
  const outputs = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    const doc = await PDFDocument.create();
    const copied = await doc.copyPages(src, part.pages);
    copied.forEach((page) => doc.addPage(page));
    const outBytes = await doc.save();
    outputs.push({
      name: `${baseName}-${part.label}.pdf`,
      bytes: outBytes,
      format: 'pdf'
    });
    if (onProgress) onProgress((i + 1) / (parts.length + 1));
  }
  if (onProgress) onProgress(1);
  return outputs;
}

export async function encryptPdf(bytes, password) {
  const value = String(password || '');
  if (!value) throw new Error('Enter a password to add.');
  const doc = await loadWriter(bytes);
  doc.encrypt({ userPassword: value, ownerPassword: value });
  return doc.save();
}

export async function decryptPdf(bytes, password) {
  const value = String(password || '');
  if (!value) throw new Error('Enter the current password.');
  let src;
  try {
    src = await PDFDocument.load(await toBytes(bytes), { password: value });
  } catch (error) {
    const message = String(error && error.message || '');
    if (/password/i.test(message)) throw new Error('The password is incorrect.');
    throw new Error('Could not open this PDF with that password.');
  }
  /* Rebuild pages in a fresh document so the output has no encryption dictionary. */
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, src.getPageIndices());
  copied.forEach((page) => out.addPage(page));
  return out.save();
}

export async function addWatermark(bytes, options, onProgress) {
  const text = String(options.text || '').trim();
  if (!text) throw new Error('Enter watermark text.');
  const opacity = Math.min(0.85, Math.max(0.05, Number(options.opacity) || 0.18));
  const position = options.position || 'center';
  const doc = await loadWriter(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const color = rgb(0.42, 0.42, 0.42);
  const pages = doc.getPages();
  pages.forEach((page, index) => {
    const { width, height } = page.getSize();
    const minSide = Math.min(width, height);
    if (position === 'corner') {
      const size = Math.max(10, minSide * 0.045);
      const textWidth = font.widthOfTextAtSize(text, size);
      const margin = Math.max(14, minSide * 0.05);
      page.drawText(text, {
        x: Math.max(margin, width - textWidth - margin),
        y: margin,
        size,
        font,
        color,
        opacity
      });
    } else if (position === 'tile') {
      const size = Math.max(12, minSide * 0.07);
      const textWidth = font.widthOfTextAtSize(text, size);
      const stepX = textWidth + 90;
      const stepY = size * 3.4;
      for (let y = -height * 0.1; y < height + stepY; y += stepY) {
        for (let x = -width * 0.15; x < width + stepX; x += stepX) {
          page.drawText(text, {
            x,
            y,
            size,
            font,
            color,
            opacity,
            rotate: degrees(32)
          });
        }
      }
    } else {
      const size = Math.max(18, minSide * 0.14);
      const textWidth = font.widthOfTextAtSize(text, size);
      page.drawText(text, {
        x: Math.max(10, (width - textWidth * 0.84) / 2),
        y: height * 0.4,
        size,
        font,
        color,
        opacity,
        rotate: degrees(35)
      });
    }
    if (onProgress) onProgress((index + 1) / (pages.length + 1));
  });
  if (onProgress) onProgress(1);
  return doc.save();
}

const COMPRESS_LEVELS = {
  light: { scale: 1.5, quality: 0.82 },
  medium: { scale: 1.2, quality: 0.65 },
  strong: { scale: 0.95, quality: 0.48 }
};

function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.85) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not encode the page image.'));
    }, type, quality);
  });
}

export async function compressPdf(bytes, options, onProgress) {
  const level = COMPRESS_LEVELS[options && options.level] || COMPRESS_LEVELS.medium;
  const srcDoc = await openPdfjs(bytes, options && options.password);
  const out = await PDFDocument.create();
  try {
    const pages = srcDoc.numPages;
    for (let i = 1; i <= pages; i += 1) {
      const page = await srcDoc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: level.scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      const blob = await canvasToBlob(canvas, 'image/jpeg', level.quality);
      const imageBytes = await toBytes(blob);
      const image = await out.embedJpg(imageBytes);
      const outPage = out.addPage([base.width, base.height]);
      outPage.drawImage(image, { x: 0, y: 0, width: base.width, height: base.height });
      if (onProgress) onProgress((i / pages) * 0.95);
    }
  } finally {
    try { await srcDoc.destroy(); } catch {}
  }
  const saved = await out.save();
  if (onProgress) onProgress(1);
  return saved;
}

function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`Could not read image ${file.name}.`)); };
    img.src = url;
  });
}

async function imageToJpeg(file, maxSide, quality) {
  const img = await loadImageFile(file);
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
  return { bytes: await toBytes(blob), width, height };
}

function pageSizePoints(size, image) {
  if (size === 'letter') return { width: 612, height: 792, margin: 24 };
  if (size === 'auto') {
    const maxSide = 842;
    const scale = Math.max(image.width, image.height) > maxSide ? maxSide / Math.max(image.width, image.height) : 1;
    return { width: image.width * scale, height: image.height * scale, margin: 0 };
  }
  return { width: 595.28, height: 841.89, margin: 28 };
}

async function buildPhotosPdf(images, pageSize, quality, maxSide) {
  const out = await PDFDocument.create();
  for (const image of images) {
    const jpeg = await imageToJpeg(image.file || image, maxSide, quality);
    const embedded = await out.embedJpg(jpeg.bytes);
    const page = pageSizePoints(pageSize, jpeg);
    const pdfPage = out.addPage([page.width, page.height]);
    const availW = page.width - page.margin * 2;
    const availH = page.height - page.margin * 2;
    const scale = Math.min(availW / jpeg.width, availH / jpeg.height);
    const drawW = jpeg.width * scale;
    const drawH = jpeg.height * scale;
    pdfPage.drawImage(embedded, {
      x: (page.width - drawW) / 2,
      y: (page.height - drawH) / 2,
      width: drawW,
      height: drawH
    });
  }
  return out.save();
}

export async function photosToPdf(imageFiles, options, onProgress) {
  if (!imageFiles.length) throw new Error('Add at least one image.');
  const pageSize = options.pageSize || 'a4';
  const maxMb = Math.max(0.2, Number(options.maxMb) || 10);
  const limit = maxMb * 1024 * 1024;
  let quality = 0.86;
  let maxSide = 1800;
  let result = null;
  if (onProgress) onProgress(0.15);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    result = await buildPhotosPdf(imageFiles, pageSize, quality, maxSide);
    if (onProgress) onProgress(0.3 + attempt * 0.12);
    if (result.length <= limit) break;
    quality = Math.max(0.35, quality - 0.14);
    maxSide = Math.max(900, Math.round(maxSide * 0.78));
  }
  if (result.length > limit) {
    throw new Error(`Could not fit the PDF under ${maxMb} MB. Raise the limit or add smaller images.`);
  }
  if (onProgress) onProgress(1);
  return result;
}

export async function exportPagesAsImages(bytes, options, onProgress) {
  const { format = 'png', pages = [], baseName = 'document', password } = options;
  const doc = await openPdfjs(bytes, password);
  const total = doc.numPages;
  const indices = pages && pages.length ? pages : Array.from({ length: total }, (_, index) => index);
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const ext = format === 'jpg' ? 'jpg' : 'png';
  const outputs = [];
  try {
    for (let i = 0; i < indices.length; i += 1) {
      const pageIndex = indices[i];
      const page = await doc.getPage(pageIndex + 1);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(3, Math.max(0.5, 2200 / Math.max(base.width, base.height)));
      const viewport = page.getViewport({ scale: Math.max(1, Math.min(2.5, scale)) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const ctx = canvas.getContext('2d');
      if (format === 'jpg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      await page.render({ canvasContext: ctx, viewport }).promise;
      const blob = await canvasToBlob(canvas, mime, 0.92);
      outputs.push({
        name: `${baseName}-page-${String(pageIndex + 1).padStart(2, '0')}.${ext}`,
        blob,
        format: ext
      });
      if (onProgress) onProgress((i + 1) / (indices.length + 1));
    }
  } finally {
    try { await doc.destroy(); } catch {}
  }
  if (onProgress) onProgress(1);
  return outputs;
}
