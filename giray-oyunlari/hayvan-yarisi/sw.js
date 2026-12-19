const CACHE = 'giray-oyunlari-yaris-v4';
const home = new URL('./index.html', self.location);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([
    home.href, './oyun.webmanifest', './ikon-192.png', './ikon-512.png'
  ].map(url => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('giray-oyunlari-yaris-') && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(home.href)).then(response => response ?? fetch(event.request)));
  }
});
