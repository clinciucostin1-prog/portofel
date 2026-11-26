// Service worker: aplicația merge offline. Datele NU stau aici (stau în IndexedDB/localStorage),
// deci o actualizare a aplicației nu le atinge niciodată.
const VERSION = 'portofel-v1.0.0';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/util.js', 'js/store.js', 'js/calc.js', 'js/charts.js', 'js/ui.js', 'js/sheets.js', 'js/main.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // GitHub API etc. merg direct
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); }
    return res;
  }).catch(() => caches.match('index.html'))));
});
