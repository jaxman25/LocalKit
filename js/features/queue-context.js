/* Tool-aware copy, labels, and routes for the queue sheet. */

import { PLACEHOLDERS } from '../placeholders.js';
import { UTILITY_TOOL_IDS, UTILITY_META } from '../utils/state.js';

const AV_TOOLS = new Set([
  'convert-audio', 'video-to-audio', 'video-to-video', 'video-to-gif',
  'video-compressor', 'noise-reduction', 'equalizer', 'stabilize-video',
  'ringtone-maker', 'level-volume'
]);

const IMAGE_TOOLS = new Set(['convert-image', 'edit-metadata', 'exif-removal', 'clean-exif-folder', 'media-info']);
const PDF_TOOLS = new Set(['pdf-toolkit']);

export const MIXED_COPY = {
  neutral: 'Files will appear here, even while you visit other sections.',
  cta: 'Go to active tool'
};

/* Context for the active tool: copy, primary action label, and where it routes. */
export function activeToolContext(toolId) {
  const id = toolId || 'convert-audio';

  if (AV_TOOLS.has(id)) {
    return {
      type: 'av',
      toolId: id,
      title: 'Audio / Video',
      cta: 'Go to Convert',
      empty: 'Add audio or video from the Convert screen.',
      hint: 'Convert audio or video to get started.',
      action: 'Convert audio or video'
    };
  }

  if (IMAGE_TOOLS.has(id)) {
    return {
      type: 'image',
      toolId: id,
      title: 'Convert Image',
      cta: 'Go to Convert',
      empty: 'Add images from the Convert screen.',
      hint: 'Convert images to get started.',
      action: 'Convert images'
    };
  }

  if (PDF_TOOLS.has(id)) {
    return {
      type: 'pdf',
      toolId: id,
      title: 'PDF Toolkit',
      cta: 'Go to PDF Toolkit',
      empty: 'Add PDFs from the PDF Toolkit.',
      hint: 'Process PDFs to get started.',
      action: 'Process PDFs'
    };
  }

  if (UTILITY_TOOL_IDS.has(id)) {
    const item = UTILITY_META[id];
    return {
      type: 'utility',
      toolId: id,
      title: item.title,
      cta: item.cta,
      empty: item.empty,
      hint: item.hint,
      action: item.title
    };
  }

  const item = PLACEHOLDERS[id];
  if (item) {
    if (item.group === 'pdf') {
      return {
        type: 'pdf',
        toolId: id,
        title: item.title,
        cta: `Go to ${item.title}`,
        empty: `Add files from the ${item.title}.`,
        hint: 'Process files to get started.',
        action: 'Process files'
      };
    }
    if (item.group === 'media') {
      return {
        type: 'av',
        toolId: id,
        title: item.title,
        cta: `Go to ${item.title}`,
        empty: 'Add audio or video from the Convert screen.',
        hint: 'Convert audio or video to get started.',
        action: 'Convert audio or video'
      };
    }
    return {
      type: 'pdf',
      toolId: id,
      title: item.title,
      cta: `Go to ${item.title}`,
      empty: `Add files from the ${item.title}.`,
      hint: 'Process files to get started.',
      action: 'Process files'
    };
  }

  return activeToolContext('convert-audio');
}
