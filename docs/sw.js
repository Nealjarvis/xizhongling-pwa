/* 《隙中灵》PWA Service Worker · 1.12.31.02 */
const VERSION = '1.12.31.02';
const CACHE = 'xzl-pwa-' + VERSION;
const BASE = new URL('./', self.location.href).pathname;
const PRECACHE = [
  BASE + 'index.html',
  BASE + 'manifest.webmanifest',
  BASE + 'icons/favicon-32.png',
  BASE + 'icons/apple-touch-icon-v3.png',
  BASE + 'icons/icon-192-v3.png',
  BASE + 'icons/icon-512-v3.png',
  BASE + 'icons/icon-maskable-192-v3.png',
  BASE + 'icons/icon-maskable-512-v3.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(PRECACHE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (key) {
          return key.indexOf('xzl-pwa-') === 0 && key !== CACHE;
        }).map(function (key) { return caches.delete(key); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf(BASE) !== 0) return;
  // 在线音频不预缓存，也不拦截 Range 请求，交给浏览器按需流式加载。
  if (url.pathname.indexOf(BASE + 'audio/') === 0) return;

  if (request.mode === 'navigate') {
    // 先返回本地缓存，联网后在后台刷新缓存：弱网/断网也能立刻打开。
    const network = fetch(request)
      .then(function (response) {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(BASE + 'index.html', copy);
          });
        }
        return response;
      })
      .catch(function () { return null; });
    event.waitUntil(network);
    event.respondWith(
      caches.match(BASE + 'index.html').then(function (cached) {
        if (cached) return cached;
        return network.then(function (response) {
          return response || Response.error();
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () {
        return cached || Response.error();
      });
    })
  );
});
