/* LocalKit constants: limits, formats, themes, storage keys, defaults, built-in presets. */

export const MAX_BYTES = 40 * 1024 * 1024;
export const MAX_FILES = 40;
export const HOLD_MS = 650;
export const SVG_NS = 'http://www.w3.org/2000/svg';

export const STORAGE = {
  theme: 'localkit-theme',
  settings: 'localkit-settings-v1',
  presets: 'localkit-presets-v2',
  presetsLegacy: 'localkit-presets-v1',
  drawer: 'localkit-queue-open-v1',
  logs: 'localkit-logs-v1'
};
export const DB_NAME = 'localkit-db';
export const DB_VERSION = 2;
export const STORE = 'jobs';
export const STORE_PDF = 'pdfJobs';

export const FORMAT_ORDER = ['image/webp', 'image/png', 'image/jpeg'];
export const FORMATS = {
  'image/webp': {
    label: 'WebP',
    ext: 'webp',
    badge: 'Small & sharp',
    help: 'Small files with good quality. Keeps transparent areas.'
  },
  'image/png': {
    label: 'PNG',
    ext: 'png',
    badge: 'Lossless',
    help: 'Keeps every pixel. Best for screenshots, graphics, and logo files.'
  },
  'image/jpeg': {
    label: 'JPG',
    ext: 'jpg',
    badge: 'Most compatible',
    help: 'Opens almost anywhere. Transparent areas become white.'
  }
};

export const THEME_ORDER = ['dark', 'light', 'amoled'];
export const THEME_COLORS = { dark: '#0B0B0B', light: '#D9D9D9', amoled: '#000000' };
export const TAB_ORDER = ['home', 'library', 'settings'];
export const TAB_PARENT = {
  home: 'home',
  library: 'library',
  settings: 'settings',
  tools: 'home',
  av: 'home',
  inspector: 'home',
  convert: 'home',
  presets: 'settings',
  pdf: 'home',
  utils: 'home',
  soon: 'home'
};
export const VIEW_TITLES = {
  home: 'Home',
  tools: 'Your tools',
  av: 'Audio / Video',
  library: 'Library',
  settings: 'Settings',
  presets: 'Presets',
  inspector: 'Metadata',
  convert: 'Convert image',
  pdf: 'PDF Toolkit',
  utils: 'Files & Utilities',
  soon: 'Coming soon'
};
export const VIEWS = ['home', 'tools', 'av', 'library', 'settings', 'presets', 'inspector', 'convert', 'pdf', 'utils', 'soon'];

export const MIME_LABELS = {
  'image/png': 'PNG',
  'image/jpeg': 'JPG',
  'image/webp': 'WebP',
  'image/gif': 'GIF',
  'image/bmp': 'BMP',
  'image/avif': 'AVIF'
};
export const EXT_LABELS = {
  png: 'PNG', jpg: 'JPG', jpeg: 'JPG', webp: 'WebP',
  gif: 'GIF', bmp: 'BMP', avif: 'AVIF'
};
export const SUPPORTED_MIME = new Set(Object.keys(MIME_LABELS));
export const SUPPORTED_EXT = new Set(Object.keys(EXT_LABELS));

export const DEFAULT_SETTINGS = {
  persistQueue: true,
  autoOpenQueue: true,
  saveLogs: false,
  format: 'image/webp',
  quality: 90
};

export const DEFAULT_PRESETS = [
  {
    id: 'builtin-web', name: 'Web ready', category: 'image', format: 'image/webp', quality: 80,
    summary: 'WebP · Quality 80%', icon: 'WEB', builtIn: true
  },
  {
    id: 'builtin-jpg', name: 'Share-friendly JPG', category: 'image', format: 'image/jpeg', quality: 85,
    summary: 'JPG · Quality 85%', icon: 'JPG', builtIn: true
  },
  {
    id: 'builtin-png', name: 'Lossless PNG', category: 'image', format: 'image/png', quality: null,
    summary: 'PNG · Lossless', icon: 'PNG', builtIn: true
  }
];
