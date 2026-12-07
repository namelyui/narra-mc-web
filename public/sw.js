/* Offline-capable Service Worker for NarraMC (static shell cache-first) */
const CACHE_NAME = 'narra-mc-v10b';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/style.css?v=20261207v10',
  '/manifest.json',
  '/icon.svg',
  '/config.js?v=20261207v10',
  '/world.js?v=20261207v10',
  '/mobs.js?v=20261207v10',
  '/engine.js?v=20261207v10',
  '/audio.js?v=20261207v10',
  '/storage.js?v=20261207v10',
  '/supabase-client.js?v=20261207v10',
  '/p2p.js?v=20261207v10',
  '/app.js?v=20261207v10',
  '/chunk-worker.js'
];

self.addEventListener('install', (ev) => {
  self.skipWaiting();
  ev.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws')) return;

  ev.respondWith(
    caches.match(req).then((cached) => {
      const netFetch = fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || netFetch;
    })
  );
});
