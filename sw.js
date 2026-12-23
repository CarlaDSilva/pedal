/* Pedal 1.0: al subir una version nueva, cambia V y se borra lo viejo solo */
const V='pedal-1.0-61074808';
const F=["./", "index.html", "mama.webmanifest", "carla.webmanifest", "icono-mama-180.png", "icono-mama-192.png", "icono-mama-512.png", "icono-carla-180.png", "icono-carla-192.png", "icono-carla-512.png"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('pedal-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
e.respondWith(caches.open(V).then(c=>c.match(e.request.mode==='navigate'?'index.html':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
