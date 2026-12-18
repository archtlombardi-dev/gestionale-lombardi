/* Service worker: rende l'app utilizzabile anche senza connessione in cantiere */
const CACHE = 'cantieri-v5';
const FILE = [
  './', 'index.html', 'css/style.css?v=5', 'js/util.js?v=5', 'js/db.js?v=5', 'js/dati.js?v=5', 'js/documenti.js?v=5', 'js/sync.js?v=5', 'js/app.js?v=5', 'supabase.sql',
  'manifest.webmanifest', 'icons/logo-oriz.png', 'icons/filigrana.png', 'icons/marchio.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// rete prima (per ricevere gli aggiornamenti), cache se offline
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((r) => {
      const copia = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match(e.request, { ignoreSearch: true })))
  );
});
