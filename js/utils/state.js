/* In-memory state for the four Files & Utilities workspaces. */

export const UTILITY_TOOL_IDS = new Set(['batch-rename', 'duplicate-finder', 'checksum', 'archive']);

export const UTILITY_META = {
  'batch-rename': {
    title: 'Batch Rename',
    eyebrow: 'Files & Utilities · Free',
    lede: 'Rename many files at once with patterns, numbering, and a live preview.',
    empty: 'Add files from Batch Rename.',
    hint: 'Rename files with patterns to get started.',
    cta: 'Go to Batch Rename'
  },
  'duplicate-finder': {
    title: 'Duplicate Finder',
    eyebrow: 'Files & Utilities · Free',
    lede: 'Find identical files by size and SHA-256 hash, then clean up safely.',
    empty: 'Add a folder from Duplicate Finder.',
    hint: 'Scan a folder to find duplicate files.',
    cta: 'Go to Duplicate Finder'
  },
  'checksum': {
    title: 'Checksum (SHA-256)',
    eyebrow: 'Files & Utilities · Free',
    lede: 'Compute SHA-256 hashes locally and compare them with an expected value.',
    empty: 'Add files from Checksum (SHA-256).',
    hint: 'Compute a SHA-256 hash to get started.',
    cta: 'Go to Checksum'
  },
  'archive': {
    title: 'Archive (Zip / 7z)',
    eyebrow: 'Files & Utilities · Free',
    lede: 'Pack files into a ZIP archive or list and extract ZIP and 7z files safely.',
    empty: 'Add files from Archive (Zip / 7z).',
    hint: 'Pack or extract an archive to get started.',
    cta: 'Go to Archive'
  }
};

export const utils = {
  activeTool: 'batch-rename',
  nextId: 1,
  nextFileId: 1,
  nextOutputId: 1,
  nextHistoryId: 1,
  history: [],
  outputs: [],
  processing: false,
  rename: {
    files: [],
    last: null,
    busy: false,
    applied: [],
    query: ''
  },
  dupes: {
    files: [],
    groups: [],
    scanning: false,
    scanned: false,
    removedCount: 0,
    reclaimed: 0,
    query: ''
  },
  checksum: {
    files: [],
    results: [],
    hashing: false,
    hashedCount: 0,
    expected: '',
    query: ''
  },
  archive: {
    mode: 'pack',
    files: [],
    archive: null,
    listing: null,
    error: null,
    packing: false,
    extracting: false,
    progress: 0,
    jobLabel: '',
    keepStructure: true,
    query: '',
    result: null
  }
};
