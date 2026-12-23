
/* Increment this version when releasing changes to cached files. */
const cachePrefix='packly:'+self.registration.scope+':';
const cacheName=cachePrefix+'1.1.2';
const files=[
  './index.html','./styles.css','./core.js','./art.js','./assist.js','./scenes.js','./app.js','./app.webmanifest',
  './assets/mark.svg','./assets/icon-192.png','./assets/icon-512.png',
  './assets/DMSans_400Regular.woff2','./assets/DMSans_700Bold.woff2','./assets/Caveat_400Regular.woff2',
  './assets/japan.webp','./assets/city.webp','./assets/alpine.webp','./assets/coast.webp','./assets/case.webp'
];
const urls=new Set(files.map(file=>new URL(file,self.registration.scope).href));
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...urls].map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(cachePrefix)&&k!==cacheName).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  url.hash='';
  if(event.request.mode==='navigate')url.search='';
  if(url.href===self.registration.scope)url.pathname+='index.html';
  if(!urls.has(url.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const response=await cache.match(url.href);
    return response||fetch(event.request);
  })());
});

