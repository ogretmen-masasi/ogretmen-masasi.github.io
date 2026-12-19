const version = 'giray-menu-v1';
const files = ['./','./manifest.webmanifest','./simge-192.png','./simge-512.png','./yaris-kapak.png','./harf-ormani/img/sahne/koru.webp','./dinozor-parki/resim/macera.webp'];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!files.some(p=>new URL(p,self.registration.scope).href===e.request.url)) return;
  e.respondWith(fetch(e.request).catch(()=>caches.open(version).then(c=>c.match(e.request))));
});
