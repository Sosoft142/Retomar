const CACHE='entrelinhas-vida-shell-v114';
const SHELL=['./','./index.html','./retomar.css','./fonts/inter-latin.woff','./fonts/manrope-latin.woff','./fonts/space-grotesk-latin.woff','./icon.svg','./leituras.svg','./estante.svg','./concursos.svg','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./manifest.webmanifest','./src/app.js','./src/background.js','./src/paint.js','./src/paint-worker.js','./src/sync/background.js','./src/bike.js','./src/silhuetta-ui.js','./src/silhuetta/suite.js','./src/silhuetta/legacy-appearance.js','./src/silhuetta/engine.js','./src/silhuetta/metrics.js','./src/silhuetta/shell.js','./silhuetta/retomar.css','./silhuetta/layout.css','./silhuetta/waist.webp','./silhuetta/underbust.webp','./silhuetta/thigh.webp','./silhuetta/shoulders.webp','./silhuetta/neck.webp','./silhuetta/hip.webp','./silhuetta/forearm.webp','./silhuetta/calf.webp','./silhuetta/bust.webp','./silhuetta/biceps.webp','./silhuetta/arm.webp','./silhuetta/abdomen.webp','./src/bike-ui.js','./src/bike-progress.js','./bike.css','./src/swipe.js','./src/gym.js','./src/gym-data.js','./src/gym-ui.js','./src/gym-media.js','./src/retired-preferences.js','./src/workflows.js','./src/workflow-ui.js','./src/rendering.js','./src/navigation.js','./src/domain.js','./src/repository.js','./src/drag.js','./src/forms.js','./src/app-events.js','./src/planning-editors.js','./src/collections.js','./src/pwa.js','./src/planning.js','./src/planning-ui.js','./src/push.js','./src/push-ui.js','./src/push-config.js','./src/sync/appearance.js','./src/sync/personalization.js','./src/sync/companions.js','./src/sync/gym.js','./src/sync/bike-history.js','./src/sync/bike-settings.js','./src/sync/connect.js','./src/sync/merge.js','./src/sync/crypto.js','./src/sync/gist.js','./src/sync/engine.js','./src/sync/preferences.js','./src/sync/ui.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(path=>new Request(new URL(path,self.registration.scope).href,{cache:'reload'})))));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('entrelinhas-vida-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
const shellURLs=new Set(SHELL.map(path=>new URL(path,self.registration.scope).href));
// Invalidated on each release by CACHE. Only exact, bundled Silhuetta assets.
const silhuettaAssets=new Set(SHELL.filter(path=>
  path==='./src/silhuetta-ui.js'||path.startsWith('./src/silhuetta/')||
  (path.startsWith('./silhuetta/')&&path.endsWith('.css'))
).map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope)||e.request.headers.has('authorization'))return;
  const key=new URL(u);key.search='';key.hash='';const shell=shellURLs.has(key.href);
  const network=()=>fetch(e.request,shell?{cache:'no-cache'}:undefined).then(r=>{
    if(shell&&r.status>=500)return caches.open(CACHE).then(c=>c.match(key.href)).then(hit=>hit||r).catch(()=>r);
    if(shell&&r.ok&&r.type==='basic'){const clone=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(key.href,clone)).catch(()=>{}))}
    return r;
  }).catch(async()=>{
    const cache=await caches.open(CACHE);const cached=shell?await cache.match(key.href):null;if(cached)return cached;
    if(e.request.mode==='navigate'){const page=await cache.match(new URL('./index.html',self.registration.scope).href);if(page)return page}
    return Response.error();
  });
  if(silhuettaAssets.has(u.href)){
    e.respondWith(caches.open(CACHE).then(cache=>cache.match(u.href))
      .catch(()=>null).then(hit=>hit||network()));
  }else e.respondWith(network());
});


self.addEventListener('push',event=>{event.waitUntil((async()=>{
  let message;try{message=event.data?.json()}catch{return}
  if(!message||typeof message.title!=='string')return;
  const test=/^retomar-prova-(\d{13})$/.exec(message.tag);
  const testTime=test?new Date(Number(test[1])).toLocaleTimeString('pt-BR'):'';
  const sentTime=Number.isSafeInteger(message.sentAt)?new Date(message.sentAt).toLocaleTimeString('pt-BR'):'';
  await self.registration.showNotification('Retomar',{
    body:test?message.title+' · previsto '+testTime+(sentTime?' · envio '+sentTime:'')+' · recebido '+new Date().toLocaleTimeString('pt-BR'):message.title.slice(0,200),
    ...(message.silent===true ? {silent:true} : {vibrate:[200,100,200],renotify:true}),
    requireInteraction:message.sticky===true,tag:String(message.tag||'retomar').slice(0,200),
    icon:new URL('./icon-192.png',self.registration.scope).href,
    badge:new URL('./icon-192.png',self.registration.scope).href,
    data:{item:!test&&typeof message.item==='string'?message.item.slice(0,200):''}
  });
})())});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{
  const url=new URL('./',self.registration.scope);if(event.notification.data?.item)url.searchParams.set('item',event.notification.data.item);
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const existing=windows.find(client=>client.url.startsWith(self.registration.scope));
  if(existing){await existing.navigate(url.href);await existing.focus()}else await self.clients.openWindow(url.href);
})())});
