// Opens the site at once from this device, and shows notifications when it is closed. The push carries no guest details: this asks the server what is new.
const API='https://hfwpyegajbniuwraddly.supabase.co/functions/v1/zlix/notes';
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
// Files carry their version in the address, so a saved copy is always the right one. The page itself comes from the web, or from here if that takes over a second.
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET'||u.origin!==location.origin||q.cache==='no-store')return;
  if(/guide\.html$/.test(u.pathname)&&q.mode==='navigate')return; // the guides' page is never saved in place of this one
  if(q.mode==='navigate')return e.respondWith((async()=>{const c=await caches.open('files'),web=fetch(q).then(r=>{if(r.ok)c.put('page',r.clone());return r}),old=await c.match('page');if(!old)return web;return Promise.race([web.catch(()=>old),new Promise(o=>setTimeout(()=>o(old),1e3))])})());
  if(u.search.startsWith('?v=')||/\.(woff2|png)$/.test(u.pathname))e.respondWith((async()=>{const c=await caches.open('files'),hit=await c.match(q);if(hit)return hit;const r=await fetch(q);if(r.ok){if(u.search)for(const k of await c.keys())if(new URL(k.url).pathname===u.pathname)c.delete(k);c.put(q,r.clone())}return r})())});
self.addEventListener('push',e=>e.waitUntil((async()=>{
  const c=await caches.open('zlix'),read=async k=>{const r=await c.match('/'+k);return r?r.text():''},show=(t,o)=>self.registration.showNotification(t,{icon:'icon-192.png',badge:'icon-192.png',...o});
  let L=null,shown=[];try{shown=JSON.parse(await read('shown')||'[]');const r=await fetch(API,{headers:{Authorization:'Bearer '+await read('session')}});if(r.ok)L=(await r.json()).notes}catch{}
  if(!L)return show('Something new on GetYourGuide',{body:'Open Zlix to see it.',tag:'zlix',data:'#bell'});
  const N=L.filter(x=>!shown.includes(x.id)&&x.at>Date.now()-1728e5).slice(0,4).reverse();await c.put('/shown',new Response(JSON.stringify(L.map(x=>x.id))));
  if(!N.length)return show(shown.length&&(await self.registration.getNotifications()).length?'Zlix is up to date':'Notifications are on',{body:'New bookings and messages will show here.',tag:'zlix',silent:true,data:'#bell'});
  for(const x of N)await show(x.title,{body:x.body,tag:x.id,timestamp:x.at,data:x.day?'#go='+x.day+'.'+(x.ref||''):'#bell'})})()));
self.addEventListener('notificationclick',e=>{e.notification.close();const h=e.notification.data||'#bell';e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(async w=>{const p=w.find(x=>x.url.startsWith(self.registration.scope));if(p){p.postMessage(h);return p.focus()}return clients.openWindow(self.registration.scope+h)}))});
// The phone gave this site a new address: tell the server, so nothing is missed
self.addEventListener('pushsubscriptionchange',e=>e.waitUntil((async()=>{const o=e.oldSubscription,n=e.newSubscription||(o&&await self.registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:o.options.applicationServerKey}));if(!n)return;
  const r=await(await caches.open('zlix')).match('/session');if(r)await fetch(API.replace('/notes','/push'),{method:'POST',headers:{Authorization:'Bearer '+await r.text(),'Content-Type':'application/json'},body:JSON.stringify({endpoint:n.endpoint})})})()));
