// The guides' own check-in page. The server only sends the days and tours this guide was allowed to see.
(()=>{
let key=ls.get('g-key')||'',data=ls.get('g-data'),q=ls.get('g-queue')||{},at=ls.get('g-at')||0,day='',show='',busy=false,again=false,off=false,popped='';
const wipe=()=>{key='';data=null;q={};at=0;day=show='';for(const k of['g-key','g-data','g-queue','g-at'])ls.del(k)};
async function ask(path,body){const stop=new AbortController,t=setTimeout(()=>stop.abort(),2e4);let r;try{r=await fetch(CONFIG.guides+path,{method:'POST',signal:stop.signal,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)})}catch{throw{code:'net'}}finally{clearTimeout(t)}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw{code:r.status===401?'signin':'net'};return j}
const say=x=>{$('gsay').textContent=x;$('gsay').hidden=!x};
// Taps not yet confirmed by the server stay on top of what it sends
const lay=()=>{for(const[ref,f,v]of Object.values(q))for(const d of data.days)for(const g of d.guests)if(g.ref===ref)f==='tix'?g.given=v==='given':g[f]=v};
async function sync(){if(!key)return;if(busy){again=true;return}busy=true;const sent=Object.entries(q),mine=key;
  try{const j=await ask('list',{now:Date.now(),put:sent.map(x=>x[1])});if(mine!==key)return;for(const[k,v]of sent)if(q[k]===v)delete q[k];const was=JSON.stringify(data);data=j;lay();at=Date.now();const back=off;off=false;ls.set('g-data',data);ls.set('g-queue',q);ls.set('g-at',at);if(JSON.stringify(data)!==was||!drawn||back)draw();else status()}
  catch(e){if(mine===key){if(e.code==='signin'){wipe();say('Your access ended. Ask for a new password.');draw()}else{off=true;draw()}}}
  finally{busy=false;if(again){again=false;sync()}}}
function put(g,p){const t=Date.now();for(const f in p){q[g.ref+f]=[g.ref,f,p[f],t];f==='tix'?g.given=p[f]==='given':g[f]=p[f]}popped=p.here?g.ref:'';ls.set('g-queue',q);ls.set('g-data',data);draw();popped='';sync()}
let drawn=false;const status=()=>{$('when').textContent=!at?'Connecting':(off?'Last checked ':'Live, ')+hm(at);$('when').dataset.s=off?'old':'live'};
const digits=p=>(p||'').replace(/[^\d+]/g,'');
function card(g){const a=g.here,ph=digits(g.phone);
  const e=el('article',{className:'c g2'+(a>=g.n?' here':'')+(g.no?' no':'')},el('div',{className:'top'},el('div',{className:'num'+(popped===g.ref?' pop':''),'aria-hidden':'true'},a>=g.n?ic('check'):String(g.n)),el('div',{},el('h3',{},g.name),el('p',{},[g.party||ppl(g.n),g.lang&&'speaks '+g.lang].filter(Boolean).join(', ')),el('p',{},g.ref),g.no?el('p',{className:'warn'},'No-show'):null)));
  e.append(el('div',{className:'act'},a?el('div',{className:'step'},btn(()=>put(g,{here:a-1}),{'aria-label':'One fewer here'},ic('minus')),el('b',{},a+' of '+g.n),btn(()=>put(g,{here:a+1}),{'aria-label':'One more here',disabled:a>=g.n},ic('plus'))):btn(()=>put(g,{here:g.n,no:false}),{className:'go','aria-label':'Check in '+g.name},ic('check'),'Check in'),
    ph?el('a',{className:'bt',href:'tel:'+ph},ic('call'),'Call'):null,ph?el('a',{className:'bt wa',href:'https://wa.me/'+ph.replace(/^\+|^00/,''),target:'_blank',rel:'noopener'},ic('chat'),'Text'):null,!a&&!ph?btn(()=>put(g,{no:!g.no}),{className:'bt'},g.no?'Undo no-show':'No-show'):null));
  if(g.tr)e.append(el('div',{className:'tk'+(g.given?' ok':'')},el('p',{},ic('bus'),g.given?many(g.tr,'ticket')+' handed over':'Give '+many(g.tr,'transport ticket')),btn(()=>put(g,{tix:g.given?'':'given'}),{'aria-pressed':g.given},'Handed over')));
  else e.append(el('p',{className:'nt2'},ic('bus'),g.buy?'Zlix buys '+many(g.buy,'ticket')+' for them':'Buys their own ticket'));
  if(!a&&ph)e.append(btn(()=>put(g,{no:!g.no}),{className:'dt2'},g.no?'Undo no-show':'No-show'));return e}
function draw(){const lock=!key;document.body.toggleAttribute('data-locked',lock);$('glog').hidden=!lock;if(lock)return;status();if(!data){drawn=false;$('list').replaceChildren(el('div',{className:'gs sk','aria-label':'Loading'},el('i'),el('i')));return}
  drawn=true;const t=local(),D=data.days.filter(d=>d.day>=t),d=D.find(x=>x.day===day)||D[0],near=x=>x===t?'Today':x===shift(t,1)?'Tomorrow':fmt(x,{weekday:'long'});day=d?d.day:'';
  $('gT').textContent=d?near(day):'Hi '+data.name.split(' ')[0];$('gD').textContent=d?fmt(day,{weekday:'short',day:'numeric',month:'long'})+', '+data.name:'';
  $('gDays').replaceChildren(...(D.length<2?[]:D.map(x=>btn(()=>{day=x.day;show='';draw()},{'aria-pressed':x.day===day},x.day<=shift(t,1)?near(x.day):fmt(x.day,{weekday:'short',day:'numeric',month:'short'})))));
  $('alert').replaceChildren(...(off?[el('div',{className:'c box'},el('p',{},'No connection. Your check-ins are saved on this phone and will be sent by themselves.'))]:[]));
  const G=d?d.guests:[],sum=f=>G.reduce((s,g)=>s+f(g),0),n=sum(g=>g.n),here=sum(g=>g.here),wait=sum(g=>g.no?0:Math.max(0,g.n-g.here)),tix=sum(g=>g.given||g.no?0:g.tr);
  const tile=(k,v,label,sub)=>btn(()=>{show=show===k?'':k;draw()},{className:'tile','aria-pressed':show===k},el('span',{},label),dm(v),el('b',{className:'vh'},String(v)),el('small',{},sub));
  $('tiles').hidden=!G.length;$('tiles').replaceChildren(tile('',n,'Guests',many(G.length,'booking')),tile('wait',wait,'To come',here+' here'),tile('tix',tix,'Tickets','to give'));
  const pass=g=>show==='wait'?g.here<g.n&&!g.no:show==='tix'?g.tr>0:true,S=new Map();for(const g of G)if(pass(g)){const k=g.time+'|'+g.tour;S.has(k)?S.get(k).push(g):S.set(k,[g])}
  const kids=[...S.values()].map(L=>{const x=tour(L[0].tour),s=el('section',{className:'dep'},el('h2',{},el('b',{},L[0].time),x.short),el('div',{className:'gs'},L.map(card)));s.style.setProperty('--c',x.color);s.style.setProperty('--g',x.deep);return s});
  if(!kids.length)kids.push(el('div',{className:'c none'},el('h2',{},!d?'No tours for you right now':!G.length?'No bookings for this day':show==='wait'?'Everyone is here':'No transport tickets on this tour'),!d?el('p',{className:'dim'},'Your next tour shows here once Zlix opens it for you.'):null));
  $('list').replaceChildren(...kids)}
$('gf').onsubmit=async e=>{e.preventDefault();const b=$('gb');b.disabled=true;say('');try{const j=await ask('login',{password:$('gp').value});key=j.session;ls.set('g-key',key);$('gp').value='';$('gp').blur();draw();sync()}catch(x){say(x.code==='signin'?'That password isn’t right.':'No connection. Please try again.')}b.disabled=false};
$('out').onclick=async()=>{const b=$('out');b.disabled=true;try{await ask('list',{now:Date.now(),put:Object.values(q)});await ask('list',{out:true})}catch{}b.disabled=false;wipe();say('');draw()};
if(data)lay();draw();sync();setInterval(()=>{if(!document.hidden)sync()},8e3);addEventListener('online',sync);
// Coming back to the page: get the newest list, and the newest version of the page
const V=document.querySelector('meta[name=version]').content;let looked=Date.now();
document.addEventListener('visibilitychange',async()=>{if(document.hidden)return;sync();if(Date.now()-looked<6e5)return;looked=Date.now();try{const v=((await(await fetch('guide.html',{cache:'no-store'})).text()).match(/name="version" content="(\w+)"/)||[])[1];if(v&&v!==V)location.reload()}catch{}});
})();
