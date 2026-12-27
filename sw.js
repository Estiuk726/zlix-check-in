// Shows notifications when the site is closed. The push carries no guest details: this asks the server what is new.
const API='https://hfwpyegajbniuwraddly.supabase.co/functions/v1/zlix/notes';
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('push',e=>e.waitUntil((async()=>{
  const c=await caches.open('zlix'),read=async k=>{const r=await c.match('/'+k);return r?r.text():''},show=(t,o)=>self.registration.showNotification(t,{icon:'icon-192.png',badge:'icon-192.png',...o});
  let L=null,shown=[];try{shown=JSON.parse(await read('shown')||'[]');const r=await fetch(API,{headers:{Authorization:'Bearer '+await read('session')}});if(r.ok)L=(await r.json()).notes}catch{}
  if(!L)return show('Something new on GetYourGuide',{body:'Open Zlix to see it.',tag:'zlix',data:'#bell'});
  const N=L.filter(x=>!shown.includes(x.id)&&x.at>Date.now()-1728e5).slice(0,4).reverse();await c.put('/shown',new Response(JSON.stringify(L.map(x=>x.id))));
  if(!N.length)return show(shown.length&&(await self.registration.getNotifications()).length?'Zlix is up to date':'Notifications are on',{body:'New bookings and messages will show here.',tag:'zlix',silent:true,data:'#bell'});
  for(const x of N)await show(x.title,{body:x.body,tag:x.id,timestamp:x.at,data:x.day?'#go='+x.day+'.'+(x.ref||''):'#bell'})})()));
self.addEventListener('notificationclick',e=>{e.notification.close();const h=e.notification.data||'#bell';e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(async w=>{const p=w.find(x=>x.url.startsWith(self.registration.scope));if(p){p.postMessage(h);return p.focus()}return clients.openWindow(self.registration.scope+h)}))});
