// The check-in page: one day's tours, guests, tickets and messages.
const Checkin=(()=>{
let day=local(),marks,only='',show='',lastDay=0,popped='';
const open=new Set();let seen=ls.get('seen')||{};
if(+clock().slice(11,13)>=20)day=shift(day,1); // the next tour is tomorrow's

// Guest messages of the last weeks, oldest first
let im={};const inbox=()=>{if(im.v!==Store.ver)im={v:Store.ver,L:Store.list('msg').filter(x=>x.ref&&x.at>Date.now()-45*DAY).sort((a,b)=>a.at-b.at)};return im.L};
const dayOf=ref=>(Data.B[ref]||{}).day;
const isNew=m=>!Done.is(m.ref,m.at)&&m.at>(seen[m.ref]||0)&&m.at>Date.now()-3*DAY&&!((dayOf(m.ref)||'9')<local());
const waiting=ref=>inbox().some(m=>m.ref===ref&&!Done.is(ref,m.at));
const unread=()=>inbox().filter(isNew),read=ref=>{const L=inbox().filter(m=>m.ref===ref);if(L.length){seen[ref]=L[L.length-1].at;ls.set('seen',seen)}};

function save(ref,patch){popped=patch&&patch.here?ref:'';Marks.set(day,ref,patch);draw();popped=''}
function guests(){marks=Marks.of(day);const g=Data.day(day).guests.slice();for(const k in marks)if(marks[k].manual)g.push({ref:k,...marks[k].manual});
  return g.sort((a,b)=>a.time.localeCompare(b.time)||a.tour.localeCompare(b.tour)||a.name.localeCompare(b.name))}
// Ticket state per booking: '' still to give, 'given' handed over, 'own' they buy it themselves,
// 'owe:2' you buy 2 for them and they pay later, 'paid:2' they paid you back. The last two never touch your costs.
const ticket=m=>m.tix===true?'given':String(m.tix||'').split(':')[0],bought=(m,g)=>+String(m.tix).split(':')[1]||g.n;
const fare=n=>(n*TICKET).toLocaleString('en-US')+' Ft'; // exact, not rounded to thousands
const count=G=>{const c={n:0,here:0,no:0,tix:0,given:0,own:0,owe:0,msg:0};for(const g of G){const m=marks[g.ref]||{};c.n+=g.n;c.here+=m.here||0;if(m.no)c.no+=g.n;if(g.transport){if(ticket(m)==='given')c.given+=g.transport;else if(!m.no)c.tix+=g.transport}else if(ticket(m)==='owe')c.owe+=bought(m,g);else if(g.transport===0&&!m.no&&ticket(m)!=='paid')c.own+=g.n;if(waiting(g.ref))c.msg++}c.wait=Math.max(0,c.n-c.here-c.no);return c};
const nowTours=()=>{const s=new Set();for(const r in Data.B){const b=Data.B[r];if(!b.c&&b.day>=shift(day,-7)&&b.day<=shift(day,14))s.add(b.t)}return s};

let stripFor='';
function strip(){const t=local(),box=$('days'),n={},wait={},first=shift(day<shift(t,-6)||day>shift(t,24)?day:t,-6);for(const r in Data.B){const b=Data.B[r];if(!b.c){n[b.day]=(n[b.day]||0)+b.n;if(!isDone(b))wait[b.day]=1}}
  if(stripFor!==first){stripFor=first;box.replaceChildren(...Array.from({length:31},(_,i)=>{const d=shift(first,i),b=btn(()=>go(d),{});b.dataset.d=d;return b}));requestAnimationFrame(centre)}
  for(const b of box.children){const d=b.dataset.d,on=d===day;b.setAttribute('aria-pressed',on);b.classList.toggle('now',d===t);b.setAttribute('aria-label',fmt(d,{weekday:'long',day:'numeric',month:'long'})+', '+(n[d]?Object.entries(Data.tours()[d]).map(([k,v])=>k+' '+ppl(v)).join(', '):'no guests'));b.innerHTML=ring(+d.slice(8),ringParts(Data.tours()[d],d<=t&&!wait[d]))+'<span>'+(d===t?'Today':d.endsWith('-01')?fmt(d,{month:'short'}):fmt(d,{weekday:'short'}))+'</span>'}}
function centre(glide){const b=$('days'),s=b.querySelector('[aria-pressed=true]');if(s)b.scrollTo({left:s.offsetLeft-b.offsetLeft-b.clientWidth/2+s.offsetWidth/2,behavior:glide===true&&!calm.matches?'smooth':'instant'})}

function draw(){
  const f=document.activeElement;if(f&&f.classList.contains('note')&&f.dataset.d===day)return;
  const all=guests(),R=Data.day(day),wait=!all.length&&!Store.full,deps=[],t=local();
  for(const g of all){const k=g.time+'|'+g.tour,x=deps.find(y=>y.k===k);x?x.G.push(g):deps.push({k,time:g.time,t:tour(g.tour),G:[g]})}
  if(only&&!deps.some(x=>x.k===only))only='';
  strip();$('blB').hidden=!all.length;$('cT').textContent=day===t?'Today':day===shift(t,1)?'Tomorrow':fmt(day,{weekday:'long'});$('cD').textContent=fmt(day,{weekday:'short',day:'numeric',month:'long'});$('dayIn').value=day;
  // Tours of the day
  const idle=!wait?[...nowTours()].filter(n=>!deps.some(x=>x.t.short===n)):[];$('board').dataset.none=all.length?'':'1';
  $('offers').dataset.n=deps.length;$('offers').replaceChildren(...deps.map(x=>{const c=count(x.G),end=isDone({day,time:x.time}),got=x.G.reduce((s,g)=>s+(Data.B[g.ref]?net(Data.B[g.ref].price):0),0),done=c.n?Math.round(c.here/c.n*12):0,b=btn(()=>{only=only===x.k?'':x.k;draw()},{className:'offer','aria-pressed':only===x.k},
      el('span',{className:'oh'},el('b',{},x.time),el('span',{},x.t.short),end?el('span',{className:'dn'},ic('check'),'Done'):null),el('span',{className:'on'},dm(c.n),el('b',{className:'vh'},String(c.n)),el('span',{},c.n===1?'guest':'guests')),el('span',{className:'dots'},Array.from({length:12},(_,i)=>el('i',{className:i<done?'y':''}))),el('span',{className:'of'},el('span',{},c.here+' here'),el('span',{},end?'Earned '+ft(got):c.tix?many(c.tix,'ticket')+' to give':c.given?'Tickets sorted':'No tickets to give')));
      b.style.setProperty('--g',end?'#0d7a4c':x.t.deep);b.style.setProperty('--c',end?'var(--up)':x.t.color);return b}),...idle.map(n=>{const e=el('p',{className:'idle'},n+': no guests');e.style.setProperty('--c',tour(n).color);return e}));
  // Counters, which also filter the list
  const G=all.filter(g=>!only||g.time+'|'+g.tour===only),c=count(G),newOnes=unread(),mine=newOnes.filter(m=>G.some(g=>g.ref===m.ref)).length;
  const tile=(k,n,label,sub,cls)=>btn(()=>{show=show===k?'':k;draw()},{className:'tile'+(cls?' '+cls:''),'aria-pressed':show===k},el('span',{},label),dm(n),el('b',{className:'vh'},String(n)),el('small',{},sub));
  $('tiles').hidden=!all.length;$('tiles').replaceChildren(tile('',c.n,'Guests',many(G.length,'booking')),tile('wait',c.wait,'To come',c.here+' here'),tile('tix',c.tix,'Tickets',c.owe?c.owe+' unpaid':c.own?c.own+' buy own':c.given+' handed',c.owe?'due':''),tile('msg',c.msg,'Messages',mine?mine+' new':'none new',mine?'hot':''));
  // Alerts
  const A=$('alert'),K=[],box=(...k)=>K.push(el('div',{className:'c box'},...k));
  if(Store.err==='net'&&Date.now()-Store.at>3e5)box(el('p',{},'No connection right now. This is the list from '+when(Store.at)+'.'));
  if(Marks.waiting)box(el('p',{},'No connection. Your check-ins are saved here and will reach your other devices by themselves.'));
  if(R.bad.length&&Store.full)box(el('p',{},'Some booking emails couldn’t be read. Check these in GetYourGuide: '+R.bad.join(', ')));
  // New messages, newest first, one per guest
  const by=new Map();[...newOnes].reverse().forEach(m=>by.has(m.ref)||by.set(m.ref,m));
  if(by.size)K.unshift(el('section',{className:'c fresh'},el('h2',{},many(newOnes.length,'new message')),...[...by.values()].slice(0,3).map(m=>{const d=dayOf(m.ref),g=all.find(x=>x.ref===m.ref),ph=g&&digits(g);
    return el('div',{className:'fm'},btn(()=>{read(m.ref);show='';only='';open.add(m.ref);if(d&&d!==day)go(d,m.ref);else{draw();jump(m.ref)}},{className:'fb'},el('b',{},(g?g.name:m.who||'A guest')),el('span',{},(m.urgent?'Urgent, ':'')+when(m.at)+(d&&d!==day?', tour on '+fmt(d,{day:'numeric',month:'short'}):'')),el('q',{},m.text.length>160?m.text.slice(0,160)+'…':m.text)),el('div',{className:'fa'},ph?wa(ph,'Text'):null,ph?tel(ph):null,btn(()=>Done.mark([[m.ref,m.at]]),{className:'soft'},ic('check'),'Done')))})));
  // Tours that are over, but the ticket money hasn't come back yet
  const due=Marks.owed().filter(x=>{const b=Data.B[x.ref];return b&&isDone({day:x.day,time:b.time})});
  if(due.length)K.push(el('section',{className:'c owes'},el('h2',{},'Owed to you',el('b',{},fare(due.reduce((s,x)=>s+x.n,0)))),...due.map(x=>el('div',{className:'ow'},btn(()=>{show=only='';go(x.day,x.ref)},{},el('b',{},Data.B[x.ref].name||x.ref),el('span',{},many(x.n,'ticket')+', '+fare(x.n)+', '+fmt(x.day,{day:'numeric',month:'short'}))),btn(()=>{Marks.set(x.day,x.ref,{tix:'paid:'+x.n});draw()},{className:'soft','aria-label':(Data.B[x.ref].name||x.ref)+' paid'},'Paid')))));
  A.replaceChildren(...K);
  // Guests
  const pass=g=>{const m=marks[g.ref]||{};return show==='wait'?(m.here||0)<g.n&&!m.no:show==='tix'?!!g.transport||/^(owe|paid)$/.test(ticket(m)):show==='msg'?waiting(g.ref):true};
  const kids=deps.filter(x=>!only||x.k===only).map(x=>({...x,V:x.G.filter(pass)})).filter(x=>x.V.length).map(x=>{const s=el('section',{className:'dep'},el('h2',{},el('b',{},x.time),x.t.short),el('div',{className:'gs'},x.V.map(card)));s.style.setProperty('--c',x.t.color);s.style.setProperty('--g',x.t.deep);return s});
  if(!kids.length&&!wait)kids.push(el('div',{className:'c none'},el('h2',{},!all.length?'No bookings for this day':show==='wait'?'Everyone is here':show==='tix'?'No transport tickets on this tour':'No messages from these guests'),el('p',{className:'dim'},!all.length?'Last-minute bookings show up here on their own.':'')));
  if(wait)kids.push(el('div',{className:'gs sk','aria-label':'Loading your guests'},el('i'),el('i'),el('i')));
  $('list').replaceChildren(...kids);
  }
const digits=g=>(g.phone||'').replace(/[^\d+]/g,''),wa=(ph,label,cls='wa')=>el('a',{className:'bt '+cls,href:'https://wa.me/'+ph.replace(/^\+|^00/,''),target:'_blank',rel:'noopener'},ic('chat'),label),tel=ph=>el('a',{className:'bt',href:'tel:'+ph},ic('call'),'Call');
const jump=ref=>requestAnimationFrame(()=>{const e=document.getElementById('g-'+ref);if(e)e.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});
// The booking number, as GetYourGuide shows it. A tap copies it.
const refBtn=ref=>{const t=el('b',{},ref),b=btn(async()=>{try{await navigator.clipboard.writeText(ref);t.textContent='Copied'}catch{t.textContent='Couldn’t copy'}setTimeout(()=>{t.textContent=ref},1400)},{className:'rf','aria-label':'Copy booking number '+ref},el('span',{},'Booking'),t,ic('copy'));return b};
function card(g){const m=marks[g.ref]||{},a=m.here||0,ph=digits(g),isOpen=open.has(g.ref),pn=phoneOf(g.phone),msgs=inbox().filter(x=>x.ref===g.ref),last=msgs[msgs.length-1],k=ticket(m);
  const warn=[g.late?'Last-minute':'',g.moved?'Booking changed':'',m.no?'No-show':''].filter(Boolean);
  const e=el('article',{className:'c g2'+(a>=g.n?' here':'')+(m.no?' no':''),id:'g-'+g.ref},
    el('div',{className:'top'},el('div',{className:'num'+(popped===g.ref?' pop':''),'aria-hidden':'true'},a>=g.n?ic('check'):String(g.n)),el('div',{},el('h3',{},g.name),el('p',{},[pn.country?flag(pn.cc)+' '+pn.country:'',g.party,g.lang&&'speaks '+g.lang,g.manual&&'added by hand'].filter(Boolean).join(', ')),warn.length?el('p',{className:'warn'},warn.join(', ')):null,g.manual?null:refBtn(g.ref),m.note&&!isOpen?el('p',{},'Note: '+m.note):null)));
  if(last&&!isOpen&&waiting(g.ref))e.append(el('div',{className:'sy'},btn(()=>{read(g.ref);open.add(g.ref);draw()},{className:'say'+(isNew(last)?' new':'')},'“'+(last.text.length>140?last.text.slice(0,140)+'…':last.text)+'”',el('small',{},(isNew(last)?'New, ':'')+when(last.at)+(msgs.length>1?', '+(msgs.length-1)+' earlier':''))),btn(()=>Done.mark([[g.ref,last.at]]),{className:'soft','aria-label':'Done with the message from '+g.name},'Done')));
  e.append(el('div',{className:'act'},a?el('div',{className:'step'},btn(()=>save(g.ref,{here:a-1}),{'aria-label':'One fewer here'},ic('minus')),el('b',{},a+' of '+g.n),btn(()=>save(g.ref,{here:Math.min(g.n,a+1)}),{'aria-label':'One more here',disabled:a>=g.n},ic('plus'))):btn(()=>save(g.ref,{here:g.n,no:false}),{className:'go','aria-label':'Check in '+g.name},ic('check'),'Check in'),ph?tel(ph):null,ph?wa(ph,'Text'):null));
  if(g.transport)e.append(el('div',{className:'tk'+(k==='given'?' ok':'')},el('p',{},ic('bus'),k==='given'?many(g.transport,'ticket')+' handed over':'Give '+many(g.transport,'transport ticket')),btn(()=>save(g.ref,{tix:k==='given'?'':'given'}),{'aria-pressed':k==='given'},'Handed over')));
  else if(g.transport===0&&(k==='owe'||k==='paid')){const n=bought(m,g),paid=k==='paid',set=v=>save(g.ref,{tix:v});
    e.append(el('div',{className:'tk'+(paid?' ok':'')},el('p',{},ic(paid?'check':'bus'),paid?'Paid you back '+fare(n):'Owes you '+fare(n)),
      paid||g.n<2?null:el('div',{className:'step'},btn(()=>set('owe:'+(n-1)),{'aria-label':'One ticket fewer',disabled:n<=1},ic('minus')),el('b',{},many(n,'ticket')),btn(()=>set('owe:'+(n+1)),{'aria-label':'One ticket more',disabled:n>=g.n},ic('plus'))),
      paid?btn(()=>set('owe:'+n),{'aria-pressed':true},'Paid me back'):el('div',{className:'two'},btn(()=>set(''),{'aria-pressed':true},'I buy it'),btn(()=>set('paid:'+n),{'aria-pressed':false},'Paid me back'))))}
  else if(g.transport===0)e.append(el('div',{className:'tk ok'},el('p',{},ic('bus'),'No ticket booked with you'),el('div',{className:'two'},btn(()=>save(g.ref,{tix:k==='own'?'':'own'}),{'aria-pressed':k==='own'},'Manages own'),btn(()=>save(g.ref,{tix:'owe:'+g.n}),{'aria-pressed':false},'I buy it'))));
  else e.append(el('p',{className:'nt2'},ic('bus'),'Transport unknown, check GetYourGuide'));
  if(isOpen){const note=el('input',{className:'note',id:'note-'+g.ref,placeholder:'Write a note',value:m.note||'','aria-label':'Note for '+g.name});note.dataset.d=day;
    note.onchange=()=>save(g.ref,{note:note.value.trim()});note.onblur=()=>setTimeout(draw,150);note.onkeydown=k=>{if(k.key==='Enter')note.blur()};
    const D=[['Phone',pn.nice||g.phone],['Tour language',g.tourLang],['Extras',(g.extras||[]).join(', ')],['Paid',g.price!=null&&!g.manual?'€'+g.price.toFixed(2):''],['Booked on',g.at&&!g.manual?when(g.at):'']].filter(x=>x[1]);
    if(msgs.length)e.append(el('div',{className:'say'},msgs.map(m=>el('div',{},'“'+m.text+'”',el('small',{},when(m.at))))));
    e.append(el('dl',{},D.flatMap(x=>[el('dt',{},x[0]),el('dd',{},x[1])])),note,el('div',{className:'more'},g.email?el('a',{className:'bt',href:'mailto:'+g.email},'Email'):null,/^https:\/\//.test(g.link||'')?el('a',{className:'bt',href:g.link,target:'_blank',rel:'noopener'},'Open booking'):null,a?null:btn(()=>save(g.ref,{no:!m.no}),{className:'bt'},m.no?'Undo no-show':'No-show'),g.manual?btn(()=>save(g.ref,null),{className:'bt'},'Remove'):null))}
  e.append(btn(()=>{if(isOpen)open.delete(g.ref);else{open.add(g.ref);read(g.ref)}draw()},{className:'dt2','aria-expanded':isOpen},isOpen?'Less':'Details'));
  return e}
function go(d,ref){if(!/^\d{4}-\d\d-\d\d$/.test(d))return;const moved=d!==day;day=d;only=show='';open.clear();if(ref){open.add(ref);read(ref)}draw();centre(moved);if(ref)jump(ref)}
$('dayIn').onchange=()=>go($('dayIn').value);
return{draw,centre,go,read,digits,wa,
  // Who can be texted on this day: everyone except no-shows
  people(){return guests().filter(g=>!(marks[g.ref]||{}).no)},clear(){seen={};open.clear()},get day(){return day}}})();
