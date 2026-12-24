{
const $=i=>document.getElementById(i),TZ='Europe/Budapest';
// Each tour's colour and short name. Add a line here for a new tour; unknown tours get a spare colour.
const TOURS=[
  {match:/highlights walking|parliament to buda/i,color:'#1b4f9c',short:'Highlights Walk',full:'Budapest Highlights Walking Tour: Parliament to Buda Castle'},
  {match:/christmas/i,color:'#b3202a',short:'Christmas Markets',full:'Budapest: Pest Side Christmas Markets Guided Walking Tour'},
  {match:/bike/i,color:'#74399a',short:'E-Bike Tour',full:'Budapest: Complete E-Bike Tour of Buda & Pest Highlights'},
  {match:/food|tasting/i,color:'#9c4a06',short:'Food Tour'}];
const SPARE=['#0b6464','#8f2c68','#5a5a12','#474c57'];
const tour=t=>{const k=TOURS.find(x=>x.match.test(t)),bare=t.replace(/^Budapest:\s*/,''),i=bare.indexOf(': ');let h=0;for(const c of t)h=(h*31+c.charCodeAt(0))>>>0;
  return{color:k?k.color:SPARE[h%SPARE.length],short:k?k.short:bare.split(/\s+/).slice(0,3).join(' '),name:i>0?bare.slice(0,i):bare,sub:i>0?bare.slice(i+2):''}};
const local=(t=Date.now())=>new Intl.DateTimeFormat('en-CA',{timeZone:TZ}).format(t);
const hour=()=>+new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',hour12:false}).format(Date.now());
const shift=(d,n)=>new Date(Date.parse(d+'T12:00Z')+n*864e5).toISOString().slice(0,10);
const fmt=(d,o)=>new Date(d+'T12:00Z').toLocaleDateString('en-GB',{...o,timeZone:'UTC'}),nice=d=>fmt(d,{weekday:'long',day:'numeric',month:'long'});
const el=(t,p={},...k)=>{const e=document.createElement(t);for(const x in p)x.includes('-')?e.setAttribute(x,p[x]):e[x]=p[x];e.append(...k.filter(x=>x!=null&&x!==''));return e};
const ICON={check:'M5 12.5l4.5 4.5L19 7',bus:'M5 5h14v12H5zM5 11h14M8 17v2M16 17v2',chat:'M4 5h16v11H10l-4 4v-4H4z',more:'M5 12h.01M12 12h.01M19 12h.01',minus:'M6 12h12',plus:'M6 12h12M12 6v12',cal:'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4'};
const ic=n=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(s.namespaceURI,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');p.setAttribute('d',ICON[n]);if(n==='more')s.style.strokeWidth=4;s.append(p);return s};
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const REG=new Intl.DisplayNames(['en'],{type:'region'});
// Country comes from the phone number, since GetYourGuide's emails don't give one
const phoneOf=p=>{try{const x=libphonenumber.parsePhoneNumberFromString(p||'');if(!x)return{};return{cc:x.country||'',country:x.country?REG.of(x.country):'',nice:x.formatInternational()}}catch{return{}}};
const flag=cc=>cc?String.fromCodePoint(...[...cc].map(c=>127397+c.charCodeAt(0))):'';
const when=t=>new Date(t).toLocaleString('en-GB',{timeZone:TZ,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const btn=(on,p,...k)=>el('button',{type:'button',onclick:on,...p},...k),ppl=n=>n+(n===1?' guest':' guests');

let day=local(),roster=null,marks={},db=null,dbOff=false,unsub=null,run=0,busy=false,err=null,at=0,only='';
const open=new Set(),wq={};
if(hour()>=20)day=shift(day,1); // the next tour is tomorrow's

const ERR={signin:null,none:'This page can’t reach your Gmail here. Open it in Claude while signed in, with the Gmail connector on.',server_not_connected:'Gmail isn’t connected. Turn it on in Claude under Settings, Connectors, then refresh.',needs_reauth:'Gmail needs you to sign in again. Reconnect it in Claude under Settings, Connectors, then refresh.',consent_required:'Allow this page to read Gmail, then refresh.',not_granted:'Allow this page to read Gmail, then refresh.',approval_required:'Allow this page to read Gmail, then refresh.',denied:'Google didn’t give access to Gmail. Sign in again and tick the Gmail box, and check that the Gmail API is turned on.',popup:'Your browser blocked the Google window. Allow pop-ups for this site and try again.',closed:'Sign-in wasn’t finished.',busy:'Gmail is busy. Try again in a minute.'};
async function load(){if(busy===day)return;const me=++run,d=day;busy=d;err=null;draw();
  try{const r=await Source.day(d);if(me!==run)return;roster={day:d,...r};at=Date.now();ls.set('roster',{...roster,at});const R=roster;Source.messages(r.guests.map(g=>g.ref)).then(x=>{R.msgs=x;R.msgErr=false},()=>{R.msgErr=true}).then(()=>{if(roster===R){ls.set('roster',{...R,at});draw()}})}
  catch(e){if(me!==run)return;err=(e&&e.code)||'net';const s=ls.get('roster');if(!roster&&s&&s.day===d){roster=s;at=s.at}}
  busy=false;draw()}
function watch(){if(unsub)unsub();unsub=null;marks=ls.get('marks-'+day)||{};if(!db)return;const d=day;
  unsub=db.collection('days/'+d+'/guests').onSnapshot(s=>{if(d!==day)return;if(s.metadata&&s.metadata.fromCache&&!s.docs.length)return;
    const m={};s.docs.forEach(x=>m[x.id]=x.data());for(const k in wq)if(wq[k].day===d){if(marks[k])m[k]=marks[k];else delete m[k]}
    marks=m;ls.set('marks-'+d,marks);draw()},()=>{dbOff=true;draw()})}
function save(ref,patch){const d=day;if(patch===null)delete marks[ref];else marks[ref]={...(marks[ref]||{}),...patch,at:Date.now()};ls.set('marks-'+d,marks);draw();
  if(!db)return;const v=patch===null?null:{...marks[ref]},q=wq[ref]||(wq[ref]={p:Promise.resolve(),n:0,day:d});q.n++;
  q.p=q.p.then(()=>{const r=db.doc('days/'+d+'/guests/'+ref);return v?r.set(v):r.delete()}).then(()=>{dbOff=false},()=>{dbOff=true}).then(()=>{if(!--q.n)delete wq[ref];draw()})}
function guests(){const g=roster&&roster.day===day?roster.guests.slice():[];for(const k in marks)if(marks[k].manual)g.push({ref:k,...marks[k].manual});
  return g.sort((a,b)=>a.time.localeCompare(b.time)||a.tour.localeCompare(b.tour)||a.name.localeCompare(b.name))}
const count=G=>{let n=0,here=0,no=0,tix=0;for(const g of G){const m=marks[g.ref]||{},a=m.here||0;n+=g.n;here+=a;if(m.no)no+=g.n;if(g.transport&&!m.tix&&!m.no)tix+=g.transport}return{n,here,wait:Math.max(0,n-here-no),tix}};

function days(){const t=local(),first=day<t||day>shift(t,6)?shift(day,-1):t,box=$('days');box.replaceChildren();
  for(let i=0;i<7;i++){const d=shift(first,i);box.append(btn(()=>go(d),{'aria-pressed':d===day,'aria-label':nice(d)},el('small',{},d===t?'Today':fmt(d,{weekday:'short'})),fmt(d,{day:'numeric'})))}
  const inp=el('input',{type:'date',id:'day',value:day,'aria-label':'Pick another date'});inp.onchange=()=>go(inp.value);
  box.append(el('div',{className:'pick'},el('button',{type:'button',tabIndex:-1},ic('cal')),inp))}
function draw(){
  const f=document.activeElement;if(f&&f.classList.contains('note')&&f.dataset.d===day)return;
  const all=guests(),ready=roster&&roster.day===day,web=!Source.inClaude,deps=[];
  for(const g of all){const k=g.time+'|'+g.tour,x=deps.find(y=>y.k===k);x?x.G.push(g):deps.push({k,time:g.time,tour:g.tour,t:tour(g.tour),G:[g]})}
  const names=[...new Set(deps.map(x=>x.tour))];if(!names.includes(only))only='';
  days();$('title').textContent=nice(day);const c=count(all);
  $('state').textContent=busy?'Reading your GetYourGuide emails…':all.length?ppl(c.n)+' on '+deps.length+(deps.length===1?' tour':' tours')+(at&&ready?', read at '+new Date(at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:TZ}):''):ready?'No tours booked':'Bookings not loaded';
  const from={};for(const g of all){const x=phoneOf(g.phone);if(x.country)from[x.cc]=(from[x.cc]||0)+g.n}
  $('from').textContent=Object.keys(from).sort((a,b)=>from[b]-from[a]).map(k=>flag(k)+' '+REG.of(k)+' '+from[k]).join('   ');$('from').hidden=!Object.keys(from).length;
  const A=$('alert');A.replaceChildren();$('bOut').hidden=!web||!Source.signedIn();
  const needId=web&&!Source.clientId(),needIn=web&&!needId&&!Source.signedIn();
  if(needId)A.append(setup());
  else if(needIn)A.append(el('div',{className:'box'},el('h2',{},'Sign in to see your guests'),el('p',{},(err&&ERR[err]?ERR[err]+' ':'')+'Use the Google account that gets your GetYourGuide emails. This site can only read mail, and the guest list stays on this phone.'),btn(enter,{className:'solid'},'Continue with Google')));
  else if(err)A.append(el('div',{className:'box'},el('p',{},ERR[err]||'Your bookings didn’t load. Check your signal and try again.'),btn(err==='denied'&&web?enter:load,{},'Try again')));
  if(ready&&roster.bad.length)A.append(el('div',{className:'box'},el('p',{},'Some booking emails couldn’t be read. Check these in GetYourGuide: '+roster.bad.join(', '))));
  if(ready&&roster.msgErr)A.append(el('div',{className:'box'},'Guest messages didn’t load. Check your GetYourGuide inbox.'));
  if(dbOff)A.append(el('div',{className:'box'},'Check-ins are saved on this phone only right now.'));
  const ch=$('chips');ch.hidden=names.length<2;ch.replaceChildren(btn(()=>{only='';draw()},{className:'all','aria-pressed':!only},'All '+c.n),...names.map(n=>{const t=tour(n),b=btn(()=>{only=n;draw()},{'aria-pressed':only===n},el('i'),t.short+' '+count(all.filter(g=>g.tour===n)).n);b.style.setProperty('--c',t.color);return b}));
  const kids=deps.filter(x=>!only||x.tour===only).map(x=>{const q=count(x.G),bar=el('b');bar.style.width=(q.n?q.here/q.n*100:0)+'%';
    const s=el('section',{className:'tour'},el('div',{className:'band'},el('time',{},x.time),el('div',{},el('h2',{},x.t.name),x.t.sub?el('p',{},x.t.sub):null),el('div',{className:'prog'},bar),el('div',{className:'cnt'},el('span',{},q.here+' of '+q.n+' here'),el('span',{},q.tix?q.tix+(q.tix===1?' ticket':' tickets')+' to give':''))),...x.G.map(card));
    s.style.setProperty('--c',x.t.color);return s});
  if(!all.length&&ready&&!err)kids.push(el('div',{className:'empty'},el('h2',{},'No bookings for this day'),el('p',{},'Last-minute bookings show up here on their own.')));
  $('list').replaceChildren(...kids);$('foot').hidden=needId||needIn&&!all.length;
  const x=ready?roster.gone:[],gone=$('gone');gone.hidden=!x.length;gone.firstElementChild.textContent='Cancelled or moved ('+x.length+')';gone.lastElementChild.replaceChildren(...x.map(i=>el('li',{},i.name+', '+i.why+' ('+i.ref+')')))}
function card(g){const m=marks[g.ref]||{},a=m.here||0,ph=(g.phone||'').replace(/[^\d+]/g,''),isOpen=open.has(g.ref),pn=phoneOf(g.phone),msgs=(roster&&roster.day===day&&roster.msgs||{})[g.ref]||[],last=msgs[msgs.length-1];
  const warn=[g.late?'Last-minute booking':'',g.moved?'Booking changed':'',m.no?'No-show':''].filter(Boolean).join(', ');
  const e=el('article',{className:'g'+(a?' here':'')+(m.no?' no':'')},
    el('div',{className:'top'},el('div',{className:'num','aria-hidden':'true'},a>=g.n?ic('check'):String(g.n)),el('div',{},el('h3',{},g.name),pn.country?el('p',{className:'land'},flag(pn.cc)+' '+pn.country):null,el('p',{},[g.party,g.lang&&'speaks '+g.lang,g.manual&&'added by hand'].filter(Boolean).join(', ')),warn?el('span',{className:'flag'},warn):null,m.note&&!isOpen?el('p',{},'Note: '+m.note):null)));
  if(g.transport)e.append(btn(()=>save(g.ref,{tix:!m.tix}),{className:'tix','aria-pressed':!!m.tix},ic(m.tix?'check':'bus'),m.tix?g.transport+(g.transport===1?' transport ticket given':' transport tickets given'):'With transport: give '+g.transport+(g.transport===1?' ticket':' tickets')));
  else e.append(el('div',{className:'trans'},ic('bus'),g.transport==null?'Transport unknown, check GetYourGuide':'Without public transport'));
  if(g.extras&&g.extras.length)e.append(el('div',{className:'trans'},g.extras.join(', ')));
  if(last&&!isOpen)e.append(el('div',{className:'say'},'“'+(last.text.length>140?last.text.slice(0,140)+'…':last.text)+'”',el('small',{},'Their message, '+when(last.at)+(msgs.length>1?', '+(msgs.length-1)+' more':''))));
  const act=el('div',{className:'act'},a?el('div',{className:'step'},btn(()=>save(g.ref,{here:a-1}),{'aria-label':'One fewer here'},ic('minus')),a+' of '+g.n+' here',btn(()=>save(g.ref,{here:Math.min(g.n,a+1)}),{'aria-label':'One more here',disabled:a>=g.n},ic('plus'))):btn(()=>save(g.ref,{here:g.n,no:false}),{className:'go','aria-label':'Check in '+g.name},'Check in'));
  if(ph)act.append(el('a',{className:'b ic',href:'https://wa.me/'+ph.replace(/^\+|^00/,''),target:'_blank',rel:'noopener','aria-label':'WhatsApp '+g.name},ic('chat')));
  act.append(btn(()=>{isOpen?open.delete(g.ref):open.add(g.ref);draw()},{className:'ic','aria-expanded':isOpen,'aria-label':'More for '+g.name},ic('more')));e.append(act);
  if(isOpen){const note=el('input',{className:'note wide',id:'note-'+g.ref,placeholder:'Write a note',value:m.note||'','aria-label':'Note for '+g.name});note.dataset.d=day;
    note.onchange=()=>save(g.ref,{note:note.value.trim()});note.onblur=()=>setTimeout(draw,150);note.onkeydown=k=>{if(k.key==='Enter')note.blur()};
    const D=[['Country',pn.country?flag(pn.cc)+' '+pn.country+' (from phone)':''],['Phone',pn.nice||g.phone],['Speaks',g.lang],['Group',g.party],['Transport',g.transport==null?'Unknown':g.transport?g.transport+' × with public transport':'Not included'],['Extras',(g.extras||[]).join(', ')],['Tour language',g.tourLang],['Paid',g.price!=null&&!g.manual?'€'+g.price.toFixed(2):''],['Booked on',g.at&&!g.manual?when(g.at):''],['Reference',g.manual?'':g.ref]].filter(x=>x[1]);
    if(msgs.length)e.append(el('div',{className:'say'},...msgs.map(m=>el('div',{},'“'+m.text+'”',el('small',{},when(m.at))))));
    e.append(el('dl',{},...D.flatMap(x=>[el('dt',{},x[0]),el('dd',{},x[1])])));
    e.append(el('div',{className:'more'},note,ph?el('a',{className:'b',href:'tel:'+ph},'Call'):null,g.email?el('a',{className:'b',href:'mailto:'+g.email},'Email'):null,/^https:\/\//.test(g.link||'')?el('a',{className:'b',href:g.link,target:'_blank',rel:'noopener'},'Open booking'):null,a?null:btn(()=>save(g.ref,{no:!m.no}),{},m.no?'Undo no-show':'No-show'),g.manual?btn(()=>save(g.ref,null),{},'Remove'):null))}
  return e}
function setup(){const inp=el('input',{id:'cid',placeholder:'…apps.googleusercontent.com',autocomplete:'off',required:true,'aria-label':'Google client ID'}),bad=el('p',{hidden:true},'That doesn’t look like a client ID. It ends in .apps.googleusercontent.com.');
  const f=el('form',{},inp,bad,el('button',{className:'solid'},'Save and continue'));f.onsubmit=e=>{e.preventDefault();const v=inp.value.trim();if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)){bad.hidden=false;return}Source.setClientId(v);Source.loadGis().catch(()=>{});draw()};
  return el('div',{className:'box'},el('h2',{},'Connect Google once'),el('p',{},'Paste the Google client ID for this site. The steps to create it are in the README on GitHub.'),f)}
function enter(){err=null;Source.signIn().then(load,e=>{err=(e&&e.code)||'net';draw()})}
function go(d){if(!/^\d{4}-\d\d-\d\d$/.test(d))return;day=d;if(roster&&roster.day!==d)roster=null;err=null;only='';open.clear();watch();draw();const sel=$('days').querySelector('[aria-pressed=true]');if(sel)$('days').scrollLeft=sel.offsetLeft-$('days').offsetLeft-84;if(Source.signedIn())load();else{const s=ls.get('roster');if(s&&s.day===d){roster=s;at=s.at;draw()}}}
const tourPick=()=>{const v=$('fTour').value,g=guests().find(x=>x.tour===v);if(g)$('fTime').value=g.time};
$('bRef').onclick=()=>Source.signedIn()?load():Source.clientId()&&enter();
$('bOut').onclick=()=>{Source.signOut();roster=null;try{for(const k of Object.keys(localStorage))if(k==='roster'||k.startsWith('marks-'))localStorage.removeItem(k)}catch{}marks={};draw()};
$('bAdd').onclick=()=>{const n=[...new Set([...guests().map(g=>g.tour),...TOURS.map(t=>t.full).filter(Boolean)])];$('fTour').replaceChildren(...n.map(t=>el('option',{value:t},tour(t).name)));if(only)$('fTour').value=only;tourPick();$('dlg').showModal()};
$('fTour').onchange=tourPick;$('fX').onclick=()=>$('dlg').close();
$('f').onsubmit=e=>{e.preventDefault();const n=Math.max(1,+$('fN').value||1);save('M'+Date.now(),{manual:{manual:true,name:$('fName').value.trim(),n,party:n+(n===1?' person':' people'),time:$('fTime').value,tour:$('fTour').value,transport:$('fT').value==='1'?n:0,phone:$('fP').value.trim()}});e.target.reset();$('dlg').close()};
$('bCopy').onclick=async e=>{const b=e.currentTarget,L=[nice(day)];let k='';for(const g of guests()){if(g.time+g.tour!==k){k=g.time+g.tour;L.push('',g.time+' '+tour(g.tour).name)}const m=marks[g.ref]||{};const pn=phoneOf(g.phone);L.push('- '+g.name+(pn.country?' ('+pn.country+')':'')+', '+g.party+(g.lang?', speaks '+g.lang:'')+(pn.nice?', '+pn.nice:'')+', '+(g.transport==null?'transport unknown':g.transport?g.transport+' with transport':'without transport')+(m.no?', no-show':m.here?', '+m.here+' here':'')+(m.note?', '+m.note:''))}
  try{await navigator.clipboard.writeText(L.join('\n'));b.textContent='Copied'}catch{b.textContent='Copy not allowed'}setTimeout(()=>b.textContent='Copy the list',2000)};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Source.signedIn()&&Date.now()-at>6e4)load()});
setInterval(()=>{if(!document.hidden&&Source.signedIn())load()},3e5);
go(day);
if(Source.inClaude)claude.use('db').then(d=>{db=d;if(d)watch();else dbOff=true;draw()},()=>{dbOff=true;draw()});else if(Source.clientId())Source.loadGis().catch(()=>{});
}
