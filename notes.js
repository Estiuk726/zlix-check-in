// The bell: what is new on GetYourGuide, and notifications on the phone. Runs only when the server keeps the connection.
const Notes=(()=>{
  let list=[],seen=0,checked=0,on=false,sub=null,busy='',known=null;
  const COL={booking:'var(--up)',cancel:'var(--down)',change:'var(--gold)',message:'var(--blue)',care:'var(--fc)',alert:'var(--down)',review:'var(--gold)',money:'var(--up)'};
  const can='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window,apple=/iPhone|iPad|Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1,home=matchMedia('(display-mode:standalone)').matches||navigator.standalone;
  // The phone's background helper can't see localStorage, so the session key and what was already shown are left where it can
  const keep=async(k,v)=>{try{const c=await caches.open('zlix');v==null?await c.delete('/'+k):await c.put('/'+k,new Response(v))}catch{}};
  function draw(){const n=list.filter(x=>x.at>seen).length;$('bn').hidden=!n;$('bn').textContent=n>9?'9+':n;$('bell').setAttribute('aria-label','Notifications'+(n?', '+n+' new':''));if(!$('notes').open)return;
    $('ntC').textContent=checked?'Gmail checked '+when(checked):'';
    $('ntP').replaceChildren(...(on||!can&&!apple?[]:!can||apple&&!home?[el('p',{},'To get these on this device, tap Share, then Add to Home Screen. Open Zlix from there and come back here.')]:Notification.permission==='denied'?[el('p',{},'Notifications are blocked for this site. Allow them in your browser’s site settings.')]:[el('p',{},busy||'Get new bookings, cancellations and guest messages on this device, even when the site is closed.'),btn(turnOn,{className:'solid',disabled:busy==='Turning on…'},'Turn on notifications')]));
    $('ntL').replaceChildren(...(list.length?list.map(x=>el('li',{},btn(()=>open(x),{className:x.at>mark?'new':''},Object.assign(el('i'),{style:'--k:'+(COL[x.kind]||'var(--dim)')}),el('b',{},x.title),el('small',{},when(x.at)),x.body?el('p',{},x.body):null))):[el('li',{className:'no'},'Nothing yet. New bookings, cancellations, changes and guest messages will show here.')]))}
  function open(x){$('notes').close();if(x.kind==='money')return App.show('all');if(x.day){App.show('check');Checkin.go(x.day,x.ref)}else if(x.kind==='review'||x.kind==='alert')window.open('https://supplier.getyourguide.com/','_blank','noopener')}
  function take(j){list=j.notes;seen=Math.max(seen,j.seen);checked=j.checked;const ids=new Set(list.map(x=>x.id)),fresh=known&&list.some(x=>!known.has(x.id));known=ids;draw();return fresh}
  const load=(path,b)=>Source.kept?Source.ask(path,b).then(take,()=>false):Promise.resolve(false);
  let mark=0;
  function show(){mark=seen;$('notes').showModal();draw();if(list.length&&list[0].at>seen){seen=list[0].at;Source.ask('seen',{at:seen}).catch(()=>{});draw()}}
  async function turnOn(){busy='Turning on…';try{const ask=Notification.requestPermission();draw();if(await ask!=='granted'){busy='';return draw()}
      const r=await navigator.serviceWorker.ready,{key}=await Source.ask('key',{}),raw=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
      sub=await r.pushManager.getSubscription();if(sub)await sub.unsubscribe();sub=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:raw});
      await keep('session',Source.key);await keep('shown',JSON.stringify(list.map(x=>x.id)));await Source.ask('push',{endpoint:sub.endpoint});on=true;busy=''}
    catch{busy='That didn’t work. Check your signal and try again.'}draw()}
  $('bell').onclick=show;$('ntX').onclick=()=>$('notes').close();$('notes').onclick=e=>{if(e.target===$('notes'))$('notes').close()};$('ntO').onclick=()=>{$('notes').close();App.leave()};
  const at=h=>{const m=(h||'').match(/^#go=(\d{4}-\d\d-\d\d)\.(\w*)$/);if(m){App.show('check');Checkin.go(m[1],m[2]||undefined)}else if(h==='#bell'&&Source.kept)show()};
  return{
    async start(h){if(Source.inClaude)return;
      if(can){navigator.serviceWorker.addEventListener('message',e=>{if(typeof e.data==='string')at(e.data)});navigator.serviceWorker.register('sw.js').catch(()=>{})}
      if(!Source.kept)return;at(h);load('notes');if(can)try{const r=await navigator.serviceWorker.ready;sub=await r.pushManager.getSubscription();on=!!sub&&Notification.permission==='granted';if(on){await keep('session',Source.key);await Source.ask('resume',{endpoint:sub.endpoint}).then(j=>{on=j.on})}draw()}catch{}},
    // Something new came in while the page is open: update everything at once
    tick(){load('notes').then(f=>{if(f){Checkin.load(true);Data.sync()}})},check(){load('check',{})},
    off(){if(sub)sub.unsubscribe().catch(()=>{});sub=null;on=false;keep('session',null);keep('shown',null)},clear(){list=[];seen=0;known=null;on=false;draw()}}})();
