// Every booking ever, built from the emails: day, time, price and guests, but no names. Saved on the device, and in the page's own storage inside Claude.
const Data=(()=>{
  const seeded=new Set(BASE.map(x=>x[0])),blank=()=>({v:1,ev:[],ids:[],full:false,at:0,inv:[],paid:[],cases:[]});
  let H=ls.get('history')||blank(),B={},busy=false,count=0,err=null,news=[],db=null,todo=0,total=0,want=null,ready=new Set();const subs=[],ids=new Set(H.ids);
  const tell=()=>subs.forEach(f=>f());
  const slim=e=>({r:e.ref,k:e.kind[0]==='b'?'b':e.kind==='change'?'c':'x',a:e.at,...(e.day?{d:e.day,h:e.time}:{}),...(e.n?{n:e.n}:{}),...(e.price!=null?{p:e.price}:{}),...(e.tour?{t:tour(e.tour).short}:{})});
  function fold(){const by={};for(const e of H.ev)(by[e.r]=by[e.r]||[]).push(e);const N={};
    for(const[ref,t,p,n,a,c,x]of BASE){N[ref]={day:t.slice(0,10),time:t.slice(11),price:p,n,at:a*36e5,cat:c*36e5,c:!!c,t:x?'Christmas Markets':'Highlights Walk'}}
    for(const ref in by){const E=by[ref].sort((a,b)=>a.a-b.a),b=E.find(e=>e.k==='b'),x=E.find(e=>e.k==='x');let g=N[ref];
      if(b&&b.d&&b.n)g=N[ref]={day:b.d,time:b.h,price:b.p||0,n:b.n,at:b.a,cat:0,c:false,t:b.t};if(!g)continue;
      for(const e of E)if(e.k==='c'&&e.d){g.day=e.d;g.time=e.h;if(e.n&&e.n!==g.n){g.price=g.price/g.n*e.n;g.n=e.n;g.guess=true}}
      if(x&&!g.c){g.c=true;g.cat=x.a}}
    B=N}
  const keep=()=>{H.ids=[...ids];ls.set('history',H)};
  function diff(A){const L=[];for(const ref in B){const a=A[ref],b=B[ref],was=a&&!a.c,is=!b.c,d=fmt(b.day,{day:'numeric',month:'short'})+' at '+b.time;
    if(is&&!a)L.push({x:'New booking: '+ppl(b.n)+', '+d,v:b.price,ref});else if(was&&!is)L.push({x:'Cancelled: '+ppl(a.n)+', '+d,v:-a.price,ref});
    else if(was&&(a.day!==b.day||a.time!==b.time||a.n!==b.n))L.push({x:'Changed: now '+ppl(b.n)+', '+d,v:b.price-a.price,ref})}return L}
  // On the website: list every email, then read this month's first, and whatever month is opened next, then the rest
  async function web(){const m=Source.money().then(x=>{Object.assign(H,x);tell()});m.catch(()=>{});
    const{all,gone}=await Source.lists(),here=new Set(all);let left=all.filter(i=>!ids.has(i));total=all.length;todo=left.length;tell();
    const front=async m=>{if(H.full&&!left.length){ready.add(m);return}const x=new Set((await Source.monthIds(m)).filter(i=>here.has(i)));groups.push({m,x});left=[...left.filter(i=>x.has(i)),...left.filter(i=>!x.has(i))]};
    const groups=[],check=()=>{for(const q of groups)if(!ready.has(q.m)&&[...q.x].every(i=>ids.has(i)))ready.add(q.m)};
    want=m=>{if(!ready.has(m)&&!groups.some(q=>q.m===m))front(m).then(()=>{check();tell()}).catch(()=>{})};
    if(left.length){await front(focus||local().slice(0,7));check()}
    let n=0,bad=null;const flush=()=>{keep();fold();check();tell()};let due=0;
    await Promise.all(Array(8).fill(0).map(async()=>{while(left.length&&!bad){const id=left.shift();try{const e=await Source.event(id,gone.has(id));if(e)H.ev.push(slim(e));ids.add(id);count++;todo=Math.max(0,todo-1);if(!due)due=setTimeout(()=>{due=0;flush()},400)}catch(e){left.unshift(id);bad=e}}}));
    clearTimeout(due);want=null;if(bad){flush();throw bad}H.full=true;flush();await m}
  let focus='';const open=m=>{focus=m;if(want)want(m)};
  // Is this month completely read?
  const has=m=>H.full||ready.has(m)||(BASE.length>0&&m===BASE[0][1].slice(0,7));
  async function sync(){if(busy)return;busy=true;err=null;count=0;tell();const before=B,had=H.full;
    if(!Source.inClaude){try{await web();H.at=Date.now();keep();fold();if(had)news=[...diff(before),...news].slice(0,12)}catch(e){err=(e&&e.code)||'net'}busy=false;tell();return}
    try{
      const m=Source.money().then(x=>Object.assign(H,x));m.catch(()=>{});
      await Source.history(s=>ids.has(s),r=>seeded.has(r),(ev,sig,last,none)=>{H.ev.push(...ev.map(slim));sig.forEach(s=>ids.add(s));count+=sig.length;if(last)H.full=true;keep();fold();tell();return!(none&&H.full)});
      await m;H.at=Date.now();keep();fold();
      if(had)news=[...diff(before),...news].slice(0,12);
      if(db&&count)db.doc('site/history').set({j:JSON.stringify(H)}).catch(()=>{});
    }catch(e){err=(e&&e.code)||'net'}
    busy=false;tell()}
  // Another device may already have read the older emails
  async function useDb(d){db=d;if(H.full||!d)return;try{const s=await d.doc('site/history').get();if(!s.exists)return;const o=JSON.parse(s.data().j);if(!o||o.v!==1)return;
    for(const e of o.ev)if(!H.ev.some(x=>x.r===e.r&&x.k===e.k&&x.a===e.a))H.ev.push(e);o.ids.forEach(i=>ids.add(i));H.full=H.full||o.full;for(const k of['inv','paid','cases'])if(!H[k].length)H[k]=o[k];keep();fold();tell()}catch{}}
  fold();
  return{sync,useDb,open,has,get total(){return total},get left(){return todo},on:f=>subs.push(f),get B(){return B},get full(){return H.full},get busy(){return busy},get count(){return count},get err(){return err},get at(){return H.at},get inv(){return H.inv},get paid(){return H.paid},get cases(){return H.cases},get news(){return news},clearNews(){news=[];tell()},wipe(){H=blank();ids.clear();ready.clear();total=todo=0;ls.del('history');fold();tell()}}})();
// Won or lost? A refund case counts as lost until you switch it on.
const winning=ref=>ref in set.win?set.win[ref]:WIN.includes(ref);
const invoiced=m=>Data.inv.find(x=>x.m===m),lostCases=m=>invoiced(m)?[]:Data.cases.filter(ref=>{const b=Data.B[ref];return b&&!b.c&&b.day.startsWith(m)&&!winning(ref)});
