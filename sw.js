/* Pedal 1.23: al subir una version nueva, cambia V y se borra lo viejo solo */
const V='pedal-1.23-f6b2ff66';
const F=["./", "index.html", "mama.html", "carla.html", "mama.webmanifest", "carla.webmanifest", "icono-mama-180.png", "icono-mama-192.png", "icono-mama-512.png", "icono-carla-180.png", "icono-carla-192.png", "icono-carla-512.png"];
/* la voz va aparte: no se vuelve a descargar en cada version */
const X='pedal-ximena-5';
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('pedal-')&&x!==V&&x!==X).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
if(u.pathname.endsWith('/ximena-5.bin'))return e.respondWith(caches.open(X).then(c=>c.match(u.pathname).then(r=>r||fetch(e.request).then(n=>{if(n.status===200)e.waitUntil(c.put(u.pathname,n.clone()));return n}))));
e.respondWith(caches.open(V).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
/* avisos: el push llega vacio; el texto esta guardado en el movil. Siempre hay que enseñar algo o el movil quita el permiso */
self.addEventListener('push',e=>e.waitUntil((async()=>{let a='Pedal',b='Tu entreno sigue en marcha.',u='mama.html',i='mama';
try{const j=await(await(await caches.open('avisos-pedal')).match('plan-avisos')).json(),n=Date.now()+5000,x=j.l.filter(y=>y.t<=n).pop();u=j.u;i=j.i;if(x){a=x.a;b=x.b}}catch(z){}
await self.registration.showNotification(a,{body:b,lang:'es',icon:'icono-'+i+'-192.png',tag:'pedal',renotify:true,data:u})})()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>l.length?l[0].focus():clients.openWindow(e.notification.data||'./')))});
