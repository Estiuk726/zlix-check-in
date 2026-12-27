// Where bookings come from: the Gmail connector inside Claude, or Google sign-in on the website.
const Source=(()=>{
  const inClaude=!!window.claude,FROM='from:do-not-reply@notification.getyourguide.com ',bodies=new Map();
  const pool=async(a,fn)=>{const out=[];let i=0;await Promise.all(Array(inClaude?4:10).fill(0).map(async()=>{while(i<a.length){const k=i++;out[k]=await fn(a[k])}}));return out};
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
  // The server keeps the Gmail connection. This device only holds a session key, and asks the server for a fresh hourly pass when it needs one.
  const SERVER=!inClaude&&CONFIG.server||'';let session=SERVER&&store(L,'session')||'',renewing=null;
  async function ask(path,body,key=session){let r;try{r=await fetch(SERVER+'/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)})}catch{throw{code:'net',again:1}}
    const j=await r.json().catch(()=>({}));if(r.ok)return j;if(r.status===401){if(key===session&&session){session='';token=null;store(L,'session',null);store(S,'token',null);dispatchEvent(new Event('signedout'))}throw{code:'signin'}}throw{code:'net',again:1}}
  const renew=fresh=>renewing||(renewing=ask('token',{fresh:!!fresh}).then(t=>{token=t;store(S,'token',JSON.stringify(t))}).finally(()=>{renewing=null}));
  // Google allows only so much Gmail reading per minute. Requests wait in two lines: what is on screen first, older emails after it.
  // It runs at full speed until Google says slow down, then keeps the background line inside the limit and leaves room for the check-in page.
  const hi=[],lo=[],spent=[];let live=0,pause=0,timer=0,slow=+(store(L,'slow')||0)>Date.now()-6048e5;
  const wait=ms=>new Promise(o=>setTimeout(o,ms));
  const used=()=>{const t=Date.now()-6e4;while(spent.length&&spent[0][0]<t)spent.shift();return spent.reduce((x,y)=>x+y[1],0)};
  const later=ms=>{clearTimeout(timer);timer=setTimeout(pump,ms)};
  function pump(){while(live<10){if(Date.now()<pause)return later(pause-Date.now()+20);
      let q=hi;if(!hi.length){if(!lo.length)return;if(slow&&used()+lo[0].cost>4800)return later(700);q=lo}
      const j=q.shift();live++;spent.push([Date.now(),j.cost]);run(j).finally(()=>{live--;pump()})}}
  async function run(j){try{
      if(!valid()){if(!session)throw{code:'signin'};await renew(j.stale)}let r;try{r=await fetch(j.url,{headers:{Authorization:'Bearer '+token.value}})}catch{throw{code:'net',again:1}}
      if(r.status===401){token=null;store(S,'token',null);if(session&&!j.stale){j.stale=1;throw{code:'net',again:1}}throw{code:'signin'}}
      if(r.status===429||r.status===403){const t=r.status===403?await r.text():'quota';if(!/rate_?limit|quota/i.test(t))throw{code:'denied'};slow=true;store(L,'slow',Date.now());pause=Math.max(pause,Date.now()+Math.min(20,3*2**j.n)*1e3);throw{code:'busy',again:1}}
      if(!r.ok)throw{code:'net',again:r.status>=500};j.ok(await r.json())}
    catch(e){if(e&&e.again&&++j.n<(e.code==='busy'?9:4)){if(e.code==='net')await wait(600*j.n);(j.first?hi:lo).unshift(j)}else j.no(e&&e.code?e:{code:'net'})}}
  const g=(url,cost,first)=>new Promise((ok,no)=>{(first?hi:lo).push({url,cost,first,ok,no,n:0});pump()});
  const html=p=>p?p.mimeType==='text/html'&&p.body&&p.body.data?new TextDecoder().decode(Uint8Array.from(atob(p.body.data.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))):(p.parts||[]).map(html).find(Boolean)||'':'';
  const plain=p=>p?p.mimeType==='text/plain'&&p.body&&p.body.data?new TextDecoder().decode(Uint8Array.from(atob(p.body.data.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))):(p.parts||[]).map(plain).find(Boolean)||'':'';
  // Email HTML to the "| | Label value |" lines parse.js reads. The document is inert: nothing in it runs or loads.
  function lines(h){const doc=new DOMParser().parseFromString(h,'text/html');
    const text=n=>{let o='';for(const c of n.childNodes)o+=c.nodeType===3?c.data.replace(/[|*]/g,' '):c.nodeType!==1||/^(STYLE|SCRIPT|TITLE)$/.test(c.tagName)?'':c.tagName==='STRONG'?' *'+text(c).trim()+'* ':' '+text(c)+' ';return o.replace(/\s+/g,' ')};
    return[...doc.querySelectorAll('tr')].filter(r=>!r.querySelector('table')).map(r=>'| | '+[...r.cells].map(c=>text(c).trim()).filter(Boolean).join(' | ')+' |').join('\n\n')+[...doc.querySelectorAll('a[href^="https://"]')].filter(a=>/^\s*Open booking\s*$/.test(a.textContent)).slice(0,1).map(a=>'\n\n[Open booking]('+a.getAttribute('href').replace(/[()\s]/g,encodeURIComponent)+')').join('')}
  const googleApi={
    async ready(){if(!valid()){if(!session)throw{code:'signin'};await renew()}},
    async search(q,tok,bg){const p=await g(API+'?maxResults=500&fields=messages/id,nextPageToken&q='+encodeURIComponent(q)+(tok?'&pageToken='+tok:''),5,!bg);const ids=(p.messages||[]).map(m=>m.id);return{ids,threads:ids.map(id=>({id,sig:id,msgs:null})),next:p.nextPageToken}},
    // Short: subject, sender and preview only, which costs a third of the full email
    async get(id,live,bg,brief){const m=await g(API+'/'+id+(brief?'?format=metadata&metadataHeaders=Subject&metadataHeaders=From':'?format=full'),brief?20:60,!bg),hd=k=>((m.payload.headers||[]).find(x=>x.name.toLowerCase()===k)||{}).value||'';
      return[{id:m.id,subject:hd('subject'),sender:hd('from'),internalDate:m.internalDate,snippet:m.snippet,plaintextBody:brief?'':live?plain(m.payload)||m.snippet:lines(html(m.payload))}]}};
  const api=inClaude?claudeApi:googleApi;
  const old=()=>{try{return JSON.parse(store(L,'mail')||'[]')}catch{return[]}};if(!inClaude)for(const m of old())bodies.set(m.id,[m]);
  const saveMail=()=>{if(!inClaude)store(L,'mail',JSON.stringify([...bodies.values()].flat().sort((a,b)=>b.internalDate-a.internalDate).slice(0,80)))};
  async function find(q){let ids=[],tok;for(let i=0;i<6;i++){const p=await api.search(FROM+q,tok);ids.push(...p.ids);tok=p.next;if(!tok)break}
    return(await pool(ids,async id=>{if(!bodies.has(id))bodies.set(id,await api.get(id));return bodies.get(id)})).flat()}
  async function day(d){await api.ready();
    const phrase=new Date(d+'T12:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
    const ms=await find('"'+phrase+'"');for(const ref of GYG.missing(ms,d))ms.push(...await find(ref));
    saveMail();return GYG.build(ms,d)}
  // What guests wrote through GetYourGuide, oldest first. Emails already read are kept, so checking again is one quick search.
  const read=new Map(),MSG='from:message@reply.getyourguide.com ';
  async function texts(q,known){await api.ready();const p=await api.search(MSG+q),out=[];if(!inClaude&&known)p.threads=p.threads.filter(t=>!known.has(t.id));
    await pool(p.threads.slice(0,50),async t=>{if(!read.has(t.sig))read.set(t.sig,await api.get(t.id,true));out.push(...read.get(t.sig))});
    const seen=new Set();return out.flatMap(m=>{const ref=((m.snippet||'').match(/GYG[A-Z0-9]{6,}/)||(m.subject||'').match(/GYG[A-Z0-9]{6,}/)||[])[0],text=(m.plaintextBody||'').trim().slice(0,900),from=m.sender||'';
      if(!ref||!text||seen.has(m.id)||(from&&!/message@reply/.test(from)))return[];seen.add(m.id);
      const who=((m.addressDisplayNames||[]).find(a=>/message@reply/.test(a.emailAddress))||{}).displayName||from.replace(/<.*/,'').replace(/"/g,'');
      return[{id:m.id,ref,text,at:Date.parse(m.date)||+m.internalDate||0,who:who.replace(/ via GetYourGuide/i,'').trim(),urgent:/^urgent/i.test(m.subject||'')}]}).sort((a,b)=>a.at-b.at)}
  const messages=(refs,known)=>refs.length?texts('('+refs.join(' OR ')+')',known):Promise.resolve([]),inbox=known=>texts('newer_than:3d',known);
  // Every booking, change and cancellation, newest first. Names and phone numbers are left out.
  const retry=async fn=>{for(let i=0;;i++)try{return await fn()}catch(e){if(i>3||/signin|denied|none|connected|reauth|consent|grant|approval/.test((e&&e.code)||''))throw e;await new Promise(o=>setTimeout(o,1500*2**i))}};
  async function history(known,skip,page){await api.ready();let tok;
    for(let i=0;i<60;i++){const p=await retry(()=>api.search(FROM+'(subject:booking OR subject:canceled OR subject:cancelled)',tok)),todo=p.threads.filter(t=>!known(t.sig));
      const ev=(await pool(todo,async t=>{const quick=t.msgs&&t.msgs.length===+t.sig.split(':')[1]&&t.msgs.map(m=>{const ref=((m.subject||'').match(/GYG[A-Z0-9]{6,}/)||[])[0];return!ref?[]:/cancel/i.test(m.subject)?[{ref,kind:'cancel',at:Date.parse(m.date)}]:/booking -|new booking/i.test(m.subject)&&skip(ref)?[]:null});
        return quick&&quick.every(Boolean)?quick.flat():(await retry(()=>api.get(t.id))).map(GYG.one).filter(Boolean)})).flat();
      tok=p.next;if(page(ev,todo.map(t=>t.sig),!tok,!todo.length)===false||!tok)return}}
  // The website's own way of reading the history: list first, which is cheap, then read emails in the order asked for
  const ALL='(subject:booking OR subject:canceled OR subject:cancelled)';
  async function list(q){await api.ready();const ids=[];let tok;for(let i=0;i<20;i++){const p=await api.search(FROM+q,tok);ids.push(...p.ids);tok=p.next;if(!tok)break}return ids}
  const lists=async()=>{const[all,gone]=await Promise.all([list(ALL),list('(subject:canceled OR subject:cancelled)')]);return{all,gone:new Set(gone)}};
  const monthIds=async m=>{const n=new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7),0)).getUTCDate(),D=Array.from({length:n},(_,i)=>'"'+GYG.MON[+m.slice(5,7)-1]+' '+(i+1)+', '+m.slice(0,4)+'"');return[...new Set((await Promise.all([D.slice(0,16),D.slice(16)].map(x=>list(ALL+' {'+x.join(' ')+'}')))).flat())]};
  const event=async(id,brief)=>GYG.one((bodies.get(id)||await api.get(id,false,true,brief))[0]);
  // Monthly invoices and payments, from the emails' short previews
  async function money(){await api.ready();const f=async q=>{const p=await retry(()=>api.search(q));return p.threads.every(t=>t.msgs)?p.threads.flatMap(t=>t.msgs):(await pool(p.ids,id=>api.get(id,false,false,true))).flat()};
    const[a,b]=await Promise.all([f(FROM+'subject:"Your invoice is ready"'),f(FROM+'subject:"Your payment is confirmed"')]);
    const eur=m=>+(((m.snippet||'').match(/Amount\s+([\d.,]+)\s*EUR/)||[])[1]||'').replace(/,/g,''),at=m=>Date.parse(m.date)||+m.internalDate;
    return{inv:a.flatMap(m=>{const x=(m.snippet||'').match(/Period\s+\d+\s+([A-Z][a-z]+)/),i=x?GYG.MON.indexOf(x[1]):-1,d=new Date(at(m));return eur(m)&&i>=0?[{m:(d.getUTCFullYear()-(i>d.getUTCMonth()?1:0))+'-'+String(i+1).padStart(2,'0'),eur:eur(m)}]:[]}),
      paid:b.filter(eur).map(m=>({at:at(m),eur:eur(m)}))}}
  const clientId=()=>CONFIG.googleClientId||store(L,'clientId')||'';
  let gis;const loadGis=()=>gis||(gis=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>{gis=null;no({code:'net'})};document.head.append(s)}));
  const signIn=()=>loadGis().then(()=>new Promise((ok,no)=>google.accounts.oauth2.initTokenClient({client_id:clientId(),scope:SCOPE,prompt:'',...(store(L,'me')?{login_hint:store(L,'me')}:{}),
    callback:r=>{if(r.error||!google.accounts.oauth2.hasGrantedAllScopes(r,SCOPE))return no({code:'denied'});token={value:r.access_token,until:Date.now()+r.expires_in*1e3};store(S,'token',JSON.stringify(token));ok();if(!store(L,'me'))g(API.replace('/messages','/profile'),5).then(p=>p.emailAddress&&store(L,'me',p.emailAddress),()=>{})},
    error_callback:e=>no({code:e.type==='popup_failed_to_open'?'popup':'closed'})}).requestAccessToken()));
  // Signing in through the server: Google sends you back here with a one-time code that only this device can use
  const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const came=(location.hash.match(/^#login=([\w.-]+)$/)||[])[1];if(came)window.history.replaceState(null,'','#check');
  async function login(){const v=b64(crypto.getRandomValues(new Uint8Array(32)));store(L,'verifier',v);location.href=SERVER+'/login?c='+b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))}
  async function arrive(){if(!came)return'';if(!came.startsWith('ok.'))return came;const v=store(L,'verifier');store(L,'verifier',null);if(!v)return'failed';
    try{const j=await ask('session',{code:came.slice(3),verifier:v},'');session=j.session;store(L,'session',session);store(S,'token',null);token=null;return'in'}catch{return'failed'}}
  // Is the server set up yet? Until it is, the site signs in the old way.
  let ready=store(L,'server')==='1';const status=async()=>{if(!SERVER)return false;if(!ready)try{ready=!!(await ask('status',null,'')).ready;if(ready)store(L,'server','1')}catch{}return ready};
  const signOut=()=>{if(session){ask('logout',{}).catch(()=>{});session='';store(L,'session',null);token=null}if(token&&window.google)google.accounts.oauth2.revoke(token.value);token=null;bodies.clear();read.clear();store(S,'token',null);store(L,'mail',null);store(L,'me',null);hi.length=lo.length=0};
  return{inClaude,day,messages,inbox,history,money,lists,monthIds,event,clientId,setClientId:v=>store(L,'clientId',v),loadGis,signIn,signOut,signedIn:()=>inClaude||!!session||!ready&&!!valid(),lines,ask,login,arrive,status,get server(){return ready},get kept(){return!!session},get key(){return session}}})();
