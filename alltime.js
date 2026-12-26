// The all-time page: every booking, cancellation, tour and forint since the first one.
const AllTime=(()=>{
let sel='';
// One row per month. Finished months use GetYourGuide's invoice when there is one.
function months(){const B=Data.B,now=clock(),cur=now.slice(0,7),R={},get=m=>R[m]=R[m]||{m,book:0,can:0,n:0,done:0,next:0,tours:new Set(),bill:0};
  const lost=new Set();for(const x in B){const m=B[x].day.slice(0,7);if(!lost.has(m)){lost.add(m)}}const L=new Set([...lost].flatMap(lostCases));
  for(const ref in B){const b=B[ref],r=get(b.day.slice(0,7));r.book++;if(b.c){r.can++;continue}const past=b.day+' '+b.time<now;if(past){r.n+=b.n;r.tours.add(b.day+b.time+b.t)}if(L.has(ref))continue;if(past)r.done+=net(b.price);else r.next+=net(b.price)}
  for(const i of Data.inv){const r=get(i.m);r.bill=i.eur;r.done=i.eur*set.rate;r.next=0}
  return Object.values(R).sort((a,b)=>a.m.localeCompare(b.m)).map(r=>({...r,cur:r.m===cur}))}
function draw(){const R=months(),S=k=>R.reduce((x,r)=>x+r[k],0),earned=S('done'),next=S('next'),book=S('book'),can=S('can'),tours=R.reduce((x,r)=>x+r.tours.size,0),paid=Data.paid.reduce((x,p)=>x+p.eur,0)*set.rate,wait=Math.max(0,earned-R.reduce((x,r)=>x+r.bill,0)*set.rate),B=Data.B;
  const none=!Data.full&&!book&&!Data.inv.length;document.body.dataset.wait=none?'all':'';$('aLoad').hidden=Data.full;
  if(!Data.full)$('aLoad').replaceChildren(el('b',{},Data.busy?'Reading your booking history':'Loading stopped'),el('p',{},!Data.busy?(Source.signedIn()?ERR[Data.err]||'Tap Refresh to go on from here.':'Tap Refresh to sign in with Google again. It goes on where it stopped.'):'This happens once on each device and can take a few minutes. Keep the page open. Counts below grow as it goes.'),Data.busy?progress():null);
  $('aS').textContent=R.length?'Since '+monthName(R[0].m):'';dots($('aTot'),r3(earned).toLocaleString('en-US'));$('aTotT').textContent=ft(earned)+' earned';$('aTk').textContent=tk(earned);
  const card=(t,n,sub,g,c)=>{const e=el('div',{className:'g'},el('dt',{},t),dm(n.toLocaleString('en-US')),el('dd',{className:'vh'},String(n)),el('dd',{},sub));e.style.setProperty('--g',g);e.style.setProperty('--c',c);return e};
  $('aCards').replaceChildren(card('Bookings',book,(book-can)+' kept','#0767b5','var(--book)'),card('Cancelled',can,book?Math.round(can/book*100)+'% of bookings':'None yet','#9a3029','var(--down)'),card('Tours done',tours,tours?'About '+Math.round(S('n')/tours)+' guests each':'None yet','#0d7a4c','var(--up)'),card('Guests',S('n'),'on finished tours','#6b45c2','var(--fc)'));
  const line=(a,b,c)=>el('li',{},el('span',{},a,c?el('small',{},c):null),el('b',{},b));
  $('aMoney').replaceChildren(line('Paid to you',ft(paid),many(Data.paid.length,'payment')+' from GetYourGuide'),line('Earned, not invoiced yet',ft(wait),'Comes with the next invoice'),line('Booked ahead',ft(next),'Tours still to come'));
  // Months
  const max=Math.max(1,...R.map(r=>r.done+r.next));if(!R.some(r=>r.m===sel))sel=(R.find(r=>r.cur)||R[R.length-1]||{}).m||'';
  $('aBars').replaceChildren(...R.map(r=>{const D=14,a=Math.round(r.done/max*D),b=Math.max(r.next&&!a?1:0,Math.round((r.done+r.next)/max*D)-a),x=btn(()=>{sel=r.m;draw()},{'aria-pressed':r.m===sel,'aria-label':monthName(r.m)+', '+ft(r.done)+' earned, '+ft(r.next)+' booked'},el('span',{className:'col2'},Array.from({length:D},(_,i)=>el('i',{className:i<a?'cd':i<a+b?'cn':''}))),el('span',{},monthName(r.m,{month:'short'})));return x}));
  const r=R.find(x=>x.m===sel);$('aSel').replaceChildren(...(r?[el('div',{className:'hh'},el('h3',{},monthName(r.m)),btn(()=>{Monthly.go(r.m);App.show('month')},{className:'soft'},'Open month')),el('ul',{className:'ln'},line('Earned',ft(r.done),r.bill?'From the invoice, €'+r.bill.toLocaleString('en-US'):''),r.next?line('Booked ahead',ft(r.next)):null,line('Tours done',String(r.tours.size),ppl(r.n)),line('Bookings',String(r.book),r.can+' cancelled'))]:[]));
  const W={};let sum=0;for(const ref in B){const b=B[ref];if(b.c)continue;const z=W[b.t]=W[b.t]||{v:0,n:0,b:0};z.v+=net(b.price);z.n+=b.n;z.b++;sum+=net(b.price)}
  $('aTours').replaceChildren(...Object.entries(W).sort((x,y)=>y[1].v-x[1].v).map(([t,z])=>share(t,z.v,many(z.b,'booking')+', '+ppl(z.n),z.v/(sum||1))))}
return{draw,months}})();
