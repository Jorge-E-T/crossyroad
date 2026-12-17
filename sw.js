// Offline support. When you upload an update, change the version below (hopper-v13 -> hopper-v14).
const CACHE = 'hopper-v13';
const CORE = ['./', './index.html', './style.css', './script.js', './config.js', './firebase-config.js', './net.js', './music-data.js', './lib/three.min.js', './lib/midiplayer.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-192.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // newest copy first (always checked with the server), saved copy when offline
  const own = req.url.startsWith(self.location.origin);
  e.respondWith(fetch(req, own ? { cache: 'no-cache' } : undefined).then(r => {
    if (r.ok && (req.url.startsWith(self.location.origin) || /fonts\.(googleapis|gstatic)\.com/.test(req.url))) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  }).catch(() => caches.match(req).then(hit => hit || caches.match('./index.html'))));
});
