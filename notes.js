// The bell: three sections (guest messages, bookings, GetYourGuide) and notifications on the phone.
const Notes=(()=>{
  let on=false,sub=null,tab='msg',mark={},pushing='',hint='',leaving=false;const box=$('notes');
  const TAB={message:'msg',booking:'book',cancel:'book',change:'book'},of=x=>TAB[x.kind]||'gyg';
  const LOOK={booking:['plus','var(--up)'],cancel:['x','var(--down)'],change:['edit','var(--gold)'],care:['help','var(--fc)'],alert:['help','var(--down)'],review:['star','var(--gold)'],money:['card','var(--up)']};
  const can='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window,apple=/iPhone|iPad|Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1,home=matchMedia('(display-mode:standalone)').matches||navigator.standalone;
  // The phone's background helper can't see localStorage, so the session key and what was already shown are left where it can
  const keep=async(k,v)=>{try{const c=await caches.open('zlix');v==null?await c.delete('/'+k):await c.put('/'+k,new Response(v))}catch{}};
  // One line per guest, however often they wrote
  const talks=()=>{const by={};for(const m of Store.list('msg'))if(m.at>Date.now()-30*DAY&&m.ref){const t=by[m.ref]=by[m.ref]||{ref:m.ref,at:0,n:0,all:[]};t.all.push(m);if(m.at>t.at)Object.assign(t,{at:m.at,last:m})}return Object.values(by).sort((a,b)=>b.at-a.at)};
  const key=x=>x.last?x.ref:x.id;
  const items=t=>(t==='msg'?talks():Store.notes.filter(x=>x.kind!=='plan'&&of(x)===t)).filter(x=>!Done.is(key(x),x.at));
  const tick=x=>btn(()=>Done.mark([[key(x),x.at]]),{className:'dk','aria-label':'Done'},ic('check'));
  const fresh=t=>items(t).filter(x=>x.at>Store.seen(t));
  // Open on what matters most: a guest waiting, then a problem to answer, then bookings, then the rest
  const first=()=>fresh('msg').length?'msg':fresh('gyg').some(x=>x.kind==='care'||x.kind==='alert')?'gyg':fresh('book').length?'book':fresh('gyg').length?'gyg':'msg';
  const dayName=t=>{const d=local(t),n=local();return d===n?'Today':d===shift(n,-1)?'Yesterday':fmt(d,{weekday:'short',day:'numeric',month:'long'})};
  const soon=d=>{const n=local();return d===n?'today':d===shift(n,1)?'tomorrow':d===shift(n,-1)?'yesterday':fmt(d,{day:'numeric',month:'short'})};
  const row=(x,icon,color,name,side,line,text)=>{const b=btn(()=>go(x),{className:'nr'+(x.at>mark[tab]?' new':'')},el('i',{},typeof icon==='string'&&ICON[icon]?ic(icon):icon),el('b',{},name),side,line?el('span',{},line):null,text?el('p',{},text):null);b.style.setProperty('--k',color);return b};
  const time=x=>el('small',{},hm(x.at));
  const draws={
    msg(t){const b=Data.B[t.ref],who=(b&&b.name)||t.last.who||'A guest',ph=b&&Checkin.digits(b),r=row(t,who.trim()[0].toUpperCase(),b?tour(b.t).deep:'#33383f',who,time(t),(t.last.urgent?'Urgent. ':'')+(b?b.t+', '+soon(b.day)+(b.day===local()?' at '+b.time:''):''),t.last.text);if(t.last.urgent)r.classList.add('hot');
      return el('li',{className:'mt'},r,el('div',{className:'ma'},ph&&(b.day>=local())?Checkin.wa(ph,'Text'):null,btn(()=>Done.mark([[t.ref,t.at]]),{className:'soft','aria-label':'Done with the message from '+who},ic('check'),'Done')))},
    book(x){const b=Data.B[x.ref],[i,c]=LOOK[x.kind];const v=b?net(b.price):0;
      const w=x.kind==='cancel'?'Cancelled. ':x.kind==='change'?'Changed. ':'';
      return el('li',{className:'dr'},row(x,i,c,b&&b.name||(w?w.slice(0,-2):'New booking'),v&&x.kind!=='change'?el('em',{className:x.kind==='cancel'?'down':'up'},(x.kind==='cancel'?'−':'+')+ft(v)):time(x),b?w+ppl(b.n)+', '+soon(b.day)+' at '+b.time:x.body,b?b.t:''),tick(x))},
    gyg(x){const[i,c]=LOOK[x.kind]||['help','var(--dim)'];return el('li',{className:'dr'},row(x,i,c,x.title,time(x),'',x.body),tick(x))}};
  const EMPTY={msg:['Nothing to answer','When a guest writes to you on GetYourGuide, it shows here.'],book:['No new booking news','New, changed and cancelled bookings show here.'],gyg:['Nothing new from GetYourGuide','Support, reviews, invoices and payments show here.']};
  function badge(){const n={};let sum=0;for(const t of['msg','book','gyg']){sum+=n[t]=fresh(t).length;const e=box.querySelector('[data-nt='+t+'] em');e.hidden=!n[t];e.textContent=n[t]}
    $('bn').hidden=!sum;$('bn').textContent=sum>99?'99+':sum;$('bell').setAttribute('aria-label','Notifications'+(sum?', '+sum+' new':''));document.title=(sum?'('+sum+') ':'')+'Zlix Tours'}
  function draw(){badge();if(!box.open)return;
    box.querySelectorAll('[data-nt]').forEach(b=>b.setAttribute('aria-selected',b.dataset.nt===tab));box.dataset.tab=tab;
    const L=items(tab),out=[];let d='';if(L.length>1)out.push(el('li',{className:'da'},btn(()=>Done.mark(L.map(x=>[key(x),x.at])),{},'Mark all done')));for(const x of L.slice(0,50)){const n=dayName(x.at);if(n!==d)out.push(el('li',{className:'nd'},d=n));out.push(draws[tab](x))}
    $('ntL').replaceChildren(...(out.length?out:[el('li',{className:'ne'},el('b',{},EMPTY[tab][0]),el('p',{},EMPTY[tab][1]))]));
    $('ntS').setAttribute('aria-checked',on);$('ntS').disabled=!!pushing;$('ntE').hidden=!on;$('ntH').textContent=hint;$('ntH').hidden=!hint;$('ntM').hidden=leaving;$('ntQ').hidden=!leaving;$('ntO').textContent=leaving?'Cancel':'Sign out'}
  function pick(t){tab=t;if(mark[t]==null)mark[t]=Store.seen(t);const L=items(t);if(L.length&&L[0].at>Store.seen(t))Store.see(t,L[0].at);draw();$('ntL').scrollTop=0}
  function go(x){box.close();if(x.kind==='money')return App.show('all');if(x.kind==='review')return App.show('rev');const d=x.day||(Data.B[x.ref]||{}).day;if(d){if(App.view!=='check')App.show('check');Checkin.go(d,x.ref)}else window.open('https://supplier.getyourguide.com/','_blank','noopener')}
  function show(t){mark={};hint='';leaving=false;if(!box.open)box.showModal();pick(t||first())}
  const FAIL={0:'No answer from the notification service. Check your signal and try again.'},why=j=>FAIL[j.status]||'Your phone’s notification service refused it (code '+j.status+'). Switch this off and on again.';
  // Sign this device up. Runs when you switch it on, and again by itself if the address stopped working.
  async function join(){const r=await navigator.serviceWorker.ready,{key}=await Store.ask('key',{}),raw=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    sub=await r.pushManager.getSubscription();if(sub)await sub.unsubscribe();sub=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:raw});
    await keep('session',Store.key);await keep('shown',JSON.stringify(Store.notes.map(x=>x.id)));const j=await Store.ask('push',{endpoint:sub.endpoint});on=j.ok;if(!on)hint=why(j);return on}
  async function toggle(){hint='';
    if(on){pushing='1';draw();ls.set('notify',0);try{if(sub){await Store.ask('quiet',{endpoint:sub.endpoint}).catch(()=>{});await sub.unsubscribe()}}catch{}sub=null;on=false;pushing='';return draw()}
    if(!can||apple&&!home){hint='First add this site to your Home Screen: tap Share, then Add to Home Screen. Open Zlix from there and switch this on.';return draw()}
    if(Notification.permission==='denied'){hint='Notifications are blocked for this site. Allow them in your device’s settings first.';return draw()}
    pushing='1';draw();
    try{if(await Notification.requestPermission()==='granted'){ls.set('notify',1);await join()}else hint='Notifications weren’t allowed. Tap the switch again and choose Allow.'}
    catch{hint='That didn’t work. Check your signal and try again.'}pushing='';draw()}
  async function test(){hint='Sending a test…';draw();try{const j=await Store.ask('test',{endpoint:sub?sub.endpoint:''});if(j.ok)hint='Sent. If nothing shows up in a few seconds, allow notifications for your browser in the phone’s settings.';else hint=await join()?'It had stopped working, so I connected it again and sent a new one.':hint}catch{hint='That didn’t work. Check your signal and try again.'}draw()}
  $('bell').onclick=()=>show();$('ntX').onclick=()=>box.close();box.onclick=e=>{if(e.target===box)box.close()};$('ntS').onclick=toggle;$('ntE').onclick=test;$('ntO').onclick=()=>{leaving=!leaving;hint=leaving?'Which device should sign out?':'';draw()};
  $('ntD').onclick=async()=>{hint='Signing out…';draw();try{await App.leave();leaving=false;box.close()}catch{hint='No connection. Try again when you are online, so nothing is lost.'}draw()};
  $('ntA').onclick=async()=>{hint='Signing out your other devices…';draw();try{const{out}=await Store.ask('others',{});leaving=false;hint=out?many(out,'other device')+' signed out.':'No other device is signed in.'}catch{hint='That didn’t work. Check your signal and try again.'}draw()};
  box.querySelectorAll('[data-nt]').forEach(b=>b.onclick=()=>pick(b.dataset.nt));
  const at=h=>{const m=(h||'').match(/^#go=(\d{4}-\d\d-\d\d)\.(\w*)$/);if(m){if(App.view!=='check')App.show('check');Checkin.go(m[1],m[2]||undefined)}else if(h==='#bell')show()};
  return{draw,at,
    async start(){if(!can)return;navigator.serviceWorker.addEventListener('message',e=>{if(typeof e.data==='string')at(e.data)});
      if(Store.signedIn)try{const r=await navigator.serviceWorker.ready;sub=await r.pushManager.getSubscription();const ok=Notification.permission==='granted'&&(!!sub||ls.get('notify')===1);if(ok){await keep('session',Store.key);on=!!sub&&(await Store.ask('resume',{endpoint:sub.endpoint})).on;if(!on)await join()}draw()}catch{}},
    off(){ls.set('notify',0);if(sub)sub.unsubscribe().catch(()=>{});sub=null;on=false;keep('session',null);keep('shown',null)}}})();
