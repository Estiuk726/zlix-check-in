// Check-ins, tickets and notes. Saved on this device at once, then shared with your other devices.
const Marks=(()=>{
  const F=['here','tix','no','note','manual','cost','done'],days={};let q=ls.get('mq')||{},seq=ls.get('mseq'),cache=null,ver=0,busy=false,again=false,fail=false,timer=0;
  const of=d=>days[d]=days[d]||ls.get('marks-'+d)||{};
  const queue=(d,r,f,v,at)=>{q[d+','+r+','+f]=[d,r,f,v==null||v===false||v===''?null:v,at]};
  const put=(d,r,f,v)=>{cache=null;ver++;const D=of(d),m=D[r]=D[r]||{};if(v==null)delete m[f];else m[f]=v;if(!F.some(x=>m[x]!=null))delete D[r]};
  function set(d,ref,patch){const at=Date.now(),p=patch||Object.fromEntries(F.map(f=>[f,null]));for(const f in p){queue(d,ref,f,p[f],at);put(d,ref,f,q[d+','+ref+','+f][3])}ls.set('marks-'+d,of(d));ls.set('mq',q);clearTimeout(timer);timer=setTimeout(sync,120)}
  // Guide payments and other costs, from every day
  const costs=()=>{if(cache)return cache;cache=[];for(const k of Object.keys(localStorage)){const d=(k.match(/^marks-(\d{4}-\d\d-\d\d)$/)||[])[1];if(d){const D=of(d);for(const r in D)if(D[r].cost)cache.push({...D[r].cost,day:d,ref:r})}}return cache};
  // Tickets you bought for guests who still have to pay you back, from every day
  const owed=()=>{const L=[];for(const k of Object.keys(localStorage)){const d=(k.match(/^marks-(\d{4}-\d\d-\d\d)$/)||[])[1];if(d){const D=of(d);for(const r in D){const x=String(D[r].tix||'').split(':');if(x[0]==='owe')L.push({day:d,ref:r,n:+x[1]||1})}}}return L.sort((a,b)=>a.day.localeCompare(b.day))};
  // Marks made before sharing existed go up once
  function first(){for(const k of Object.keys(localStorage)){const d=(k.match(/^marks-(\d{4}-\d\d-\d\d)$/)||[])[1];if(!d)continue;const D=of(d);for(const r in D)for(const f of F)if(D[r][f])queue(d,r,f,D[r][f],D[r].at||1)}seq=0;ls.set('mq',q);ls.set('mseq',0)}
  async function sync(){if(!Store.signedIn)return;if(busy){again=true;return}busy=true;if(seq==null)first();else if(!ls.get('mcost'))seq=0;ls.set('mcost',1);const sent=Object.entries(q).slice(0,400),key=Store.key,was=fail;let hit=false;
    try{const j=await Store.ask('',{after:seq,now:Date.now(),put:sent.map(x=>x[1])},key,CONFIG.marks);if(key!==Store.key)return;
      for(const[k,v]of sent)if(q[k]===v)delete q[k];
      const D=new Set();for(const[d,r,f,v]of j.rows){if(q[d+','+r+','+f])continue;const old=JSON.stringify((of(d)[r]||{})[f]??null);if(old!==JSON.stringify(v)){put(d,r,f,v);D.add(d);if(d===Checkin.day||f==='cost'||f==='tix'||f==='done')hit=true}}
      D.forEach(d=>ls.set('marks-'+d,of(d)));seq=j.seq;ls.set('mseq',seq);ls.set('mq',q);fail=false;if(Object.keys(q).length)again=true}
    catch{fail=true}finally{busy=false}
    if(hit||fail!==was&&App.view==='check')App.draw();if(hit)Notes.draw();if(again){again=false;sync()}}
  // Everything sent? Used before signing out.
  async function flush(){for(let i=0;i<40&&(busy||Object.keys(q).length);i++){if(!busy)await sync();else await new Promise(o=>setTimeout(o,250));if(fail)break}if(Object.keys(q).length)throw{code:'net'}}
  return{of,set,sync,flush,costs,owed,get ver(){return ver},get waiting(){return fail&&Object.keys(q).length>0},clear(){clearTimeout(timer);q={};seq=null;cache=null;for(const d in days)delete days[d]}}})();
