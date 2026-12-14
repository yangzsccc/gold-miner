const CACHE_NAME = 'gold-miner-classic-v4';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/styles.css',
  './src/constants.js',
  './src/levels.js',
  './src/shop.js',
  './src/storage.js',
  './src/engine.js',
  './src/audio.js',
  './src/renderer.js',
  './src/main.js',
  './assets/icon.svg',
  './assets/icon-180.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/art/couple_family.jpg',
  './assets/art/boyfriend_miner.jpg',
  './assets/art/pets_meme.jpg',
  './assets/art/puppy_card.jpg',
  './assets/art/cat_card.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Network-first for HTML/JS/CSS so pushed updates appear on the very first open,
// falling back seamlessly to precached assets when offline or in airplane mode.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  const isAssetImage =
    reqUrl.pathname.endsWith('.png') ||
    reqUrl.pathname.endsWith('.svg') ||
    reqUrl.pathname.endsWith('.jpg');

  if (isAssetImage) {
    event.respondWith(
      caches.match(event.request).then(
        (cached) =>
          cached ||
          fetch(event.request).then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return response;
          })
      )
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
