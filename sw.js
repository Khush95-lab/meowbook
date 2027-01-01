// Meowbook service worker. Pages come from the network first, so an update shows on the next online open.
const SHELL='meowbook-shell',IMGS='meowbook-img',FONTS='meowbook-font',PAGE=new URL('./',self.registration.scope).href;
const CORE=['./','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(SHELL).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
const page=async req=>{
  const c=await caches.open(SHELL),old=await c.match(PAGE);
  const net=fetch(PAGE,{cache:'no-cache'}).then(async r=>{if(r.ok)await c.put(PAGE,r.clone());return r});
  if(!old)return net;
  net.catch(()=>{});
  // on a very slow connection show the saved copy; the new one is ready for next time
  const r=await Promise.race([net.catch(()=>null),new Promise(k=>setTimeout(k,5000,null))]);
  return r&&r.ok?r:old};
const keep=async(name,req)=>{const c=await caches.open(name),hit=await c.match(req);if(hit)return hit;const r=await fetch(req);if(r.ok||r.type=='opaque')await c.put(req,r.clone());return r};
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET')return;
  if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))return e.respondWith(keep(FONTS,e.request));
  if(u.origin!=location.origin||!u.href.startsWith(self.registration.scope))return;
  if(e.request.mode=='navigate'&&u.href.split(/[?#]/)[0].replace(/index\.html$/,'')==PAGE)e.respondWith(page(e.request));
  else if(/\/(img|lib)\//.test(u.pathname))e.respondWith(keep(IMGS,e.request));
  else if(CORE.some(x=>x!='./'&&u.pathname.endsWith('/'+x)))e.respondWith(keep(SHELL,e.request))});
// the page sends its photo list: save new photos for offline use, drop ones no longer used
self.addEventListener('message',e=>{if(e.data?.imgs)e.waitUntil((async()=>{const c=await caches.open(IMGS),want=new Set(e.data.imgs),have=new Set((await c.keys()).map(r=>r.url));
  for(const u of have)if(!want.has(u))await c.delete(u);
  const todo=[...want].filter(u=>!have.has(u));
  await Promise.all(Array.from({length:6},async()=>{while(todo.length){const u=todo.pop();try{const r=await fetch(u);if(r.ok)await c.put(u,r)}catch{}}}))})())});
