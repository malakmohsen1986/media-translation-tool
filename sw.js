/* منظومة الترجمة الإعلامية — service worker
   الغرض: تفتح الأداة وتعمل دون اتصال. طلبات الترجمة والمراجعة الخارجية لا تُخزَّن ولا تُعترَض. */
var CACHE_PREFIX = 'mti-app';
var CACHE_VERSION = 'v2';
var CACHE = CACHE_PREFIX + '-' + CACHE_VERSION;
var CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-192-maskable.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon-180.png',
  './icons/favicon-48.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(CORE).catch(function () { /* ملف ناقص لا يمنع التثبيت */ });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        // نمسح كاشات هذا التطبيق وحدها، ولا نلمس كاش أي تطبيق آخر على نفس الدومين
        if (k !== CACHE && k.indexOf(CACHE_PREFIX + '-') === 0) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }

  // خدمات الترجمة والمراجعة الخارجية: تمرّ للشبكة كما هي، بلا تخزين.
  if (url.origin !== self.location.origin) return;

  // التنقّل: الشبكة أولًا، وعند انقطاع الإنترنت نفتح النسخة المخزّنة.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || caches.match('./');
        });
      })
    );
    return;
  }

  // بقية ملفات التطبيق: المخزّن أولًا، ثم الشبكة.
  event.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
