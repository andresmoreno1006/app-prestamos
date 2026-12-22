// Abre la app al instante desde la copia guardada y la actualiza en segundo plano.
// La página revisa version.json y, si hay versión nueva, descarga los archivos y se recarga una vez.
const CACHE='prestamos-app'; // v18
const FILES=['./','index.html','config.js','supabase.js','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url);
 if(url.origin!==location.origin||url.pathname.endsWith('/version.json'))return;
 const red=fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r});
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(hit=>{
  if(hit){e.waitUntil(red.catch(()=>{}));return hit}
  return red.catch(()=>caches.match('index.html'));
 }));
});

// Notificaciones de cobros (enviadas por la tarea diaria de GitHub)
self.addEventListener('push',e=>{
 let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data&&e.data.text()}}
 e.waitUntil(self.registration.showNotification(d.title||'Mis préstamos',{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:d.tag||'cobros',data:{url:d.url||'./'}}));
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{for(const w of ws)if('focus' in w)return w.focus();return self.clients.openWindow(e.notification.data?.url||'./')}));
});
