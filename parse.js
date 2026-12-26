// Turns GetYourGuide supplier emails into one day's guest list.
const GYG=(()=>{
  const MON='January February March April May June July August September October November December'.split(' ');
  const DT=/([A-Z][a-z]+) (\d{1,2}), (\d{4})(?:,| at)? (\d{1,2}):(\d{2})\s*([AP]M)/g;
  const p2=n=>String(n).padStart(2,'0');
  const dates=s=>[...s.matchAll(DT)].map(m=>({day:m[3]+'-'+p2(MON.indexOf(m[1])+1)+'-'+p2(m[2]),time:p2(m[4]%12+(m[6]==='PM'?12:0))+':'+m[5]}));
  function one(m){
    const sub=m.subject||'',ref=(sub.match(/GYG[A-Z0-9]{6,}/)||[])[0];if(!ref)return null;
    const kind=/cancel/i.test(sub)?'cancel':/detail change/i.test(sub)?'change':/booking/i.test(sub)?'book':null;if(!kind)return null;
    const t=(m.plaintextBody||'').replace(/\]\(https?:[^)]*\)/g,']').replace(/\u00a0/g,' ');
    const line=k=>(t.match(new RegExp('\\|\\s*'+k+':?[\\s|]*([^|\\n]*)'))||[])[1]?.trim()||'';
    const at=Date.parse(m.date)||+m.internalDate||0,e={ref,kind,at,late:/^urgent/i.test(sub)};
    const ds=dates(line('Date'));Object.assign(e,ds[0]||{});
    if(kind==='cancel'){e.name=line('Name');return e}
    if(kind==='change'){e.from=ds[1];e.n=+(line('Number of participants').match(/\d+/)||[])[0]||0;return e}
    const parts=[...line('Number of participants').matchAll(/\*?(\d+)\s*x\*?\s*([^*]+)/g)].map(x=>({n:+x[1],l:x[2].replace(/\(Age[^)]*\)/,'').trim()}));
    const ppl=parts.filter(x=>!/^with/i.test(x.l)),ex=parts.filter(x=>/^with/i.test(x.l));
    e.n=ppl.reduce((s,x)=>s+x.n,0);e.party=ppl.map(x=>x.n+' '+x.l.toLowerCase()).join(', ');
    e.transport=ex.filter(x=>/^with\b.*transport/i.test(x.l)).reduce((s,x)=>s+x.n,0);
    e.extras=ex.filter(x=>!/transport/i.test(x.l)).map(x=>x.n+' × '+x.l);
    const c=line('Main customer');e.name=c.split(/\s+\S+@/)[0].trim();e.phone=(c.match(/Phone:\s*(\+?[\d ()-]{6,})/)||[])[1]?.trim()||'';e.lang=(c.match(/Language:\s*(.+)$/)||[])[1]||'';
    const pr=(m.plaintextBody||'').match(/Price\s*[|*]*\s*€\s*([\d.,]+)/),lk=(m.plaintextBody||'').match(/\[Open booking\]\((https:\/\/[^)\s]+)\)/);
    e.price=pr?+pr[1].replace(/,/g,''):null;e.link=lk?lk[1]:'';e.email=(c.match(/\S+@reply\.getyourguide\.com/)||[])[0]||'';e.tourLang=line('Tour language').replace(/\*/g,'').trim();
    const tour=(t.match(/\|\s*\|\s*([^|\n]+?)\s*\|\s*\n+\s*\|\s*\|\s*Reference number/)||[])[1]||'Tour',h=(tour.length-1)/2;
    e.tour=tour.slice(0,h)===tour.slice(h+1)?tour.slice(0,h):tour;
    return e}
  const group=ms=>{const by={},seen=new Set();for(const m of ms){if(seen.has(m.id))continue;seen.add(m.id);const e=one(m);if(e)(by[e.ref]=by[e.ref]||[]).push(e)}for(const r in by)by[r].sort((a,b)=>a.at-b.at);return by};
  const missing=(ms,d)=>{const by=group(ms);return Object.keys(by).filter(r=>!by[r].some(e=>e.kind==='book')&&by[r].some(e=>e.kind==='change'&&e.day===d))};
  function build(ms,d){const by=group(ms),guests=[],gone=[],bad=[];
    for(const ref in by){const E=by[ref],b=E.find(e=>e.kind==='book'),chg=E.filter(e=>e.kind==='change'),c=chg[chg.length-1],x=E.find(e=>e.kind==='cancel');
      if(x){gone.push({ref,name:x.name||b?.name||ref,why:'cancelled'});continue}
      if(!b||!b.day||!b.name||!b.n){if(!b||!b.day||b.day===d)if(!c||c.day===d)bad.push(ref);continue}
      const g={...b};
      if(c&&c.day){g.day=c.day;g.time=c.time;g.moved=true;if(c.n&&c.n!==b.n){g.n=c.n;g.party=c.n+(c.n===1?' person':' people');g.transport=null}}
      if(g.day!==d){if(b.day===d||c)gone.push({ref,name:b.name,why:'moved to '+g.day});continue}
      guests.push(g)}
    return{guests,gone,bad}}
  return{one,build,missing,MON}})();
if(typeof module!=='undefined')module.exports=GYG;
