// Where bookings come from: the Gmail connector inside Claude, or Google sign-in on the website.
const Source=(()=>{
  const inClaude=!!window.claude,FROM='from:do-not-reply@notification.getyourguide.com ',bodies=new Map();
  const pool=async(a,fn)=>{const out=[];let i=0;await Promise.all([0,1,2,3].map(async()=>{while(i<a.length){const k=i++;out[k]=await fn(a[k])}}));return out};
  const store=(s,k,v)=>{try{if(v===undefined)return s().getItem(k);v===null?s().removeItem(k):s().setItem(k,v)}catch{return null}};
  const L=()=>localStorage,S=()=>sessionStorage;
  // Inside Claude
  let mcp;
  const call=(tool,input,cache)=>mcp.callTool('Gmail',tool,input,{cache}).then(r=>typeof r.payload==='string'?JSON.parse(r.payload):r.payload||{});
  const claudeApi={
    async ready(){mcp=mcp||await claude.use('mcp');if(!mcp)throw{code:'none'}},
    async search(q,tok){const p=await call('search_threads',{query:q,pageSize:50,...(tok?{pageToken:tok}:{})},{staleTime:0});return{ids:(p.threads||[]).map(t=>t.id),next:p.nextPageToken}},
    async get(id,live){return(await call('get_thread',{threadId:id},live?{staleTime:0}:{staleTime:6048e5,gcTime:6048e5})).messages||[]}};
  // On the website
  const API='https://gmail.googleapis.com/gmail/v1/users/me/messages',SCOPE='https://www.googleapis.com/auth/gmail.readonly';
  let token=null;try{token=JSON.parse(store(S,'token')||'null')}catch{}
  const valid=()=>token&&token.until>Date.now()+3e4;
  async function g(url){if(!valid())throw{code:'signin'};const r=await fetch(url,{headers:{Authorization:'Bearer '+token.value}});
    if(r.status===401){token=null;store(S,'token',null);throw{code:'signin'}}
    if(r.status===403){const t=await r.text();throw{code:/rate|quota/i.test(t)?'busy':'denied'}}
    if(!r.ok)throw{code:'net'};return r.json()}
  const html=p=>p?p.mimeType==='text/html'&&p.body&&p.body.data?new TextDecoder().decode(Uint8Array.from(atob(p.body.data.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))):(p.parts||[]).map(html).find(Boolean)||'':'';
  const plain=p=>p?p.mimeType==='text/plain'&&p.body&&p.body.data?new TextDecoder().decode(Uint8Array.from(atob(p.body.data.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))):(p.parts||[]).map(plain).find(Boolean)||'':'';
  // Email HTML to the "| | Label value |" lines parse.js reads. The document is inert: nothing in it runs or loads.
  function lines(h){const doc=new DOMParser().parseFromString(h,'text/html');
    const text=n=>{let o='';for(const c of n.childNodes)o+=c.nodeType===3?c.data.replace(/[|*]/g,' '):c.nodeType!==1||/^(STYLE|SCRIPT|TITLE)$/.test(c.tagName)?'':c.tagName==='STRONG'?' *'+text(c).trim()+'* ':' '+text(c)+' ';return o.replace(/\s+/g,' ')};
    return[...doc.querySelectorAll('tr')].filter(r=>!r.querySelector('table')).map(r=>'| | '+[...r.cells].map(c=>text(c).trim()).filter(Boolean).join(' | ')+' |').join('\n\n')+[...doc.querySelectorAll('a[href^="https://"]')].filter(a=>/^\s*Open booking\s*$/.test(a.textContent)).slice(0,1).map(a=>'\n\n[Open booking]('+a.getAttribute('href').replace(/[()\s]/g,encodeURIComponent)+')').join('')}
  const googleApi={
    async ready(){if(!valid())throw{code:'signin'}},
    async search(q,tok){const p=await g(API+'?maxResults=100&q='+encodeURIComponent(q)+(tok?'&pageToken='+tok:''));return{ids:(p.messages||[]).map(m=>m.id),next:p.nextPageToken}},
    async get(id,live){const m=await g(API+'/'+id+'?format=full'),h=(m.payload.headers||[]).find(x=>/^subject$/i.test(x.name));
      return[{id:m.id,subject:h?h.value:'',internalDate:m.internalDate,snippet:m.snippet,plaintextBody:live?plain(m.payload)||m.snippet:lines(html(m.payload))}]}};
  const api=inClaude?claudeApi:googleApi;
  async function find(q){let ids=[],tok;for(let i=0;i<6;i++){const p=await api.search(FROM+q,tok);ids.push(...p.ids);tok=p.next;if(!tok)break}
    return(await pool(ids,async id=>{if(!bodies.has(id))bodies.set(id,await api.get(id));return bodies.get(id)})).flat()}
  async function day(d){await api.ready();
    const phrase=new Date(d+'T12:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
    const ms=await find('"'+phrase+'"');for(const ref of GYG.missing(ms,d))ms.push(...await find(ref));
    return GYG.build(ms,d)}
  // What guests wrote through GetYourGuide, oldest first, by booking reference
  async function messages(refs){const out={};if(!refs.length)return out;const Q='from:message@reply.getyourguide.com ('+refs.join(' OR ')+')',p=await api.search(Q);
    const ms=(await pool(p.ids.slice(0,40),id=>api.get(id,true))).flat(),seen=new Set();
    for(const m of ms){const ref=((m.snippet||'').match(/GYG[A-Z0-9]{6,}/)||(m.subject||'').match(/GYG[A-Z0-9]{6,}/)||[])[0],text=(m.plaintextBody||'').trim().slice(0,600);if(!refs.includes(ref)||!text||seen.has(m.id))continue;seen.add(m.id);(out[ref]=out[ref]||[]).push({at:Date.parse(m.date)||+m.internalDate||0,text})}
    for(const r in out)out[r].sort((a,b)=>a.at-b.at);return out}
  const clientId=()=>CONFIG.googleClientId||store(L,'clientId')||'';
  let gis;const loadGis=()=>gis||(gis=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>{gis=null;no({code:'net'})};document.head.append(s)}));
  const signIn=()=>loadGis().then(()=>new Promise((ok,no)=>google.accounts.oauth2.initTokenClient({client_id:clientId(),scope:SCOPE,prompt:'',
    callback:r=>{if(r.error||!google.accounts.oauth2.hasGrantedAllScopes(r,SCOPE))return no({code:'denied'});token={value:r.access_token,until:Date.now()+r.expires_in*1e3};store(S,'token',JSON.stringify(token));ok()},
    error_callback:e=>no({code:e.type==='popup_failed_to_open'?'popup':'closed'})}).requestAccessToken()));
  const signOut=()=>{if(token&&window.google)google.accounts.oauth2.revoke(token.value);token=null;bodies.clear();store(S,'token',null)};
  return{inClaude,day,messages,clientId,setClientId:v=>store(L,'clientId',v),loadGis,signIn,signOut,signedIn:()=>inClaude||valid(),lines}})();
