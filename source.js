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
    async search(q,tok){const p=await call('search_threads',{query:q,pageSize:50,...(tok?{pageToken:tok}:{})},{staleTime:0});return{ids:(p.threads||[]).map(t=>t.id),threads:(p.threads||[]).map(t=>({id:t.id,sig:t.id+':'+(t.messageCount||(t.messages||[]).length||1),msgs:t.messages||[]})),next:p.nextPageToken}},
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
    async search(q,tok){const p=await g(API+'?maxResults=100&q='+encodeURIComponent(q)+(tok?'&pageToken='+tok:''));const ids=(p.messages||[]).map(m=>m.id);return{ids,threads:ids.map(id=>({id,sig:id,msgs:null})),next:p.nextPageToken}},
    async get(id,live){const m=await g(API+'/'+id+'?format=full'),hd=k=>((m.payload.headers||[]).find(x=>x.name.toLowerCase()===k)||{}).value||'';
      return[{id:m.id,subject:hd('subject'),sender:hd('from'),internalDate:m.internalDate,snippet:m.snippet,plaintextBody:live?plain(m.payload)||m.snippet:lines(html(m.payload))}]}};
  const api=inClaude?claudeApi:googleApi;
  async function find(q){let ids=[],tok;for(let i=0;i<6;i++){const p=await api.search(FROM+q,tok);ids.push(...p.ids);tok=p.next;if(!tok)break}
    return(await pool(ids,async id=>{if(!bodies.has(id))bodies.set(id,await api.get(id));return bodies.get(id)})).flat()}
  async function day(d){await api.ready();
    const phrase=new Date(d+'T12:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
    const ms=await find('"'+phrase+'"');for(const ref of GYG.missing(ms,d))ms.push(...await find(ref));
    return GYG.build(ms,d)}
  // What guests wrote through GetYourGuide, oldest first. Emails already read are kept, so checking again is one quick search.
  const read=new Map(),MSG='from:message@reply.getyourguide.com ';
  async function texts(q){await api.ready();const p=await api.search(MSG+q),out=[];
    await pool(p.threads.slice(0,50),async t=>{if(!read.has(t.sig))read.set(t.sig,await api.get(t.id,true));out.push(...read.get(t.sig))});
    const seen=new Set();return out.flatMap(m=>{const ref=((m.snippet||'').match(/GYG[A-Z0-9]{6,}/)||(m.subject||'').match(/GYG[A-Z0-9]{6,}/)||[])[0],text=(m.plaintextBody||'').trim().slice(0,900),from=m.sender||'';
      if(!ref||!text||seen.has(m.id)||(from&&!/message@reply/.test(from)))return[];seen.add(m.id);
      const who=((m.addressDisplayNames||[]).find(a=>/message@reply/.test(a.emailAddress))||{}).displayName||from.replace(/<.*/,'').replace(/"/g,'');
      return[{id:m.id,ref,text,at:Date.parse(m.date)||+m.internalDate||0,who:who.replace(/ via GetYourGuide/i,'').trim(),urgent:/^urgent/i.test(m.subject||'')}]}).sort((a,b)=>a.at-b.at)}
  const messages=refs=>refs.length?texts('('+refs.join(' OR ')+')'):Promise.resolve([]),inbox=()=>texts('newer_than:4d');
  // Every booking, change and cancellation, newest first. Names and phone numbers are left out.
  const retry=async fn=>{for(let i=0;;i++)try{return await fn()}catch(e){if(i>3||/signin|denied|none|connected|reauth|consent|grant|approval/.test((e&&e.code)||''))throw e;await new Promise(o=>setTimeout(o,1500*2**i))}};
  async function history(known,skip,page){await api.ready();let tok;
    for(let i=0;i<60;i++){const p=await retry(()=>api.search(FROM+'(subject:booking OR subject:canceled OR subject:cancelled)',tok)),todo=p.threads.filter(t=>!known(t.sig));
      const ev=(await pool(todo,async t=>{const quick=t.msgs&&t.msgs.length===+t.sig.split(':')[1]&&t.msgs.map(m=>{const ref=((m.subject||'').match(/GYG[A-Z0-9]{6,}/)||[])[0];return!ref?[]:/cancel/i.test(m.subject)?[{ref,kind:'cancel',at:Date.parse(m.date)}]:/booking -|new booking/i.test(m.subject)&&skip(ref)?[]:null});
        return quick&&quick.every(Boolean)?quick.flat():(await retry(()=>api.get(t.id))).map(GYG.one).filter(Boolean)})).flat();
      tok=p.next;if(page(ev,todo.map(t=>t.sig),!tok,!todo.length)===false||!tok)return}}
  // Monthly invoices, payments and refund cases, from the emails' short previews
  async function money(){await api.ready();const f=async q=>{const p=await retry(()=>api.search(q));return p.threads.every(t=>t.msgs)?p.threads.flatMap(t=>t.msgs):(await pool(p.ids,id=>api.get(id))).flat()};
    const[a,b,c]=await Promise.all([f(FROM+'subject:"Your invoice is ready"'),f(FROM+'subject:"Your payment is confirmed"'),f('from:customer.care@getyourguide.com subject:"Refund request"')]);
    const eur=m=>+(((m.snippet||'').match(/Amount\s+([\d.,]+)\s*EUR/)||[])[1]||'').replace(/,/g,''),at=m=>Date.parse(m.date)||+m.internalDate;
    return{inv:a.flatMap(m=>{const x=(m.snippet||'').match(/Period\s+\d+\s+([A-Z][a-z]+)/),i=x?GYG.MON.indexOf(x[1]):-1,d=new Date(at(m));return eur(m)&&i>=0?[{m:(d.getUTCFullYear()-(i>d.getUTCMonth()?1:0))+'-'+String(i+1).padStart(2,'0'),eur:eur(m)}]:[]}),
      paid:b.filter(eur).map(m=>({at:at(m),eur:eur(m)})),cases:[...new Set(c.map(m=>((m.subject||'').match(/GYG[A-Z0-9]{6,}/)||[])[0]).filter(Boolean))]}}
  const clientId=()=>CONFIG.googleClientId||store(L,'clientId')||'';
  let gis;const loadGis=()=>gis||(gis=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>{gis=null;no({code:'net'})};document.head.append(s)}));
  const signIn=()=>loadGis().then(()=>new Promise((ok,no)=>google.accounts.oauth2.initTokenClient({client_id:clientId(),scope:SCOPE,prompt:'',
    callback:r=>{if(r.error||!google.accounts.oauth2.hasGrantedAllScopes(r,SCOPE))return no({code:'denied'});token={value:r.access_token,until:Date.now()+r.expires_in*1e3};store(S,'token',JSON.stringify(token));ok()},
    error_callback:e=>no({code:e.type==='popup_failed_to_open'?'popup':'closed'})}).requestAccessToken()));
  const signOut=()=>{if(token&&window.google)google.accounts.oauth2.revoke(token.value);token=null;bodies.clear();read.clear();store(S,'token',null)};
  return{inClaude,day,messages,inbox,history,money,clientId,setClientId:v=>store(L,'clientId',v),loadGis,signIn,signOut,signedIn:()=>inClaude||valid(),lines}})();
