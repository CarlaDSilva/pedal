/* Pedal 1.11: al subir una version nueva, cambia V y se borra lo viejo solo */
const V='pedal-1.11-12187563';
const F=["./", "index.html", "mama.html", "carla.html", "mama.webmanifest", "carla.webmanifest", "icono-mama-180.png", "icono-mama-192.png", "icono-mama-512.png", "icono-carla-180.png", "icono-carla-192.png", "icono-carla-512.png"];
/* la voz va aparte: no se vuelve a descargar en cada version */
const X='pedal-ximena-1';
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('pedal-')&&x!==V&&x!==X).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
if(u.pathname.endsWith('/ximena-1.bin'))return e.respondWith(caches.open(X).then(c=>c.match(u.pathname).then(r=>r||fetch(e.request).then(n=>{if(n.status===200)e.waitUntil(c.put(u.pathname,n.clone()));return n}))));
e.respondWith(caches.open(V).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
