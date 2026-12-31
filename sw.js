/* LocalKit service worker — caches the app shell for offline use. */

const CACHE_NAME = 'localkit-shell-v0.9.1';
const SHELL_FILES = [
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './js/av/command.js',
  './js/av/cue.js',
  './js/av/engine.js',
  './js/av/formats.js',
  './js/av/probe.js',
  './js/av/runner.js',
  './js/av/state.js',
  './js/av/thumb.js',
  './js/boot.js',
  './js/config.js',
  './js/dom.js',
  './js/features/av.js',
  './js/features/converter.js',
  './js/features/inspector.js',
  './js/features/library.js',
  './js/features/logs.js',
  './js/features/output-bundles.js',
  './js/features/pdf.js',
  './js/features/presets.js',
  './js/features/queue-context.js',
  './js/features/queue-view.js',
  './js/features/queue.js',
  './js/features/settings.js',
  './js/features/tools.js',
  './js/features/utils.js',
  './js/image/convert.js',
  './js/image/metadata.js',
  './js/image/parsers/avif.js',
  './js/image/parsers/bmp.js',
  './js/image/parsers/gif.js',
  './js/image/parsers/jpeg.js',
  './js/image/parsers/png.js',
  './js/image/parsers/webp.js',
  './js/main.js',
  './js/pdf/engine.js',
  './js/pdf/ranges.js',
  './js/pdf/state.js',
  './js/placeholders.js',
  './js/presets/model.js',
  './js/pwa.js',
  './js/state.js',
  './js/storage.js',
  './js/ui/context-menu.js',
  './js/ui/dialog.js',
  './js/ui/drawer.js',
  './js/ui/hold.js',
  './js/ui/magnetic.js',
  './js/ui/navigation.js',
  './js/ui/prepaint.js',
  './js/ui/tilt.js',
  './js/ui/theme.js',
  './js/ui/toast.js',
  './js/utils/engine.js',
  './js/utils/state.js',
  './partials/bottom-nav.html',
  './partials/components/convert-button.html',
  './partials/components/nav-items.html',
  './partials/drawer.html',
  './partials/icons.html',
  './partials/overlays.html',
  './partials/rail.html',
  './partials/topbar.html',
  './partials/views/av.html',
  './partials/views/convert.html',
  './partials/views/home.html',
  './partials/views/inspector.html',
  './partials/views/library.html',
  './partials/views/pdf.html',
  './partials/views/presets.html',
  './partials/views/settings.html',
  './partials/views/soon.html',
  './partials/views/tools.html',
  './partials/views/utils.html',
  './styles/av.css',
  './styles/base.css',
  './styles/convert.css',
  './styles/drawer.css',
  './styles/inspector.css',
  './styles/outputs.css',
  './styles/overlays.css',
  './styles/pdf.css',
  './styles/presets.css',
  './styles/responsive.css',
  './styles/shell.css',
  './styles/tokens.css',
  './styles/utils.css',
  './styles/views.css',
  './vendor/7z/7zz.es6.js',
  './vendor/7z/7zz.wasm',
  './vendor/ffmpeg/classes.js',
  './vendor/ffmpeg/const.js',
  './vendor/ffmpeg/errors.js',
  './vendor/ffmpeg/ffmpeg-core.js',
  './vendor/ffmpeg/hevc/ffmpeg-core.js',
  './vendor/ffmpeg/index.js',
  './vendor/ffmpeg/types.js',
  './vendor/ffmpeg/utils.js',
  './vendor/ffmpeg/worker.js',
  './vendor/pdf/pdf-lib.esm.min.js',
  './vendor/pdf/pdf.min.mjs',
  './vendor/pdf/pdf.worker.min.mjs'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
