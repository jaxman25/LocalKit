/* In-memory PDF workspace state. */

export const pdf = {
  jobs: [],
  nextId: 1,
  processing: false,
  run: null,
  history: [],
  activeTab: 'pages',
  docs: [],
  nextDocId: 1,
  activeDocId: null,
  images: [],
  nextImageId: 1,
  docMenu: null,
  settings: {
    pages: { rotateStep: 90 },
    merge: {},
    split: { mode: 'ranges', ranges: '' },
    security: {
      action: 'encrypt',
      password: '',
      currentPassword: '',
      watermarkText: 'Confidential',
      opacity: 18,
      position: 'center',
      compressLevel: 'medium'
    },
    extras: {
      action: 'photos',
      pageSize: 'a4',
      maxMb: 10,
      exportFormat: 'png',
      exportPages: ''
    }
  }
};
