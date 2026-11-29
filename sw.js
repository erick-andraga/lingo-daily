// Service worker: keeps a copy of the app so it opens offline.
// Pages and scripts are fetched fresh when online (so edits show up right away)
// and fall back to the saved copy when offline.
const CACHE = 'lingo-daily-v5';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './words.js',
  './phrases.js',
  './crossword.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
];

self.addEventListener('install', event => {
  // cache: 'reload' skips the browser's HTTP cache so we store the newest files.
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // 'no-cache' asks the server whether the file changed (GitHub Pages otherwise
  // lets browsers reuse files for 10 minutes), so updates show up right away.
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html')))
  );
});
