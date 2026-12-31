/* Shared preset categories and setup-source metadata. */

export const PRESET_CATEGORIES = ['image', 'audio', 'video', 'pdf', 'utility'];

export const PRESET_CATEGORY_META = {
  image: { label: 'IMAGE', workspace: 'Convert Image' },
  audio: { label: 'AUDIO', workspace: 'Audio / Video' },
  video: { label: 'VIDEO', workspace: 'Audio / Video' },
  pdf: { label: 'PDF', workspace: 'PDF Toolkit' },
  utility: { label: 'UTILITY', workspace: 'Files & Utilities' }
};

export const PRESET_SETUP_SOURCES = [
  { value: 'image', label: 'Image · Convert Image' },
  { value: 'av', label: 'Audio / Video' },
  { value: 'pdf', label: 'PDF Toolkit' },
  { value: 'utils', label: 'Files & Utilities' }
];

export function presetCategoryLabel(category) {
  return (PRESET_CATEGORY_META[category] || PRESET_CATEGORY_META.image).label;
}

export function presetWorkspace(category) {
  return (PRESET_CATEGORY_META[category] || PRESET_CATEGORY_META.image).workspace;
}
