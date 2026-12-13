const prefix = 'dorodango-' + self.registration.scope + '-'
const cacheName = prefix + version
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting()))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(event.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return
  const path = url.pathname.endsWith('/') ? 'index.html' : event.request
  event.respondWith(caches.open(cacheName).then(cache=>cache.match(path,{ignoreSearch:true})).then(hit=>hit||fetch(event.request)))
})
