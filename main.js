// Switching pages, refreshing and staying up to date.
const App={
  view:'check',
  show(v){this.view=v;document.body.dataset.view=v;document.querySelectorAll('[data-view-go]').forEach(b=>b.dataset.viewGo===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));scrollTo(0,0);try{history.replaceState(null,'','#'+v)}catch{}if(v==='check')Checkin.draw();else this.money();if(v==='check')Checkin.centre();if(v==='month')Monthly.centre()},
  money(){if(this.view==='month')Monthly.draw();if(this.view==='all')AllTime.draw()},
  status(){const b=Checkin.busy||Data.busy,at=Math.max(Checkin.at,Data.at);$('go').disabled=Checkin.busy||Data.busy&&Data.full;$('gt').textContent=b?'Checking':'Refresh';$('when').textContent=b?(Data.busy&&!Data.full&&Data.total?Math.round((Data.total-Data.left)/Data.total*100)+'% loaded':'Checking…'):!Source.signedIn()&&at?'Saved '+when(at)+'. Tap to update':at?'Checked '+when(at):'';$('out').hidden=Source.inClaude||!Source.signedIn()},
  news(){const L=Data.news;$('news').hidden=!L.length;$('nl').replaceChildren(...L.map(x=>el('li',{},el('span',{},x.x),el('b',{className:x.v<0?'down':'up'},r3(net(x.v))?(x.v<0?'▼ ':'▲ ')+ft(net(x.v)):''))))},
  enter(){Source.signIn().then(()=>App.refresh(),e=>{Checkin.load();App.status()})},
  refresh(){if(!Source.signedIn())return Source.clientId()?App.enter():App.show('check');Checkin.load();Data.sync()}};
document.querySelectorAll('[data-view-go]').forEach(b=>b.onclick=()=>App.show(b.dataset.viewGo));
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{document.body.dataset.tab=b.dataset.go;document.querySelectorAll('[data-go]').forEach(x=>x.setAttribute('aria-pressed',x===b));scrollTo(0,0)});
$('go').onclick=()=>{App.refresh();sessionStorage.removeItem('tried');setTimeout(update,Source.signedIn()?0:15e3)};$('nx').onclick=()=>Data.clearNews();
$('out').onclick=()=>{Source.signOut();Checkin.clear();Data.wipe();App.show('check')};
let soon=0;Data.on(()=>{App.status();App.news();if(soon)return;soon=setTimeout(()=>{soon=0;App.view==='check'?Checkin.draw():App.money()},Data.busy&&!Data.full?1200:250)});
Checkin.start();App.show(['month','all'].includes(location.hash.slice(1))?location.hash.slice(1):'check');
const begin=()=>{if(Source.signedIn())Data.sync()};
if(Source.inClaude){claude.use('db').then(async d=>{Checkin.setDb(d);await Promise.race([Data.useDb(d),new Promise(o=>setTimeout(o,6000))]);begin()},()=>{Checkin.setDb(null);begin()})}
else{begin();if(Source.clientId())Source.loadGis().catch(()=>{})}
// While the page is open: messages and bookings every 45 seconds, money every 5 minutes, and at once when you come back to it
let last=Date.now();
setInterval(()=>{if(!document.hidden){Checkin.tick();if(!Source.signedIn())App.status();if(Date.now()-looked>6e5)update();if(Date.now()-last>3e5&&Source.signedIn()){last=Date.now();Data.sync()}}},45e3);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-Checkin.at>3e4)Checkin.tick()});
// A newer version online? Load it. Checked when the page opens and when you come back to it.
const VERSION=(document.querySelector('meta[name=version]')||{}).content;
let looked=0;
async function update(){if(Source.inClaude||!VERSION)return;looked=Date.now();try{const t=await(await fetch('index.html',{cache:'no-store'})).text(),v=(t.match(/name="version" content="(\w+)"/)||[])[1];
  if(v&&v!==VERSION&&sessionStorage.getItem('tried')!==v&&!document.querySelector('dialog[open]')&&!/^(INPUT|SELECT)$/.test(document.activeElement.tagName)){sessionStorage.setItem('tried',v);location.reload()}}catch{}}
update();document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});
