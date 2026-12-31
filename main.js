// Switching pages, refreshing and staying up to date.
const ORDER=['check','month','costs','all','rev'];
const App={
  view:'check',
  put(v){this.view=v;document.body.dataset.view=v;document.querySelectorAll('[data-view-go]').forEach(b=>b.dataset.viewGo===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));this.pill();scrollTo(0,0);if(this.drawn[v]!==this.key())this.draw();if(v==='check')Checkin.centre();if(v==='month')Monthly.centre();setTimeout(()=>{try{history.replaceState(null,'','#'+v)}catch{}})},
  // The white pill behind the chosen tab glides to it
  pill(){const b=document.querySelector('[aria-current=page]'),p=$('pill');if(b&&b.offsetWidth){p.style.width=b.offsetWidth+'px';p.style.transform='translateX('+b.offsetLeft+'px)';if(!p.dataset.on)requestAnimationFrame(()=>requestAnimationFrame(()=>p.dataset.on=1))}},
  // A page is only drawn again if something it shows has changed
  drawn:{},key(){return[Store.ver,Store.full,Store.left,Store.err,Marks.ver,finished(),clock().slice(0,13),Monthly.month,innerWidth,JSON.stringify(set)].join('|')},
  show(v){if(v===this.view)return scrollTo({top:0,behavior:calm.matches?'auto':'smooth'});this.put(v)},
  draw(){this.drawn[this.view]=this.key();if(this.view==='check')Checkin.draw();if(this.view==='month')Monthly.draw();if(this.view==='costs'){Monthly.draw();Costs.draw()}if(this.view==='all')AllTime.draw();if(this.view==='rev')Reviews.draw()},
  money(){this.draw()},
  status(){const lock=!Store.signedIn;document.body.toggleAttribute('data-locked',lock);$('login').hidden=!lock;Login.run(lock);if(lock)return;
    const old=Date.now()-Store.at>3e5,p=Store.total?(Store.total-Store.left)/Store.total:0;$('when').textContent=!Store.at?'Connecting':(old?'Last checked ':'Live, ')+hm(Store.at);$('when').dataset.s=old||Store.err==='net'?'old':'live';
    $('pg').hidden=Store.full;$('pg').style.setProperty('--p',Math.max(4,p*100)+'%')},
  // Refresh: ask Gmail now, and say what came of it
  async refresh(){const b=$('go');if(b.dataset.s==='busy')return;b.dataset.s='busy';$('gt').textContent='Checking';Marks.sync();const[n]=await Promise.all([Store.sync(true),new Promise(o=>setTimeout(o,500))]);if(!Store.signedIn){b.dataset.s='';return}
    b.dataset.s=Store.err?'bad':'ok';$('gt').textContent=Store.err?(Store.err==='late'?'Gmail is busy':'No connection'):n?n+' new':'Up to date';clearTimeout(this.t);this.t=setTimeout(()=>{b.dataset.s='';$('gt').textContent='Refresh'},2200);update()},
  // Sign out: first send what is still waiting, so no cost or check-in is lost
  async leave(){await Marks.flush();await Store.leave();this.forget()},
  forget(){Notes.off();Blast.clear();Guides.clear();Checkin.clear();Marks.clear();Store.forget()}};
// The login page: a dial for the hour of the day, in the same dots as the rest of the site
const Login=(()=>{let t=0;const N=49;
  function tick(){const c=clock(),h=+c.slice(11,13)+c.slice(14)/60;dots($('lt'),c.slice(11));$('ld').textContent=fmt(c.slice(0,10),{weekday:'long',day:'numeric',month:'long'})+', Budapest';$('lh').textContent=h<5||h>=18?'Good evening':h<12?'Good morning':'Good afternoon';
    if(!$('la').childElementCount)$('la').innerHTML=Array.from({length:N},(_,i)=>{const a=Math.PI*(1-i/(N-1));return'<circle cx="'+(150+134*Math.cos(a)).toFixed(1)+'" cy="'+(150-134*Math.sin(a)).toFixed(1)+'" r="3.7" style="--i:'+i+'"/>'}).join('')+'<circle id="lk" r="8.5"/>';
    const p=h/24,a=Math.PI*(1-p);[...$('la').children].slice(0,N).forEach((e,i)=>e.classList.toggle('y',i/(N-1)<=p));$('lk').setAttribute('cx',150+134*Math.cos(a));$('lk').setAttribute('cy',150-134*Math.sin(a))}
  return{run(on){if(on&&!t){tick();t=setInterval(tick,1e4)}else if(!on&&t){clearInterval(t);t=0}}}})();
const say=x=>{$('lsay').textContent=x;$('lsay').hidden=!x},go=(b,x)=>{$('lgo').disabled=b;$('lgo').textContent=x};
const WHY={denied:'Google sign-in was cancelled.',wrong:'That is a different Google account. Use the one that gets your GetYourGuide emails.',box:'Tick the box that lets this site read your Gmail, then try again.',gmail:'The Gmail API is off in your Google project. Turn it on, then try again.',secret:'Google didn’t accept the client secret. Check the one saved in Supabase.',failed:'Sign-in didn’t finish. Please try again.',notready:'The server isn’t set up yet.'};
$('lgo').onclick=()=>{go(true,'Opening Google');Store.login();setTimeout(()=>go(false,'Sign in with Google'),6e3)};
// Signed out from another device: also remove everything saved here
addEventListener('signedout',e=>{if(e.detail)App.forget();say(e.detail?'You were signed out. Sign in to open Zlix again.':'The connection to Gmail ended. Sign in to connect it again.')});
document.querySelectorAll('[data-view-go]').forEach(b=>b.onclick=()=>App.show(b.dataset.viewGo));addEventListener('resize',()=>App.pill());
$('go').onclick=()=>App.refresh();
// Redraw only when something really changed
const idle=window.requestIdleCallback||(f=>setTimeout(f,300));let warm=-1;const ready=()=>{if(Store.signedIn&&warm!==Store.ver){warm=Store.ver;idle(()=>Monthly.warm())}};
let drawn=0;Store.on(()=>{ready();App.status();Notes.draw();if(drawn!==Store.ver+(Store.full?'f':'')+Store.left+(Store.err||'')){drawn=Store.ver+(Store.full?'f':'')+Store.left+(Store.err||'');if(Store.signedIn)App.draw()}});
const openAt=location.hash;
async function begin(){if(Store.arriving){App.status();go(true,'Signing you in')}
  const r=await Store.arrive();go(false,'Sign in with Google');say(WHY[r]||'');const show=()=>{App.status();App.put(ORDER.includes(openAt.slice(1))?openAt.slice(1):'check');Notes.draw()};show();
  if(Store.signedIn){Notes.at(openAt);App.refresh()}Notes.start()}
begin();
// While the page is open, collect what is new every 20 seconds, and at once when you come back to it
// A tour that finishes while you look turns green by itself
const finished=()=>Object.values(Data.B).filter(b=>!b.c&&isDone(b)).length;let today=local(),ended=finished();
setInterval(()=>{if(document.hidden)return;Store.sync();App.status();const n=finished();if(local()!==today||n!==ended){today=local();ended=n;App.draw()}},2e4);
// Check-ins from your other devices, every 5 seconds while you look at the guest list
setInterval(()=>{if(!document.hidden&&(App.view==='check'||App.view==='costs'))Marks.sync()},5e3);addEventListener('online',()=>Marks.sync());
const VERSION=document.querySelector('meta[name=version]').content,opened=Date.now();let next=false,looked=0;
// A newer version online? Load it at a quiet moment: right after opening, or when you leave the page.
async function update(){if(Date.now()-looked<3e4)return;looked=Date.now();try{const t=await(await fetch('index.html',{cache:'no-store'})).text(),v=(t.match(/name="version" content="(\w+)"/)||[])[1];if(v&&v!==VERSION&&sessionStorage.getItem('tried')!==v){sessionStorage.setItem('tried',v);next=true;if(Date.now()-opened<5e3)location.reload()}}catch{}}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(next&&!document.querySelector('dialog[open]'))location.reload();return}Marks.sync();Store.sync(Date.now()-Store.at>9e4);update()});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});update();
