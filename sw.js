/* LocalKit service worker — caches the app shell for offline use. */

const CACHE_NAME = 'localkit-shell-v0.3.0';
const SHELL_FILES = [
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './js/boot.js',
  './js/config.js',
  './js/dom.js',
  './js/features/converter.js',
  './js/features/inspector.js',
  './js/features/presets.js',
  './js/features/queue-view.js',
  './js/features/queue.js',
  './js/features/settings.js',
  './js/image/convert.js',
  './js/image/metadata.js',
  './js/image/parsers/avif.js',
  './js/image/parsers/bmp.js',
  './js/image/parsers/gif.js',
  './js/image/parsers/jpeg.js',
  './js/image/parsers/png.js',
  './js/image/parsers/webp.js',
  './js/main.js',
  './js/pwa.js',
  './js/state.js',
  './js/storage.js',
  './js/ui/context-menu.js',
  './js/ui/drawer.js',
  './js/ui/hold.js',
  './js/ui/navigation.js',
  './js/ui/theme.js',
  './js/ui/toast.js',
  './partials/bottom-nav.html',
  './partials/components/convert-button.html',
  './partials/components/nav-items.html',
  './partials/drawer.html',
  './partials/icons.html',
  './partials/overlays.html',
  './partials/rail.html',
  './partials/settings.html',
  './partials/topbar.html',
  './partials/views/convert.html',
  './partials/views/inspector.html',
  './partials/views/presets.html',
  './styles/base.css',
  './styles/convert.css',
  './styles/drawer.css',
  './styles/index.css',
  './styles/inspector.css',
  './styles/overlays.css',
  './styles/presets.css',
  './styles/responsive.css',
  './styles/shell.css',
  './styles/tokens.css'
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
