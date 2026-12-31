/* Placeholder tools: each one opens a monochrome "Coming soon" workspace until it is built. */

export const PLACEHOLDERS = {
  'document-converter': {
    title: 'Document Converter',
    blurb: 'Turn documents into PDF or plain text, fully on this device. Coming soon.',
    icon: 'file-text',
    group: 'pdf'
  },
  'office-pdf': {
    title: 'Office ↔ PDF',
    blurb: 'Convert office files to PDF and back without uploading. Coming soon.',
    icon: 'file-text',
    group: 'pdf'
  },
  'trim-silence': {
    title: 'Trim & Remove Silence',
    blurb: 'Trim clips and cut quiet gaps at exact points. Coming soon.',
    icon: 'cut',
    group: 'media'
  },
  'ocr': {
    title: 'OCR',
    blurb: 'Read text from images and scanned pages on this device. Coming soon.',
    icon: 'scan',
    group: 'utils'
  }
};

export const DEFAULT_PLACEHOLDER = 'document-converter';

export function isPlaceholderTool(id) {
  return Object.prototype.hasOwnProperty.call(PLACEHOLDERS, id);
}
