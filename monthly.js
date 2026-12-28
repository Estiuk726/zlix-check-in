// The monthly page: money earned, booked and forecast for one month.
const inMonth=(b,m)=>b.day.startsWith(m)&&!b.c;
const share=(t,v,sub,p)=>{const e=el('div',{className:'tr'},el('h3',{},t),el('b',{},ft(v)),el('p',{},sub),el('i',{},el('u')));e.style.setProperty('--k',tour(t).color);e.querySelector('u').style.width=Math.max(1,p*100)+'%';return e};
// Dotted progress line for the emails still to read
const progress=()=>{const t=Data.total,p=t?(t-Data.left)/t:0;return el('div',{className:'pg'},el('span',{className:'dots'},Array.from({length:24},(_,i)=>el('i',{className:i<Math.round(p*24)?'y':''}))),el('small',{},t?(t-Data.left)+' of '+t+' emails read, newest first':'Finding your emails…'))};
const Monthly=(()=>{
let M=local().slice(0,7),N=daysIn(M),B={},chart=null,tape='';
const f=ft,k=kk,inDec=b=>inMonth(b,M);
const firstMonth=()=>Object.values(Data.B).reduce((x,b)=>b.day.slice(0,7)<x?b.day.slice(0,7):x,Data.inv.reduce((x,i)=>i.m<x?i.m:x,local().slice(0,7))),lastMonth=()=>Object.values(Data.B).reduce((x,b)=>!b.c&&b.day.slice(0,7)>x?b.day.slice(0,7):x,local().slice(0,7));
// Forecast. For each day still to come, look at finished days: how much did each gain or lose between
// this many days before and the tour itself? Draw one of those at random per day, 4,000 times over.
let fm={};
function forecast(now){const id=[Store.ver,M,set.demand,now.slice(0,13)].join();return fm.id===id?fm.r:(fm={id,r:guess(now)}).r}
function guess(now){
  const T=Date.now(),cur=now.slice(0,7),dn=cur<M?0:cur>M?N+1:+now.slice(8,10),late=now.slice(11)>='20:00',all=Object.values(B),of=k=>all.filter(b=>b.day===k),key=d=>M+'-'+String(d).padStart(2,'0'),today=now.slice(0,10);
  const books=(d,t)=>of(d).reduce((s,b)=>s+(b.at<=t&&!(b.c&&b.cat<=t)?b.price:0),0),end=d=>of(d).reduce((s,b)=>s+(b.c?0:b.price),0);
  // This month's finished days, or the last 31 days when the month is young
  const last=late?today:shift(today,-1),pool=[];for(let q=key(1);q<=last&&q<=key(N);q=shift(q,1))pool.push(q);if(pool.length<10){pool.length=0;const o=all.reduce((x,b)=>b.day<x?b.day:x,'9');for(let q=shift(last,-30);q<=last;q=shift(q,1))if(q>=o)pool.push(q)}
  const days=[];if(dn>N)return{Q:[],young:false,tot:[0]};
  for(let d=Math.max(1,dn+(late&&cur===M?1:0));d<=N;d++){const have=end(key(d)),s=[];for(const q of pool)s.push(Math.max(-have,end(q)-books(q,T-(Date.parse(key(d)+'T12:00Z')-Date.parse(q+'T12:00Z')))));if(s.length)days.push({d,s})}
  // A young month borrows its pace from the days before it. So first see how much is booked for it compared with
  // those days at the same stage, and scale by that. 200 euros count as "the same as before", as few bookings say little.
  let pace=1;const young=pool.some(q=>q<key(1));if(young){let have=200,then=200;for(let d=1;d<=14;d++){const k=key(d),gone=k<=last;have+=gone?end(k):books(k,T);const old=pool.filter(q=>q<key(1));then+=old.reduce((s,q)=>s+(gone?end(q):books(q,T-(Date.parse(k)-Date.parse(q)))),0)/old.length}pace=Math.min(1.3,have/then)}
  let seed=7;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  const R=4000,paths=[];for(let i=0;i<R;i++){let c=0;const P=young?pace*Math.exp((rnd()+rnd()+rnd()-1.5)*1.2):1;paths.push(days.map(x=>{const v=x.s[Math.floor(rnd()*x.s.length)];return c+=v>0?v*set.demand*P:v*Math.min(1,P)}))}
  const Q=days.map((x,j)=>{const a=paths.map(p=>p[j]).sort((u,v)=>u-v);return{d:x.d,lo:a[R*.1],mid:a[R*.5],hi:a[R*.9]}});
  return{Q,young,tot:paths.map(p=>p[p.length-1]||0)}}

function draw(){
  B=Data.B;const now=clock(),cur=now.slice(0,7),over=M<cur,bill=invoiced(M),lost=[],mon=fmt(M+'-15',{month:'long'}),mo=fmt(M+'-15',{month:'short'});
  const coming=Object.entries(B).filter(([,b])=>inDec(b)&&!isDone(b)),big=coming.sort((a,b)=>b[1].price-a[1].price)[0];
  if(set.big&&big)lost.push(big[0]);
  const P=Array.from({length:N+1},()=>({v:0,n:0})),days={},prices=[],W={};const slots={};let done=0,next=0;
  for(const ref in B){const b=B[ref];if(!inDec(b)||lost.includes(ref))continue;const v=net(b.price);prices.push(b.price);const z=W[b.t]=W[b.t]||{v:0,n:0};z.v+=v;z.n++;const d=P[+b.day.slice(8)];d.v+=v;d.n+=b.n;
    if(isDone(b))done+=v;else{next+=v;const y=days[b.day]=days[b.day]||{n:0,v:0};y.n+=b.n;y.v+=v;const sk=b.day+' '+b.time+b.t,sl=slots[sk]=slots[sk]||{day:b.day,time:b.time,t:b.t,n:0,v:0};sl.n+=b.n;sl.v+=v}}
  let c=0;P.forEach(d=>d.c=c+=d.v);if(bill){done=bill.eur*set.rate;next=0}
  const extra=over?0:set.extra*net(35.2),t=done+next+extra,G=set.goal,g=t-G,F=forecast(now),past=cur<M?0:over?N:+now.slice(8,10)-(days[now.slice(0,10)]?1:0);
  const ends=F.tot.map(x=>t+net(x)).sort((a,b)=>a-b),q=p=>ends[Math.min(ends.length-1,Math.floor(ends.length*p))],odds=ends.filter(x=>x>=G).length/ends.length,mean=prices.length?net(prices.reduce((a,b)=>a+b,0)/prices.length):net(35.2),up=g>=0;
  document.documentElement.dataset.trend=up?'up':'down';
  $('tot').textContent=$('mt').textContent=f(t);dots($('totd'),r3(t).toLocaleString('en-US'));$('cgl').textContent=up?'Over goal':'Under goal';$('chg').textContent=(up?'▲ ':'▼ ')+f(g);$('mc').textContent=(up?'▲ ':'▼ ')+f(g)+(up?' over goal':' under goal');
  const need=Math.ceil(-g/net(35.2)),room=Math.floor(g/mean);$('say').textContent=!Data.has(M)?'Not all bookings are in yet.':over?(bill?'From GetYourGuide’s '+mon+' invoice, €'+bill.eur.toLocaleString('en-US')+'.':Data.full?'All '+mon+' tours are done.':'Still reading your '+mon+' bookings.'):up?(room?'You can lose '+room+' average booking'+(room===1?'':'s')+' and still be over.':'One cancellation could take you under.'):'You need '+need+' more booking'+(need===1?'':'s')+' of 2 people.';
  // Did GetYourGuide pay less than the bookings add up to?
  const due=bill&&Data.full?Object.values(B).reduce((s,b)=>s+(inDec(b)?b.price*.7:0),0):0,owe=due-(bill?bill.eur:0);$('owe').hidden=!(owe>1);if(owe>1)$('owe').textContent='That is €'+owe.toFixed(2)+' less than your bookings add up to. Check the invoice for a cancellation fee or a refunded guest.';
  $('mid').textContent=f(q(.5));$('lo').textContent=f(q(.1));$('hi').textContent=f(q(.9));
  // How much of the goal is reached. It keeps counting past 100%.
  const got=t/G;$('cgr').textContent='Goal reached';$('odds').textContent=Data.has(M)?(got<1?Math.min(99,Math.round(got*100)):Math.round(got*100))+'%':'Loading';
  $('fsay').textContent=F.Q.length?'Most likely '+f(q(.5)-t)+(q(.5)>=t?' more':' less')+' by the end of '+mon+(F.young?'. An early estimate, from what is booked so far compared with the days before.':', from last-minute bookings minus cancellations.')+' Chance to reach your goal: '+(odds>=.99?'99%+':odds<.01?'under 1%':Math.round(odds*100)+'%')+'.':'This month is finished.';
  const keep=chart&&chart.m===M?chart.h:0;chart={m:M,today:cur===M?+now.slice(8,10):over?N:1,P,past,Q:F.Q.map(x=>({d:x.d,lo:net(x.lo),mid:net(x.mid),hi:net(x.hi)})),G,extra};plot(keep);
  const T=JSON.stringify([M,set.rate,P.map(d=>r3(d.v))]);if(T!==tape){tape=T;const it=()=>P.flatMap((d,i)=>d.v?[el('span',{},i+' '+mo+' ',el('b',{},'▲ '+f(d.v)))]:[]);$('tape').replaceChildren(el('div',{},...it()),el('div',{'aria-hidden':'true'},...it()))}
  const K=Object.keys(slots).sort();
  $('mDays').replaceChildren(...K.map(x=>{const d=slots[x],m=el('div',{},el('div',{className:'nm'},d.t),el('p',{},d.time+', '+ppl(d.n)));m.style.setProperty('--k',tour(d.t).color);return el('li',{},el('div',{className:'dt'},el('b',{},String(+d.day.slice(8))),el('span',{},fmt(d.day,{weekday:'short'}))),m,el('b',{},f(d.v)))}),...(K.length?[]:[el('li',{},el('div',{className:'dt'},el('b',{},'✓')),el('span',{className:'dim'},'No more tours in '+mon),el('b',{},''))]));
  $('dt').textContent=next?f(next):'0 Ft';
  const best=P.reduce((x,d,i)=>d.v>P[x].v?i:x,1),dec=Object.values(B).filter(b=>b.day.startsWith(M)),can=dec.filter(b=>b.c).length;
  $('s1').textContent=f(P[best].v);$('s1l').textContent='Best day, '+best+' '+mon;$('s2').textContent=f(mean);$('s3').textContent=P.reduce((x,d)=>x+d.n,0);$('s4').textContent=can+' of '+dec.length;
  const sum=Object.values(W).reduce((x,z)=>x+z.v,0)||1;$('mTours').replaceChildren(...Object.entries(W).sort((x,y)=>y[1].v-x[1].v).map(([t,z])=>share(t,z.v,many(z.n,'booking'),z.v/sum)));
  $('mT').textContent=monthName(M);$('mN').disabled=M>=lastMonth();$('mP').disabled=M<=firstMonth();loading();
  $('upc').hidden=over;$('fcx').hidden=over;for(const i of['rDem','rExt'])$(i).hidden=over;$('cap').textContent=over?'forint, final':'forint, all tours booked';
  for(const[i,v]of[['e',done],['b',t],['p',q(.5)]]){$('k'+i).textContent=tk(v);$('k'+i+'f').textContent=f(v)}
  const fc=q(.5),wide=Math.max(G*1.12,t*1.06,fc*1.04),pos=v=>{const a=Math.PI*(1-Math.min(1,Math.max(0,v/wide)));return[150+136*Math.cos(a),148-136*Math.sin(a)]},ci=([x,y],R,c,x2='')=>'<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+R+'" fill="'+c+'"'+x2+'/>';
  $('arc').innerHTML='<defs><radialGradient id="gl"><stop offset=".3" stop-color="#0099ff" stop-opacity=".75"/><stop offset="1" stop-color="#0099ff" stop-opacity="0"/></radialGradient></defs>'+Array.from({length:41},(_,i)=>{const v=wide*i/40;return ci(pos(v),4.1,v<=done?'var(--up)':v<=t?'var(--book)':v<=fc?'var(--fc)':'#3a3e45')}).join('')+ci(pos(G),6.4,'var(--gold)',' stroke="#101114" stroke-width="2.5"')+ci(pos(t),19,'url(#gl)')+ci(pos(t),8.5,'#fff')+ci(pos(t),3.2,'var(--blue)');
  for(const[i,v]of[['ke',done],['kb',t],['kp',fc]]){dots($(i+'d'),short(v));const p=v/G;$(i+'c').textContent=(p<1?Math.min(99,Math.round(p*100)):Math.round(p*100))+'% of goal';$(i+'b').replaceChildren(...Array.from({length:12},(_,j)=>el('i',{className:j<Math.round(Math.min(1,p)*12)?'y':''})))}
  $('fg').textContent='Goal '+f(G);
  const K0=Costs.sum(M),T0=r3(total(M).v);$('mLeft').textContent=(T0<K0.all?'−':'')+Costs.fx(T0-K0.all);$('mLeftS').textContent=K0.all?Costs.minus(K0.all)+' for tickets'+(K0.guide?' and guides':K0.other?' and other costs':''):'No costs yet';
  $('taka').value=set.taka;$('takav').textContent='৳'+set.taka.toFixed(2);
  
  // Control panel
  $('goal').value=set.goal;$('goalv').textContent=f(set.goal);$('rate').value=set.rate;$('ratev').textContent=set.rate.toFixed(2)+' Ft';$('exv').textContent=set.extra;$('exl').textContent=set.extra?'+'+f(extra):'2 people each';$('exm').disabled=!set.extra;$('exp').disabled=set.extra>=30;
  document.querySelectorAll('[data-demand]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.demand===set.demand));
  $('bigr').hidden=!big;if(big)$('bigl').textContent=ppl(big[1].n)+', '+fmt(big[1].day,{day:'numeric',month:'short'})+', '+f(net(big[1].price));$('big').setAttribute('aria-checked',set.big);
  for(const i of['goal','rate','taka']){const e=$(i);e.style.setProperty('--p',(e.value-e.min)/(e.max-e.min)*100+'%')}
  $('reset').hidden=Object.keys(SET0).every(x=>JSON.stringify(set[x])===JSON.stringify(SET0[x]));ls.set('controls2',set)}

function plot(sel){if(!chart)return;const{P,past,Q,G,extra}=chart,s=$('ch'),W=s.clientWidth,H=s.clientHeight;if(!W)return;const Lx=2,R=W-46,x=d=>Lx+(R-Lx)*(d-1)/(N-1),top=22,bot=H-78,vb=H-26,cut=Math.max(1,past);
  const at=d=>Q.find(z=>z.d===d),cum=d=>P[d].c+(d>past?extra*(d-past)/(N-past||1):0),fin=at(N),max=Math.max(cum(N)+(fin?fin.hi:0),G)*1.05,y=v=>bot-(bot-top)*Math.max(0,v)/max,mn=Math.max(1,...P.map(d=>d.n)),bw=(R-Lx)/N*.62;
  const line=(a,b,fn)=>{let o='';for(let i=a;i<=b;i++)o+=(o?'L':'M')+x(i).toFixed(1)+' '+y(fn(i)).toFixed(1);return o},band=Q.filter(z=>z.d>=cut),pt=(z,w)=>x(z.d).toFixed(1)+' '+y(cum(z.d)+z[w]).toFixed(1),st=x(cut)+' '+y(cum(cut)),h=sel||(chart.m===local().slice(0,7)?chart.today:cut),hx=x(h),hz=at(h),hv=cum(h)+(hz&&h>past?hz.mid:0),T='<text font-size="13" fill="var(--dim)" ',step=max>9e5?250e3:100e3;let grid='';
  for(let v=step;v<max;v+=step)grid+='<path d="M'+Lx+' '+y(v)+'H'+R+'" stroke="var(--line)"/>'+(Math.abs(y(v)-y(G))>14?T+'x="'+(R+7)+'" y="'+(y(v)+4)+'">'+kk(v)+'</text>':'');
  s.setAttribute('viewBox','0 0 '+W+' '+H);s.setAttribute('aria-label',monthName(M)+' running total: '+f(cum(cut))+' by day '+cut+', '+f(cum(N))+' booked by the last day'+(fin?', forecast '+f(cum(N)+fin.mid):'')+', goal '+f(G));
  s.innerHTML='<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--up)" stop-opacity=".3"/><stop offset="1" stop-color="var(--up)" stop-opacity="0"/></linearGradient></defs>'+grid
  +'<path d="'+line(1,cut,cum)+'L'+x(cut)+' '+bot+'L'+x(1)+' '+bot+'Z" fill="url(#a)"/>'
  +(band.length?'<path d="M'+st+band.map(z=>'L'+pt(z,'hi')).join('')+[...band].reverse().map(z=>'L'+pt(z,'lo')).join('')+'Z" fill="var(--fc)" opacity=".16"/><path d="M'+st+band.map(z=>'L'+pt(z,'mid')).join('')+'" fill="none" stroke="var(--fc)" stroke-width="2.5" stroke-linejoin="round"/>':'')
  +'<path d="M'+Lx+' '+y(G)+'H'+R+'" stroke="var(--gold)" stroke-width="2" stroke-dasharray="7 5"/>'+T+'x="'+Lx+'" y="'+(y(G)-8)+'" style="fill:var(--gold);font-weight:700">Goal '+f(G)+'</text>'+T+'x="'+(R+7)+'" y="'+(y(G)+4)+'" style="fill:var(--gold);font-weight:700">'+kk(G)+'</text>'
  +'<path d="'+line(1,cut,cum)+'" fill="none" stroke="var(--up)" stroke-width="3" stroke-linejoin="round"/><path d="'+line(cut,N,cum)+'" fill="none" stroke="var(--book)" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>'
  +P.map((d,i)=>i&&d.n?'<rect x="'+(x(i)-bw/2)+'" y="'+(vb-d.n/mn*36)+'" width="'+bw+'" height="'+d.n/mn*36+'" rx="2" fill="var(--'+(i>past?'book':'up')+')" opacity="'+(i===h?1:.5)+'"/>':'').join('')
  +'<path d="M'+hx+' '+top+'V'+vb+'" stroke="var(--ink)" stroke-opacity=".5"/><circle cx="'+hx+'" cy="'+y(hv)+'" r="6" fill="'+(h>past?'var(--fc)':'var(--up)')+'" stroke="var(--card)" stroke-width="2"/>'
  +[1,8,15,22,N].map(d=>T+'x="'+x(d)+'" y="'+(H-6)+'" text-anchor="'+(d===1?'start':'middle')+'">'+d+(d===1?' '+fmt(M+'-15',{month:'short'}):'')+'</text>').join('');
  $('tip').replaceChildren(...[el('b',{},h+' '+fmt(M+'-15',{month:'long'})),el('span',{},(h>past?'Booked ':'Total ')+f(cum(h))),h>past&&hz?el('span',{className:'sky'},'Forecast '+f(cum(h)+hz.mid)):null,el('span',{},P[h].n?ppl(P[h].n)+', ▲ '+f(P[h].v):'No tours')].filter(Boolean));chart.h=h;rings()}
// While a month is still being read, say so instead of showing zeros as if they were results
function loading(){const ok=Data.has(M),none=!ok&&!Object.values(Data.B).some(b=>b.day.startsWith(M)),was=document.body.dataset.wait;document.body.dataset.wait=ok?'':none?'all':'some';if(was==='all'&&!none)requestAnimationFrame(centre);$('mLoad').hidden=ok;
  if(!ok)$('mLoad').replaceChildren(el('b',{},'Reading your emails'),el('p',{},'This happens only once. The numbers grow until it is done.'),progress())}
function rings(){const{P,past,h,today}=chart,box=$('wk');
  if(box.dataset.m!==M){box.dataset.m=M;box.replaceChildren(...Array.from({length:N},(_,i)=>btn(()=>plot(i+1),{})));requestAnimationFrame(centre)}
  [...box.children].forEach((b,j)=>{const i=j+1,n=P[i].n,on=i===h,d=M+'-'+String(i).padStart(2,'0');b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',i+', '+(n?ppl(n):'no tours'));b.innerHTML=ring(i,ringParts(Data.tours()[d],i<=past))+'<span>'+(d===local()?'Today':fmt(d,{weekday:'short'}))+'</span>'});
  const seen=[...new Set(Array.from({length:N},(_,i)=>Object.keys(Data.tours()[M+'-'+String(i+1).padStart(2,'0')]||{})).flat())].filter(t=>t!==MAIN);$('rk').replaceChildren('Full ring: 20 guests',...seen.map(t=>{const e=el('span',{className:'rkc'},t);e.style.setProperty('--c',ringColor(t));return e}));
  $('sel').replaceChildren(el('b',{},fmt(M+'-'+String(h).padStart(2,'0'),{weekday:'long'})),P[h].n?', '+ppl(P[h].n)+', '+f(P[h].v):', no tours')}
function centre(){const box=$('wk'),b=chart&&box.children[chart.today-1];if(b)box.scrollLeft=b.offsetLeft-box.offsetLeft-box.clientWidth/2+23}
const go=m=>{M=m;N=daysIn(m);chart=null;draw()};
const put=(key,v)=>{set[key]=v;App.money()};
$('goal').oninput=e=>put('goal',+e.target.value);$('taka').oninput=e=>put('taka',+e.target.value);$('rate').oninput=e=>put('rate',+e.target.value);$('exm').onclick=()=>put('extra',Math.max(0,set.extra-1));$('exp').onclick=()=>put('extra',Math.min(30,set.extra+1));
document.querySelectorAll('[data-demand]').forEach(b=>b.onclick=()=>put('demand',+b.dataset.demand));$('big').onclick=()=>put('big',!set.big);$('pan').addEventListener('beforetoggle',e=>{if(e.newState==='open'&&innerWidth>899)e.preventDefault()});$('reset').onclick=()=>{Object.assign(set,SET0);App.money()};
$('mP').onclick=()=>{go(moveMonth(M,-1))};$('mN').onclick=()=>{go(moveMonth(M,1))};
{const s=$('ch'),mv=e=>{const q=s.getBoundingClientRect();plot(Math.min(N,Math.max(1,Math.round((e.clientX-q.left-2)/(q.width-48)*(N-1))+1)))};s.onpointerdown=mv;s.onpointermove=mv;s.onpointerleave=e=>{if(e.pointerType==='mouse')plot()};
s.onkeydown=e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();plot(Math.min(N,Math.max(1,chart.h+d)))}}}
new ResizeObserver(()=>plot(chart&&chart.h)).observe($('ch'));
// What a month brings in: the invoice once there is one, otherwise all bookings
const total=m=>{const bill=invoiced(m),over=m<local().slice(0,7);return{over,v:bill?bill.eur*set.rate:Object.values(Data.B).reduce((s,b)=>s+(b.c||!b.day.startsWith(m)?0:net(b.price)),0)}};
$('mCost').onclick=()=>App.show('costs');
return{draw,go,centre,total,warm(){B=Data.B;forecast(clock())},get month(){return M}}})();
