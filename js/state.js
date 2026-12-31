/* Shared in-memory app state. */

import { DEFAULT_SETTINGS } from './config.js';

export const state = {
  jobs: new Map(),
  order: [],
  nextId: 1,
  format: 'image/webp',
  quality: 90,
  converting: false,
  run: null,
  view: 'home',
  activeToolId: 'convert-audio',
  presetSetupSource: 'av',
  pendingPresetSetup: null,
  placeholderId: 'pdf-toolkit',
  drawerOpen: false,
  selectedJobId: null,
  searchQuery: '',
  restoring: false,
  customPresets: [],
  settings: { ...DEFAULT_SETTINGS },
  theme: 'dark',
  contextJobId: null,
  contextTrigger: null,
  contextFrame: 0,
  installPrompt: null,
  installed: false,
  db: null,
  dbAvailable: false,
  persistTimer: null,
  dynamicHolds: []
};
