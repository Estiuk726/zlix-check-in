// Costs: transport tickets you buy for guests, guides you pay, and anything else. Shows what is left of the month.
const TICKET=500; // forint per guest who booked with public transport
const Costs=(()=>{
let edit=null,kind='guide';
const fx=n=>Math.round(Math.abs(n)).toLocaleString('en-US')+' Ft',minus=n=>n?'−'+fx(n):'0 Ft';
// Everything that costs money in one month, or in every finished tour when no month is given
function sum(m){const t={n:0,tix:0,guide:0,other:0,days:{},list:[]},B=Data.B,ok=(day,time)=>m?day.startsWith(m):isDone({day,time});
  for(const r in B){const b=B[r];if(b.c||!b.tr||!ok(b.day,b.time))continue;t.n+=b.tr;const x=t.days[b.day]=t.days[b.day]||{n:0,all:0};x.n+=b.tr}
  for(const r in B){const b=B[r];if(!b.c&&t.days[b.day]&&ok(b.day,b.time))t.days[b.day].all+=b.n}
  for(const c of Marks.costs())if(ok(c.day,'00:00')){t[c.kind==='guide'?'guide':'other']+=c.ft;t.list.push(c)}
  t.tix=t.n*TICKET;t.all=t.tix+t.guide+t.other;t.list.sort((a,b)=>b.day.localeCompare(a.day)||b.ref.localeCompare(a.ref));return t}
const chip=d=>el('div',{className:'dt'},el('b',{},String(+d.slice(8))),el('span',{},fmt(d,{weekday:'short'})));
function draw(){const M=Monthly.month,T=Monthly.total(M),S=sum(M),booked=r3(T.v),left=booked-S.all,f=sum();
  $('cM').textContent=monthName(M);$('cN').disabled=$('mN').disabled;$('cP').disabled=$('mP').disabled;
  dots($('cLd'),(left<0?'-':'')+Math.abs(Math.round(left)).toLocaleString('en-US'));$('cL').textContent=(left<0?'−':'')+fx(left);$('cTk').textContent=tk(left);$('cCap').textContent=T.over?'forint left, final':'forint left, all tours booked';
  // 40 dots: each is a fortieth of what came in
  const N=40,g=v=>v&&booked?Math.max(1,Math.round(v/booked*N)):0,a=g(S.tix),b=g(S.guide),c=g(S.other);
  $('cDots').replaceChildren(...Array.from({length:N},(_,i)=>{const k=N-1-i;return el('i',{className:k<c?'o':k<c+b?'g2c':k<c+b+a?'t':''})}));
  const line=(x,y,z,cl)=>el('li',{},el('span',{className:cl||''},x,z?el('small',{},z):null),el('b',{},y));
  $('cSum').replaceChildren(line(T.over?'Earned':'Booked',fx(booked),'After GetYourGuide’s share'),line('Tickets',minus(S.tix),S.n+' × '+TICKET+' Ft','k kt'),line('Guides',minus(S.guide),many(S.list.filter(x=>x.kind==='guide').length,'payment'),'k kg'),...(S.other?[line('Other costs',minus(S.other),many(S.list.filter(x=>x.kind!=='guide').length,'cost'),'k ko')]:[]));
  $('cList').replaceChildren(...S.list.map(x=>el('li',{},btn(()=>open(x),{className:'cr','aria-label':'Change '+x.name+', '+fx(x.ft)},chip(x.day),el('div',{},el('b',{},x.name),el('p',{},x.kind==='guide'?['Guide',x.tour].filter(Boolean).join(', '):'Other cost')),el('b',{},minus(x.ft))))),...(S.list.length?[]:[el('li',{className:'ce'},'Nothing added for '+fmt(M+'-15',{month:'long'})+' yet. Did someone else guide a tour for you? Add what you paid.')]));
  const D=Object.keys(S.days).sort();$('cDays').replaceChildren(...D.map(d=>{const x=S.days[d];return el('li',{},chip(d),el('div',{},el('b',{},many(x.n,'ticket')),el('p',{},'for '+x.n+' of '+ppl(x.all))),el('b',{},minus(x.n*TICKET)))}),...(D.length?[]:[el('li',{className:'ce'},'No guests with public transport this month.')]));
  $('cDaysT').textContent=many(S.n,'ticket')+', '+fx(S.tix)}
// The form
function hint(){const d=$('xDay').value,B=Object.values(Data.B).filter(b=>!b.c&&b.day===d),t=[...new Set(B.map(b=>b.time+' '+b.t))].sort(),was=$('xTour').value;
  $('xTour').replaceChildren(...t.map(x=>el('option',{value:x.slice(6)},x.slice(0,5)+', '+x.slice(6))),el('option',{value:''},t.length?'Not one of these':'No tour that day'));if(was&&[...$('xTour').options].some(o=>o.value===was))$('xTour').value=was;
  $('xTourL').hidden=kind!=='guide';const p=B.filter(b=>!$('xTour').value||b.t===$('xTour').value);$('xHint').hidden=kind!=='guide'||!p.length;if(p.length)$('xHint').textContent='You earn '+ft(p.reduce((s,b)=>s+net(b.price),0))+' from '+ppl(p.reduce((s,b)=>s+b.n,0))+' on it.'}
function mode(k){kind=k;document.querySelectorAll('[data-cost]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cost===k));$('xNameT').textContent=k==='guide'?'Guide’s name':'What was it for?';hint()}
function open(x){edit=x||null;const M=Monthly.month,t=local();$('xT').textContent=x?'Change this cost':'Add a cost';$('xDay').value=x?x.day:t.startsWith(M)?t:M+'-01';$('xName').value=x?x.name:'';$('xFt').value=x?x.ft:'';$('xDel').hidden=!x;
  $('xNames').replaceChildren(...[...new Set(Marks.costs().filter(c=>c.kind==='guide').map(c=>c.name))].map(n=>el('option',{value:n})));mode(x?x.kind:'guide');if(x&&x.tour)$('xTour').value=x.tour;hint();$('cDlg').showModal()}
document.querySelectorAll('[data-cost]').forEach(b=>b.onclick=()=>mode(b.dataset.cost));
$('xDay').onchange=$('xTour').onchange=hint;$('cAdd').onclick=()=>open();$('xX').onclick=()=>$('cDlg').close();
$('xName').onchange=()=>{if(!$('xFt').value&&kind==='guide'){const p=Marks.costs().filter(c=>c.kind==='guide'&&c.name===$('xName').value.trim()).sort((a,b)=>b.day.localeCompare(a.day))[0];if(p)$('xFt').value=p.ft}};
const drop=()=>{if(edit)Marks.set(edit.day,edit.ref,{cost:null})};
$('xDel').onclick=()=>{drop();$('cDlg').close();App.draw()};
$('xF').onsubmit=e=>{e.preventDefault();const d=$('xDay').value,v={kind,name:$('xName').value.trim(),ft:Math.round(+$('xFt').value)};if(!v.name||!(v.ft>0))return;if(kind==='guide'&&$('xTour').value)v.tour=$('xTour').value;
  if(edit&&edit.day!==d)drop();Marks.set(d,edit?edit.ref:'C'+Date.now(),{cost:v});$('cDlg').close();if(!d.startsWith(Monthly.month))Monthly.go(d.slice(0,7));App.draw()};
$('cP').onclick=()=>{Monthly.go(moveMonth(Monthly.month,-1));draw();fade(document.querySelector('[data-page=costs]'))};$('cN').onclick=()=>{Monthly.go(moveMonth(Monthly.month,1));draw();fade(document.querySelector('[data-page=costs]'))};
return{draw,sum,fx,minus}})();
