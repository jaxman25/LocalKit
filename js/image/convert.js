/* Decode an image and encode it with a canvas. */

import { FORMATS } from '../config.js';
import { replaceExtension } from '../dom.js';

async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch (error) {
      /* Fall back to an image element for files the browser can show but not bitmap-decode. */
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode'));
    };
    image.src = url;
  });
}

async function convertImage(file, format, quality) {
  const meta = FORMATS[format];
  let decoded = null;
  let canvas = null;

  try {
    decoded = await decodeImage(file);
    const width = decoded.width || decoded.naturalWidth;
    const height = decoded.height || decoded.naturalHeight;
    if (!width || !height) throw new Error('empty');

    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('context');

    if (format === 'image/jpeg') {
      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, width, height);
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(decoded, 0, 0, width, height);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('encode'));
        },
        format,
        format === 'image/png' ? undefined : quality
      );
    });

    if (blob.type && blob.type !== format) throw new Error('format');

    return {
      blob,
      format,
      name: replaceExtension(file.name || 'image', meta.ext)
    };
  } finally {
    if (decoded && typeof decoded.close === 'function') decoded.close();
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

function describeError(error, format) {
  if (error && error.message === 'format') {
    return `This browser could not save ${FORMATS[format].label} files. Try PNG or JPG.`;
  }
  return 'Could not read this image. It may be damaged or use an unsupported variant.';
}

export { decodeImage, convertImage, describeError };
