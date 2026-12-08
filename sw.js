/* HistoLab service worker: keeps the whole app on the device so it works with no internet. */
const VERSION = '1.1.1';
const CACHE = 'histolab-' + VERSION;
const SHELL = ["./", "index.html", "styles.css", "manifest.webmanifest", "content/data.js", "content/thumbs/adipose-1.jpg", "content/thumbs/adrenal-1.jpg", "content/thumbs/artery-1.jpg", "content/thumbs/basophil-1.jpg", "content/thumbs/bladder-1.jpg", "content/thumbs/cardiac-muscle-1.jpg", "content/thumbs/cardiac-muscle-2.jpg", "content/thumbs/cns-gray-1.jpg", "content/thumbs/cochlea-1.jpg", "content/thumbs/colon-1.jpg", "content/thumbs/compact-bone-1.jpg", "content/thumbs/dense-irregular-1.jpg", "content/thumbs/dense-regular-1.jpg", "content/thumbs/drg-1.jpg", "content/thumbs/elastic-cartilage-1.jpg", "content/thumbs/eosinophil-1.jpg", "content/thumbs/fibrocartilage-1.jpg", "content/thumbs/hyaline-1.jpg", "content/thumbs/ileum-1.jpg", "content/thumbs/loose-ct-1.jpg", "content/thumbs/lung-1.jpg", "content/thumbs/lymph-node-1.jpg", "content/thumbs/lymphocyte-1.jpg", "content/thumbs/lymphocyte-2.jpg", "content/thumbs/monocyte-1.jpg", "content/thumbs/neutrophil-1.jpg", "content/thumbs/nk-stratified-squamous-1.jpg", "content/thumbs/olfactory-1.jpg", "content/thumbs/pancreas-1.jpg", "content/thumbs/parathyroid-1.jpg", "content/thumbs/peripheral-nerve-1.jpg", "content/thumbs/peripheral-nerve-2.jpg", "content/thumbs/pseudostratified-1.jpg", "content/thumbs/reticular-1.jpg", "content/thumbs/retina-1.jpg", "content/thumbs/sebaceous-1.jpg", "content/thumbs/sebaceous-2.jpg", "content/thumbs/simple-columnar-1.jpg", "content/thumbs/skeletal-muscle-1.jpg", "content/thumbs/skeletal-muscle-2.jpg", "content/thumbs/small-intestine-1.jpg", "content/thumbs/small-intestine-2.jpg", "content/thumbs/smooth-muscle-1.jpg", "content/thumbs/smooth-muscle-2.jpg", "content/thumbs/spinal-cord-1.jpg", "content/thumbs/spleen-1.jpg", "content/thumbs/thick-skin-1.jpg", "content/thumbs/thin-skin-1.jpg", "content/thumbs/thin-skin-2.jpg", "content/thumbs/thymus-1.jpg", "content/thumbs/thyroid-1.jpg", "content/thumbs/tonsil-1.jpg", "content/thumbs/trachea-1.jpg", "content/thumbs/ureter-1.jpg", "content/thumbs/vein-1.jpg", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "js/compare.js", "js/core.js", "js/home.js", "js/learn.js", "js/library.js", "js/main.js", "js/offline.js", "js/progress.js", "js/quiz.js", "js/settings.js", "js/shim.js", "js/viewer.js", "vendor/fonts/ibm-plex-sans-latin-400-normal.woff2", "vendor/fonts/ibm-plex-sans-latin-500-normal.woff2", "vendor/fonts/ibm-plex-sans-latin-600-normal.woff2", "vendor/fonts/ibm-plex-sans-latin-700-normal.woff2", "vendor/fonts/ibm-plex-serif-latin-400-italic.woff2", "vendor/fonts/ibm-plex-serif-latin-500-italic.woff2", "vendor/fonts/ibm-plex-serif-latin-500-normal.woff2", "vendor/openseadragon.min.js"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('histolab-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // Any page load opens the app shell, online or not.
    e.respondWith(caches.match('index.html', { ignoreSearch: true }).then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((hit) =>
        hit || fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; })
      )
    )
  );
});
