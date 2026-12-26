// The check-in page: one day's tours, guests, tickets and messages.
const Checkin=(()=>{
let day=local(),roster=null,marks={},db=null,dbOff=false,unsub=null,run=0,busy=false,err=null,at=0,only='',show='',msgErr=false,lastDay=0;
const open=new Set(),wq={};let inbox=ls.get('inbox')||[],seen=ls.get('seen')||{};
if(+clock().slice(11,13)>=20)day=shift(day,1); // the next tour is tomorrow's

async function load(quiet){if(busy===day)return;const me=++run,d=day;busy=d;if(!quiet)err=null;if(!roster){const s=ls.get('roster');if(s&&s.day===d){roster=s;at=s.at}}draw();
  try{const r=await Source.day(d);if(me!==run)return;roster={day:d,...r};at=Date.now();err=null;ls.set('roster',{...roster,at});poll(r.guests.map(g=>g.ref))}
  catch(e){if(me!==run)return;err=(e&&e.code)||'net';const s=ls.get('roster');if(!roster&&s&&s.day===d){roster=s;at=s.at}}
  busy=false;draw()}
// Guest messages: everything from the last days, plus older ones for this day's guests
let polling=false;
async function poll(refs){if(polling&&!refs)return;polling=true;try{const old=new Set(inbox.map(x=>x.id)),m=[...(await Source.inbox(old)),...(refs&&refs.length?await Source.messages(refs,old):[])],had=inbox.length;
    const all=new Map(inbox.map(x=>[x.id,x]));m.forEach(x=>all.set(x.id,x));inbox=[...all.values()].filter(x=>x.at>Date.now()-45*DAY).sort((a,b)=>a.at-b.at);ls.set('inbox',inbox);msgErr=false;
    if(had&&m.some(x=>!old.has(x.id)&&isNew(x))&&navigator.vibrate)try{navigator.vibrate([120,60,120])}catch{}
  }catch{msgErr=true}polling=false;draw()}
const dayOf=ref=>{const g=roster&&roster.guests.find(x=>x.ref===ref);return g?roster.day:(Data.B[ref]||{}).day};
const isNew=m=>m.at>(seen[m.ref]||0)&&m.at>Date.now()-3*DAY&&!((dayOf(m.ref)||'9')<local());
const unread=()=>inbox.filter(isNew),read=ref=>{const L=inbox.filter(m=>m.ref===ref);if(L.length){seen[ref]=L[L.length-1].at;ls.set('seen',seen)}};

function watch(){if(unsub)unsub();unsub=null;marks=ls.get('marks-'+day)||{};if(!db)return;const d=day;
  unsub=db.collection('days/'+d+'/guests').onSnapshot(s=>{if(d!==day)return;if(s.metadata&&s.metadata.fromCache&&!s.docs.length)return;
    const m={};s.docs.forEach(x=>m[x.id]=x.data());for(const k in wq)if(wq[k].day===d){if(marks[k])m[k]=marks[k];else delete m[k]}
    marks=m;ls.set('marks-'+d,marks);draw()},()=>{dbOff=true;draw()})}
function save(ref,patch){const d=day;if(patch===null)delete marks[ref];else marks[ref]={...(marks[ref]||{}),...patch,at:Date.now()};ls.set('marks-'+d,marks);draw();
  if(!db)return;const v=patch===null?null:{...marks[ref]},q=wq[ref]||(wq[ref]={p:Promise.resolve(),n:0,day:d});q.n++;
  q.p=q.p.then(()=>{const r=db.doc('days/'+d+'/guests/'+ref);return v?r.set(v):r.delete()}).then(()=>{dbOff=false},()=>{dbOff=true}).then(()=>{if(!--q.n)delete wq[ref];draw()})}
function guests(){const g=roster&&roster.day===day?roster.guests.slice():[];for(const k in marks)if(marks[k].manual)g.push({ref:k,...marks[k].manual});
  return g.sort((a,b)=>a.time.localeCompare(b.time)||a.tour.localeCompare(b.tour)||a.name.localeCompare(b.name))}
// Ticket state per booking: '' still to give, 'given' handed over, 'own' they buy it themselves
const ticket=m=>m.tix===true?'given':m.tix||'';
const count=G=>{const c={n:0,here:0,no:0,tix:0,given:0,own:0,msg:0};for(const g of G){const m=marks[g.ref]||{};c.n+=g.n;c.here+=m.here||0;if(m.no)c.no+=g.n;if(g.transport){if(ticket(m)==='given')c.given+=g.transport;else if(!m.no)c.tix+=g.transport}else if(g.transport===0&&!m.no)c.own+=g.n;if(inbox.some(x=>x.ref===g.ref))c.msg++}c.wait=Math.max(0,c.n-c.here-c.no);return c};
const nowTours=()=>{const s=new Set();for(const r in Data.B){const b=Data.B[r];if(!b.c&&b.day>=shift(day,-7)&&b.day<=shift(day,14))s.add(b.t)}return s};

let stripFor='';
function strip(){const t=local(),box=$('days'),n={},first=shift(day<shift(t,-6)||day>shift(t,24)?day:t,-6);for(const r in Data.B){const b=Data.B[r];if(!b.c)n[b.day]=(n[b.day]||0)+b.n}
  if(roster&&roster.day===day)n[day]=count(guests()).n;
  if(stripFor!==first){stripFor=first;box.replaceChildren(...Array.from({length:31},(_,i)=>{const d=shift(first,i),b=btn(()=>go(d),{});b.dataset.d=d;return b}));requestAnimationFrame(centre)}
  for(const b of box.children){const d=b.dataset.d,on=d===day;b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',fmt(d,{weekday:'long',day:'numeric',month:'long'})+', '+(n[d]?ppl(n[d]):'no guests'));b.innerHTML=ring(+d.slice(8),n[d]||0,d<t?'var(--up)':'var(--book)',on)+'<span>'+(d===t?'Today':d.endsWith('-01')?fmt(d,{month:'short'}):fmt(d,{weekday:'short'}))+'</span>'}}
function centre(){const s=$('days').querySelector('[aria-pressed=true]');if(s)$('days').scrollLeft=s.offsetLeft-$('days').offsetLeft-$('days').clientWidth/2+23}

function draw(){
  const f=document.activeElement;if(f&&f.classList.contains('note')&&f.dataset.d===day)return;
  const all=guests(),ready=roster&&roster.day===day,web=!Source.inClaude,deps=[],t=local();
  for(const g of all){const k=g.time+'|'+g.tour,x=deps.find(y=>y.k===k);x?x.G.push(g):deps.push({k,time:g.time,t:tour(g.tour),G:[g]})}
  if(only&&!deps.some(x=>x.k===only))only='';
  strip();$('cT').textContent=day===t?'Today':day===shift(t,1)?'Tomorrow':fmt(day,{weekday:'long'});$('cD').textContent=fmt(day,{weekday:'short',day:'numeric',month:'long'});$('dayIn').value=day;
  // Tours of the day
  const idle=ready?[...nowTours()].filter(n=>!deps.some(x=>x.t.short===n)):[];
  $('offers').dataset.n=deps.length;$('offers').replaceChildren(...deps.map(x=>{const c=count(x.G),done=c.n?Math.round(c.here/c.n*12):0,b=btn(()=>{only=only===x.k?'':x.k;draw()},{className:'offer','aria-pressed':only===x.k},
      el('span',{className:'oh'},el('b',{},x.time),el('span',{},x.t.short)),el('span',{className:'on'},dm(c.n),el('b',{className:'vh'},String(c.n)),el('span',{},c.n===1?'guest':'guests')),el('span',{className:'dots'},Array.from({length:12},(_,i)=>el('i',{className:i<done?'y':''}))),el('span',{className:'of'},el('span',{},c.here+' here'),el('span',{},c.tix?many(c.tix,'ticket')+' to give':c.given?'Tickets sorted':'No tickets to give')));
      b.style.setProperty('--g',x.t.deep);b.style.setProperty('--c',x.t.color);return b}),...idle.map(n=>{const e=el('p',{className:'idle'},n+': no guests');e.style.setProperty('--c',tour(n).color);return e}));
  // Counters, which also filter the list
  const G=all.filter(g=>!only||g.time+'|'+g.tour===only),c=count(G),newOnes=unread(),mine=newOnes.filter(m=>G.some(g=>g.ref===m.ref)).length;
  const tile=(k,n,label,sub,cls)=>btn(()=>{show=show===k?'':k;draw()},{className:'tile'+(cls?' '+cls:''),'aria-pressed':show===k},el('span',{},label),dm(n),el('b',{className:'vh'},String(n)),el('small',{},sub));
  $('tiles').hidden=!all.length;$('tiles').replaceChildren(tile('',c.n,'Guests',many(G.length,'booking')),tile('wait',c.wait,'To come',c.here+' here'),tile('tix',c.tix,'Tickets',c.own?c.own+' buy own':c.given+' handed'),tile('msg',c.msg,'Messages',mine?mine+' new':'none new',mine?'hot':''));
  // Alerts
  const A=$('alert'),needId=web&&!Source.clientId(),needIn=web&&!needId&&!Source.signedIn(),K=[],box=(...k)=>K.push(el('div',{className:'c box'},...k));
  if(needId)K.push(setup());else if(needIn)box(el('h2',{},'Sign in to see your guests'),el('p',{},(err&&ERR[err]?ERR[err]+' ':'')+'Use the Google account that gets your GetYourGuide emails. This site can only read mail, and the guest list stays on this device.'),btn(App.enter,{className:'solid'},'Continue with Google'));
  else if(err)box(el('p',{},ERR[err]||'Your bookings didn’t load. Check your signal and try again.'),btn(()=>err==='denied'&&web?App.enter():load(),{className:'soft'},'Try again'));
  if(ready&&roster.bad.length)box(el('p',{},'Some booking emails couldn’t be read. Check these in GetYourGuide: '+roster.bad.join(', ')));
  if(msgErr&&!err&&!needIn&&!needId)box(el('p',{},'Guest messages didn’t load just now. Check your GetYourGuide inbox too.'));
  if(dbOff&&!web)box(el('p',{},'Check-ins are saved on this device only right now.'));
  // New messages, newest first, one per guest
  const by=new Map();[...newOnes].reverse().forEach(m=>by.has(m.ref)||by.set(m.ref,m));
  if(by.size)K.unshift(el('section',{className:'c fresh'},el('h2',{},many(newOnes.length,'new message')),...[...by.values()].slice(0,3).map(m=>{const d=dayOf(m.ref),g=all.find(x=>x.ref===m.ref),ph=g&&digits(g);
    return el('div',{className:'fm'},btn(()=>{read(m.ref);show='';only='';open.add(m.ref);if(d&&d!==day)go(d,m.ref);else{draw();jump(m.ref)}},{className:'fb'},el('b',{},(g?g.name:m.who||'A guest')),el('span',{},(m.urgent?'Urgent, ':'')+when(m.at)+(d&&d!==day?', tour on '+fmt(d,{day:'numeric',month:'short'}):'')),el('q',{},m.text.length>160?m.text.slice(0,160)+'…':m.text)),el('div',{className:'fa'},ph?wa(ph,'Text'):null,ph?tel(ph):null,btn(()=>{read(m.ref);draw()},{className:'soft'},'Got it')))})));
  A.replaceChildren(...K);
  // Guests
  const pass=g=>{const m=marks[g.ref]||{};return show==='wait'?(m.here||0)<g.n&&!m.no:show==='tix'?!!g.transport:show==='msg'?inbox.some(x=>x.ref===g.ref):true};
  const kids=deps.filter(x=>!only||x.k===only).map(x=>({...x,V:x.G.filter(pass)})).filter(x=>x.V.length).map(x=>{const s=el('section',{className:'dep'},el('h2',{},el('b',{},x.time),x.t.short),el('div',{className:'gs'},x.V.map(card)));s.style.setProperty('--c',x.t.color);s.style.setProperty('--g',x.t.deep);return s});
  if(!kids.length&&ready&&!err)kids.push(el('div',{className:'c none'},el('h2',{},!all.length?'No bookings for this day':show==='wait'?'Everyone is here':show==='tix'?'No transport tickets on this tour':'No messages from these guests'),el('p',{className:'dim'},!all.length?'Last-minute bookings show up here on their own.':'')));
  if(!all.length&&!ready&&busy)kids.push(el('div',{className:'c none'},el('p',{className:'dim'},'Reading your GetYourGuide emails…')));
  $('list').replaceChildren(...kids);$('foot').hidden=needId||needIn&&!all.length;
  const x=ready?roster.gone:[],gone=$('gone');gone.hidden=!x.length;gone.firstElementChild.textContent='Cancelled or moved ('+x.length+')';gone.lastElementChild.replaceChildren(...x.map(i=>el('li',{},i.name+', '+i.why+' ('+i.ref+')')));
  const b=$('nb');b.hidden=!newOnes.length;b.textContent=newOnes.length;document.title=(newOnes.length?'('+newOnes.length+') ':'')+'Zlix Tours';App.status()}
const digits=g=>(g.phone||'').replace(/[^\d+]/g,''),wa=(ph,label,cls='wa')=>el('a',{className:'bt '+cls,href:'https://wa.me/'+ph.replace(/^\+|^00/,''),target:'_blank',rel:'noopener'},ic('chat'),label),tel=ph=>el('a',{className:'bt',href:'tel:'+ph},ic('call'),'Call');
const jump=ref=>requestAnimationFrame(()=>{const e=document.getElementById('g-'+ref);if(e)e.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});
function card(g){const m=marks[g.ref]||{},a=m.here||0,ph=digits(g),isOpen=open.has(g.ref),pn=phoneOf(g.phone),msgs=inbox.filter(x=>x.ref===g.ref),last=msgs[msgs.length-1],k=ticket(m);
  const warn=[g.late?'Last-minute':'',g.moved?'Booking changed':'',m.no?'No-show':''].filter(Boolean);
  const e=el('article',{className:'c g2'+(a>=g.n?' here':'')+(m.no?' no':''),id:'g-'+g.ref},
    el('div',{className:'top'},el('div',{className:'num','aria-hidden':'true'},a>=g.n?ic('check'):String(g.n)),el('div',{},el('h3',{},g.name),el('p',{},[pn.country?flag(pn.cc)+' '+pn.country:'',g.party,g.lang&&'speaks '+g.lang,g.manual&&'added by hand'].filter(Boolean).join(', ')),warn.length?el('p',{className:'warn'},warn.join(', ')):null,m.note&&!isOpen?el('p',{},'Note: '+m.note):null)));
  if(last&&!isOpen)e.append(btn(()=>{read(g.ref);open.add(g.ref);draw()},{className:'say'+(isNew(last)?' new':'')},'“'+(last.text.length>140?last.text.slice(0,140)+'…':last.text)+'”',el('small',{},(isNew(last)?'New, ':'')+when(last.at)+(msgs.length>1?', '+(msgs.length-1)+' earlier':''))));
  e.append(el('div',{className:'act'},a?el('div',{className:'step'},btn(()=>save(g.ref,{here:a-1}),{'aria-label':'One fewer here'},ic('minus')),el('b',{},a+' of '+g.n),btn(()=>save(g.ref,{here:Math.min(g.n,a+1)}),{'aria-label':'One more here',disabled:a>=g.n},ic('plus'))):btn(()=>save(g.ref,{here:g.n,no:false}),{className:'go','aria-label':'Check in '+g.name},ic('check'),'Check in'),ph?tel(ph):null,ph?wa(ph,'Text'):null));
  if(g.transport)e.append(el('div',{className:'tk'+(k==='given'?' ok':'')},el('p',{},ic('bus'),k==='given'?many(g.transport,'ticket')+' handed over':'Give '+many(g.transport,'transport ticket')),btn(()=>save(g.ref,{tix:k==='given'?'':'given'}),{'aria-pressed':k==='given'},'Handed over')));
  else if(g.transport===0)e.append(el('div',{className:'tk ok'},el('p',{},ic('bus'),'No ticket booked with you'),btn(()=>save(g.ref,{tix:k==='own'?'':'own'}),{'aria-pressed':k==='own'},'Manages own ticket')));
  else e.append(el('p',{className:'nt2'},ic('bus'),'Transport unknown, check GetYourGuide'));
  if(isOpen){const note=el('input',{className:'note',id:'note-'+g.ref,placeholder:'Write a note',value:m.note||'','aria-label':'Note for '+g.name});note.dataset.d=day;
    note.onchange=()=>save(g.ref,{note:note.value.trim()});note.onblur=()=>setTimeout(draw,150);note.onkeydown=k=>{if(k.key==='Enter')note.blur()};
    const D=[['Phone',pn.nice||g.phone],['Tour language',g.tourLang],['Extras',(g.extras||[]).join(', ')],['Paid',g.price!=null&&!g.manual?'€'+g.price.toFixed(2):''],['Booked on',g.at&&!g.manual?when(g.at):''],['Reference',g.manual?'':g.ref]].filter(x=>x[1]);
    if(msgs.length)e.append(el('div',{className:'say'},msgs.map(m=>el('div',{},'“'+m.text+'”',el('small',{},when(m.at))))));
    e.append(el('dl',{},D.flatMap(x=>[el('dt',{},x[0]),el('dd',{},x[1])])),note,el('div',{className:'more'},g.email?el('a',{className:'bt',href:'mailto:'+g.email},'Email'):null,/^https:\/\//.test(g.link||'')?el('a',{className:'bt',href:g.link,target:'_blank',rel:'noopener'},'Open booking'):null,a?null:btn(()=>save(g.ref,{no:!m.no}),{className:'bt'},m.no?'Undo no-show':'No-show'),g.manual?btn(()=>save(g.ref,null),{className:'bt'},'Remove'):null))}
  e.append(btn(()=>{if(isOpen)open.delete(g.ref);else{open.add(g.ref);read(g.ref)}draw()},{className:'dt2','aria-expanded':isOpen},isOpen?'Less':'Details'));
  return e}
function setup(){const inp=el('input',{id:'cid',placeholder:'…apps.googleusercontent.com',autocomplete:'off',required:true,'aria-label':'Google client ID'}),bad=el('p',{hidden:true},'That doesn’t look like a client ID. It ends in .apps.googleusercontent.com.');
  const f=el('form',{},inp,bad,el('button',{className:'solid'},'Save and continue'));f.onsubmit=e=>{e.preventDefault();const v=inp.value.trim();if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)){bad.hidden=false;return}Source.setClientId(v);Source.loadGis().catch(()=>{});draw()};
  return el('div',{className:'c box'},el('h2',{},'Connect Google once'),el('p',{},'Paste the Google client ID for this site. The steps to create it are in the README on GitHub.'),f)}
function go(d,ref){if(!/^\d{4}-\d\d-\d\d$/.test(d))return;day=d;if(roster&&roster.day!==d)roster=null;err=null;only='';show='';if(!ref)open.clear();watch();draw();centre();
  if(Source.signedIn())load().then(()=>{if(ref)jump(ref)});else{const s=ls.get('roster');if(s&&s.day===d){roster=s;at=s.at;draw()}}}
$('dayIn').onchange=()=>go($('dayIn').value);
const tourPick=()=>{const v=$('fTour').value,g=guests().find(x=>x.tour===v);if(g)$('fTime').value=g.time};
$('bAdd').onclick=()=>{const L=[...new Set([...guests().map(g=>g.tour),...TOURS.map(t=>t.full).filter(Boolean)])].filter((n,i,A)=>A.findIndex(x=>tour(x).short===tour(n).short)===i);$('fTour').replaceChildren(...L.map(t=>el('option',{value:t},tour(t).short)));tourPick();$('dlg').showModal()};
$('fTour').onchange=tourPick;$('fX').onclick=()=>$('dlg').close();
$('f').onsubmit=e=>{e.preventDefault();const n=Math.max(1,+$('fN').value||1);save('M'+Date.now(),{manual:{manual:true,name:$('fName').value.trim(),n,party:n+(n===1?' person':' people'),time:$('fTime').value,tour:$('fTour').value,transport:$('fT').value==='1'?n:0,phone:$('fP').value.trim()}});e.target.reset();$('dlg').close()};
$('bCopy').onclick=async e=>{const b=e.currentTarget,L=[fmt(day,{weekday:'long',day:'numeric',month:'long'})];let k='';for(const g of guests()){if(g.time+g.tour!==k){k=g.time+g.tour;L.push('',g.time+' '+tour(g.tour).short)}const m=marks[g.ref]||{},pn=phoneOf(g.phone),x=ticket(m);L.push('- '+g.name+(pn.country?' ('+pn.country+')':'')+', '+g.party+(pn.nice?', '+pn.nice:'')+', '+(g.transport==null?'transport unknown':g.transport?g.transport+' with transport'+(x==='given'?', handed over':''):'without transport'+(x==='own'?', manages own ticket':''))+(m.no?', no-show':m.here?', '+m.here+' here':'')+(m.note?', '+m.note:''))}
  try{await navigator.clipboard.writeText(L.join('\n'));b.textContent='Copied'}catch{b.textContent='Copy not allowed'}setTimeout(()=>b.textContent='Copy the list',2000)};
return{draw,load,centre,go,start(){go(day)},setDb(d){db=d;if(d)watch();else dbOff=true;draw()},clear(){roster=null;inbox=[];seen={};marks={};try{for(const k of Object.keys(localStorage))if(/^(roster|inbox|seen|marks-.*)$/.test(k))localStorage.removeItem(k)}catch{}draw()},
  tick(){if(!Source.signedIn()||busy)return;poll();if(Date.now()-at>18e4)load(true)},get busy(){return busy},get at(){return at}}})();
