const CACHE='get-up-workspace-shell-v1'
const SHELL=['/','/manifest.webmanifest','/icon.svg']
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET')return
 const url=new URL(request.url)
 if(url.origin!==self.location.origin)return
 if(url.pathname.startsWith('/src/')||url.pathname.includes('/rest/v1/')||url.pathname.includes('/auth/'))return
 event.respondWith(caches.match(request).then(cached=>{
  const network=fetch(request).then(response=>{
   if(response.ok&&(request.mode==='navigate'||url.pathname.startsWith('/assets/')||SHELL.includes(url.pathname))){
    const copy=response.clone();void caches.open(CACHE).then(cache=>cache.put(request,copy))
   }
   return response
  })
  return cached||network.catch(()=>caches.match('/'))
 }))
})
