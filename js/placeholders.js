/* Placeholder tools: each one opens a monochrome "Coming soon" workspace until it is built. */

export const PLACEHOLDERS = {
  'pdf-toolkit': {
    title: 'PDF Toolkit',
    blurb: 'Merge, split, compress, and protect PDF files on this device. This workspace is not ready yet.',
    icon: 'file-text',
    group: 'pdf'
  },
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
  'batch-rename': {
    title: 'Batch Rename',
    blurb: 'Rename many files at once with patterns and numbering. Coming soon.',
    icon: 'edit',
    group: 'utils'
  },
  'duplicate-finder': {
    title: 'Duplicate Finder',
    blurb: 'Find identical files by content so you can clean up safely. Coming soon.',
    icon: 'copy',
    group: 'utils'
  },
  'checksum': {
    title: 'Checksum (SHA-256)',
    blurb: 'Create a SHA-256 checksum for a file and compare it with another. Coming soon.',
    icon: 'hash',
    group: 'utils'
  },
  'archive': {
    title: 'Archive (Zip / 7z)',
    blurb: 'Pack files into Zip or 7z archives, or unpack one. Coming soon.',
    icon: 'archive',
    group: 'utils'
  },
  'ocr': {
    title: 'OCR',
    blurb: 'Read text from images and scanned pages on this device. Coming soon.',
    icon: 'scan',
    group: 'utils'
  }
};

export const DEFAULT_PLACEHOLDER = 'pdf-toolkit';

export function isPlaceholderTool(id) {
  return Object.prototype.hasOwnProperty.call(PLACEHOLDERS, id);
}
