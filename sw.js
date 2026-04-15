var CACHE_NAME = 'account-mgr-v1';
var ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/crypto.js',
  './js/store.js',
  './js/app.js',
  './js/views/login.js',
  './js/views/account-list.js',
  './js/views/account-detail.js',
  './js/views/account-form.js',
  './js/views/settings.js',
  './manifest.json'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(
        names.filter(function (n) { return n !== CACHE_NAME; })
             .map(function (n) { return caches.delete(n); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  e.respondWith(
    caches.match(e.request).then(function (cached) {
      return cached || fetch(e.request);
    })
  );
});
