const CACHE='get-up-workspace-shell-v2'
const SHELL=['/','/manifest.webmanifest','/icon.svg']
const ASSET=/\.(?:js|css|woff2?|ttf|svg|png|webp|jpg|jpeg|ico)$/
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(async cache=>{
 await Promise.all(SHELL.map(async path=>{try{await cache.add(path)}catch{/* The app can still install when a network resource is temporarily unavailable. */}}))
}).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('get-up-workspace-shell-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET')return
 const url=new URL(request.url)
 if(url.origin!==self.location.origin)return
 if(url.pathname.startsWith('/src/')||url.pathname.includes('/rest/v1/')||url.pathname.includes('/auth/'))return
 if(request.mode==='navigate'){
  event.respondWith(fetch(request).then(response=>{
   if(response.ok){const copy=response.clone();void caches.open(CACHE).then(cache=>cache.put('/',copy))}
   return response
  }).catch(async()=>{
   const cached=await caches.match('/')
   return cached||new Response('Get-Up Workspace est hors ligne. Ouvre une première fois l’application avec une connexion pour préparer son utilisation hors ligne.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}})
  }))
  return
 }
 if(ASSET.test(url.pathname)||SHELL.includes(url.pathname)){
  event.respondWith(caches.open(CACHE).then(async cache=>{
   const cached=await cache.match(request)
   const network=fetch(request).then(response=>{
    if(response.ok)void cache.put(request,response.clone())
    return response
   })
   if(cached){event.waitUntil(network.catch(()=>undefined));return cached}
   return network.catch(()=>caches.match('/'))
  }))
 }
})
