/* Music Franklin Pro · Service Worker · cache versioned + offline shell */
'use strict';
const VERSION = 'mfp-pwa-v1.0.0';
const APP_CACHE = `${VERSION}-app`;
const RUNTIME_CACHE = `${VERSION}-runtime`;
const CORE = [
  './index.html', './telefono.html', './Musica_tvbox.html',
  './manifest-phone.json', './manifest-tv.json', './local-sync.js',
  './icons/icon-192.png', './icons/icon-512.png'
];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    await cache.addAll(CORE);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('mfp-pwa-') && ![APP_CACHE, RUNTIME_CACHE].includes(k)).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin === self.location.origin) {
    // HTML: network-first, cached shell as offline fallback.
    if (req.mode === 'navigate' || /\.html?$/i.test(url.pathname)) {
      event.respondWith((async () => {
        const cache = await caches.open(APP_CACHE);
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
          return fresh;
        } catch (_) {
          return (await cache.match(req)) || (await cache.match('./telefono.html')) || Response.error();
        }
      })());
      return;
    }
    // Same-origin static resources: cache-first with background refresh.
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(req);
      const network = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {}); return res; }).catch(() => null);
      return cached || await network || Response.error();
    })());
    return;
  }
  // Third-party libraries (Firebase/Tailwind/icons): network-first, retain successful responses.
  if (['www.gstatic.com','cdnjs.cloudflare.com','cdn.tailwindcss.com','fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      try {
        const res = await fetch(req);
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch (_) { return (await cache.match(req)) || Response.error(); }
    })());
  }
});
