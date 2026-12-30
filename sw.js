'use strict';

var CACHE_NAME = 'air2-revival-shell-v1.1';
var CACHE_PREFIX = 'air2-revival-shell-';
var APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './assets/icon.svg',
  './assets/icon.png',
  './assets/apple-touch-icon.png'
];

function shellUrls() {
  return APP_SHELL.map(function (path) {
    return new URL(path, self.registration.scope).href;
  });
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(shellUrls());
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME;
      }).map(function (key) {
        return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  var knownUrls = shellUrls();

  if (request.mode === 'navigate') {
    var root = new URL('./', self.registration.scope);
    if (url.pathname === root.pathname) {
      event.respondWith(
        caches.match(new URL('./index.html', self.registration.scope).href).then(function (cached) {
          return cached || fetch(request);
        })
      );
    }
    return;
  }

  if (knownUrls.indexOf(url.href) !== -1) {
    event.respondWith(caches.match(url.href).then(function (cached) {
      return cached || fetch(request);
    }));
  }
});
