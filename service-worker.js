const C='vf-shell-86';
const A=['./','./index.html','./config.js?v=20261215-1','./style.css?v=20261216-35','./app.js?v=20261216-38','./staff.js?v=20261215-15','./manifest.json','./brand.css?v=20261216-01','./vendorflow-logo.svg','./icon-192.png','./icon-512.png','./vendorflow-icon.svg','./assets/payment-upi-v2.svg','./assets/payment-neft.svg','./assets/payment-cheque.svg','./assets/payment-cash-v2.svg'];
const VIEWER_PATH=new URL('./viewer/',self.registration.scope).pathname;
self.addEventListener('install',event=>event.waitUntil(caches.open(C).then(cache=>cache.addAll(A)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('vf-shell-')&&key!==C).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith(VIEWER_PATH))return;
 event.respondWith(fetch(request).then(response=>{
  if(response&&response.ok){const copy=response.clone();caches.open(C).then(cache=>cache.put(request,copy));}
  return response;
 }).catch(()=>caches.match(request).then(cached=>cached||(request.mode==='navigate'?caches.match('./index.html'):undefined))));
});