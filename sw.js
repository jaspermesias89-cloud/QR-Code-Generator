// Offline cache for the check-in scanner (active only when served over HTTP/HTTPS).
const CACHE = 'checkin-scanner-v1';
const ASSETS = [
  './scanner.html',
  'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = e.request.url;
  // Never cache the Apps Script calls — scans must always hit the network.
  if (url.indexOf('script.google.com') !== -1) return;
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).then(resp => {
      // Runtime-cache same-origin GETs and the jsQR CDN file.
      if (e.request.method === 'GET' && (url.startsWith(self.location.origin) || url.indexOf('jsqr') !== -1)) {
        const copy = resp.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return resp;
    }).catch(() => caches.match('./scanner.html')))
  );
});
