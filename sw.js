const version="5d0c731ec342a23f", files=["index.html","app.js","styles.css","manifest.webmanifest","assets/art/book.webp","assets/art/hand.webp","assets/art/hero.webp","assets/art/icon.png","assets/art/logo.webp","assets/art/park.webp","assets/art/shelf.webp","assets/art/shop.webp","assets/art/stadium.webp","assets/art/trophy.webp","assets/art/vertical.webp","assets/audio/battle.mp3","assets/audio/break.mp3","assets/audio/dry.mp3","assets/audio/finish.mp3","assets/audio/good.mp3","assets/audio/grow.mp3","assets/audio/hit.mp3","assets/audio/home.mp3","assets/audio/launch.mp3","assets/audio/lose.mp3","assets/audio/mix.mp3","assets/audio/polish.mp3","assets/audio/press.mp3","assets/audio/rare.mp3","assets/audio/shape.mp3","assets/audio/start.mp3","assets/audio/tap.mp3","assets/audio/water.mp3","assets/audio/win.mp3","assets/mplus-700.woff2","assets/mplus-900.woff2","assets/NOTICE.txt"];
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
