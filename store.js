// Everything the site knows, saved on this device. The server reads each email once; this only fetches what is new since last time.
const Store=(()=>{
  const S=CONFIG.server,subs=[],raw=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k)||'';v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{return''}};
  let session=raw('session'),book=ls.get('book')||{seq:0,rows:{}},st=ls.get('state')||{},notes=ls.get('notes')||[],busy='',err=null,ver=1,timer=0,again=false;
  for(const k of['history','mail','roster','inbox','slow','me','clientId','server'])raw(k,null); // from the older version
  const tell=()=>subs.forEach(f=>f());
  async function ask(path,body,key=session,base=S+'/'){let r;const stop=new AbortController,t=setTimeout(()=>stop.abort(),25e3);
    try{r=await fetch(base+path,{method:body?'POST':'GET',signal:stop.signal,headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)})}catch{throw{code:'net'}}finally{clearTimeout(t)}
    const j=await r.json().catch(()=>({}));if(r.ok)return j;if(r.status===401){if(key&&key===session){const out=j.error==='session';session='';raw('session',null);dispatchEvent(new CustomEvent('signedout',{detail:out}))}throw{code:'signin'}}throw{code:'net'}}
  // look: ask the server to check Gmail right now. Otherwise just collect what it already has. Returns how many new things came in.
  async function sync(look){if(!session)return 0;if(busy){if(look&&busy!=='look')again=true;return 0}busy=look?'look':'quiet';if(look)tell();let n=0;
    try{const first=!book.seq,key=session,j=await ask(look?'check':'sync',{after:book.seq});if(key!==session)return 0;
      const old=new Set(notes.map(x=>x.id));n=first?0:j.rows.length;for(const[id,k,e]of j.rows)book.rows[id]=[k,e];
      if(j.rows.length||j.seq!==book.seq){book.seq=j.seq;ls.set('book',book);ver++}if(j.notes){if(!first)n=j.notes.filter(x=>!old.has(x.id)).length;notes=j.notes;ls.set('notes',notes)}
      const seen={...j.seen};for(const k in st.seen||{})seen[k]=Math.max(seen[k]||0,st.seen[k]);st={listed:j.listed,left:j.left,total:j.total,checked:j.checked,seen};ls.set('state',st);err=j.late?'late':null;
      clearTimeout(timer);if(j.left||!j.listed)timer=setTimeout(()=>sync(!j.listed),j.listed?5e3:1500)
    }catch(e){err=(e&&e.code)||'net'}
    busy='';tell();if(again){again=false;return n+await sync(true)}return n}
  // Signing in: Google sends you back here with a one-time code that only this device can use
  const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const came=(location.hash.match(/^#login=([\w.-]+)$/)||[])[1];if(came)history.replaceState(null,'','#check');
  async function login(){const v=b64(crypto.getRandomValues(new Uint8Array(32)));raw('verifier',v);location.href=S+'/login?c='+b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))}
  async function arrive(){if(!came)return'';if(!came.startsWith('ok.'))return came;const v=raw('verifier');raw('verifier',null);if(!v)return'failed';
    try{const j=await ask('session',{code:came.slice(3),verifier:v},'');session=j.session;raw('session',session);return'in'}catch{return'failed'}}
  function wipe(){clearTimeout(timer);book={seq:0,rows:{}};st={};notes=[];err=null;ver++;try{for(const k of Object.keys(localStorage))if(/^(book|state|notes|seen|mq|mseq|mcost|marks-.*)$/.test(k))localStorage.removeItem(k)}catch{}}
  // Leaves only once the server knows, so this device is really signed out there too
  async function leave(){try{if(session)await ask('logout',{})}catch(e){if(e.code!=='signin')throw e}forget()}
  const forget=()=>{session='';raw('session',null);wipe();tell()};
  const of=k=>Object.entries(book.rows).filter(([,x])=>x[0]===k).map(([id,x])=>({...x[1],id}));
  let memo={};const list=k=>{if(memo.v!==ver)memo={v:ver};return memo[k]=memo[k]||of(k)};
  return{ask,sync,login,arrive,leave,forget,list,on:f=>subs.push(f),see(tab,at){st.seen={...st.seen,[tab]:at};ls.set('state',st);ask('seen',{tab,at}).catch(()=>{});tell()},seen:tab=>(st.seen||{})[tab]||(st.seen||{}).all||0,
    get arriving(){return!!came},get signedIn(){return!!session},get key(){return session},get notes(){return notes},get busy(){return busy==='look'},get err(){return err},get ver(){return ver},get at(){return st.checked||0},get left(){return st.left||0},get total(){return st.total||0},get full(){return!!st.listed&&!st.left},get empty(){return!book.seq}}})();
