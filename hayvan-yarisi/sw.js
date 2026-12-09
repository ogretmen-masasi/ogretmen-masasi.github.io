// Otomatik üretildi (tools/pwa_hazirla.py). Elle değiştirme.
const SURUM = 'hayvan-032c9a9240';
const DOSYALAR = ["./", "lib/addons/loaders/GLTFLoader.js", "lib/addons/utils/BufferGeometryUtils.js", "lib/addons/utils/SkeletonUtils.js", "lib/three.core.js", "lib/three.module.js", "manifest.webmanifest", "modeller/Chicken.mtl", "modeller/Chicken.obj", "modeller/Cow.mtl", "modeller/Cow.obj", "modeller/LISANS.txt", "modeller/Pig.mtl", "modeller/Pig.obj", "modeller/Rooster.mtl", "modeller/Rooster.obj", "modeller/Textures/colormap.png", "modeller/kart-oobi.glb", "modeller/kart-oodi.glb", "modeller/kart-ooli.glb", "modeller/kart-oopi.glb", "modeller/kenney-gelecek.glb", "modeller/kenney-yaris.glb", "modeller/yeni-araba.glb", "modeller/yeni-domuz.glb", "modeller/yeni-horoz.glb", "modeller/yeni-okuz.glb", "modeller/yeni-tavuk.glb", "modelyukle.js", "oyun.js", "simge-192.png", "simge-512.png", "index.html"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYALAR.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hayvan-') && k !== SURUM).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  e.respondWith(caches.open(SURUM).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
});
