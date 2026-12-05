/* Offline reading for The Heart of Creative Excellence.
   Pages: network first, so updates show at once; the saved copy is used offline.
   Styles, fonts and pictures: saved copy first, since their names change when they change. */
const VERSION = 'hce-2ba1628d28';
const PRECACHE = ["./", "corridors/", "events/", "opportunities/", "creatives/", "impact/", "partner/", "about/", "assets/css/styles.2ba1628d28.css", "assets/fonts/playfair-display-latin-wght-normal.woff2", "assets/fonts/playfair-display-latin-wght-italic.woff2", "assets/fonts/inter-latin-wght-normal.woff2", "icon-192.png", "favicon.svg", "assets/brand/heart-horizontal.svg", "assets/brand/heart-stacked-reversed.svg", "assets/brand/heart-symbol-reversed.svg"]; // the build fills in the files to save for offline use

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./')))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && /\/assets\//.test(req.url)) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
