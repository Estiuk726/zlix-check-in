// Shared helpers for every page
const $=i=>document.getElementById(i),TZ='Europe/Budapest',FEE=.3,DAY=864e5;
// Each tour's colour and short name. Add a line here for a new tour; unknown tours get a spare colour.
const TOURS=[
  {match:/christmas/i,color:'#ff7f8a',ring:'#ff4a5c',deep:'#a32636',short:'Christmas Markets',full:'Budapest: Pest Side Christmas Markets Guided Walking Tour'},
  {match:/bike/i,color:'#ffb25c',deep:'#935008',short:'E-Bike Tour',full:'Budapest: Complete E-Bike Tour of Buda & Pest Highlights'},
  {match:/highlights walk|parliament to buda/i,color:'#7aa7ff',deep:'#2454b8',short:'Highlights Walk',full:'Budapest Highlights Walking Tour: Parliament to Buda Castle'},
  {match:/food|tasting/i,color:'#ffd166',deep:'#7c5c00',short:'Food Tour'}];
const SPARE=[['#5fd6c8','#0d6b61'],['#d99bff','#6d2f96'],['#c8d66b','#5d680e']];
const tour=t=>{const x=TOURS.find(x=>x.match.test(t));if(x)return x;let h=0;for(const c of t)h=(h*31+c.charCodeAt(0))>>>0;const s=SPARE[h%SPARE.length];return{color:s[0],deep:s[1],short:t.replace(/^Budapest:\s*/,'').split(/\s+/).slice(0,3).join(' ')}};
const clock=(t=Date.now())=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(t).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute};
const local=t=>clock(t).slice(0,10),shift=(d,n)=>new Date(Date.parse(d+'T12:00Z')+n*DAY).toISOString().slice(0,10);
// A tour is done, and its money earned, 3 hours after it starts: 2 hours of tour and 1 spare
const TOUR_H=3;let cutM=0,cutT='';
const isDone=b=>{const m=Math.floor(Date.now()/6e4);if(m!==cutM){cutM=m;cutT=clock(Date.now()-TOUR_H*36e5)}return b.day+' '+b.time<=cutT};
const fmt=(d,o)=>new Date(d+'T12:00Z').toLocaleDateString('en-GB',{...o,timeZone:'UTC'}),monthName=(m,o={month:'long',year:'numeric'})=>fmt(m+'-15',o),daysIn=m=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7),0)).getUTCDate();
const moveMonth=(m,n)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7)-1+n,15)).toISOString().slice(0,7);
const when=t=>new Date(t).toLocaleString('en-GB',{timeZone:TZ,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).replace(' at ',', '),hm=t=>clock(t).slice(11);
const el=(t,p={},...k)=>{const e=document.createElement(t);for(const x in p)x.includes('-')?e.setAttribute(x,p[x]):e[x]=p[x];e.append(...k.flat().filter(x=>x!=null&&x!==''&&x!==false));return e};
const btn=(on,p,...k)=>el('button',{type:'button',onclick:on,...p},...k),ppl=n=>n+(n===1?' guest':' guests'),many=(n,w)=>n+' '+w+(n===1?'':'s');
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}},del(k){try{localStorage.removeItem(k)}catch{}}};
const ICON={copy:'M9 9h10v11H9zM5 15V4h10',check:'M5 12.5l4.5 4.5L19 7',bus:'M5 5h14v12H5zM5 11h14M8 17v2M16 17v2',chat:'M4 5h16v11H10l-4 4v-4H4z',call:'M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5L16 13l4 1.5v3a2 2 0 0 1-2 2A14.5 14.5 0 0 1 4.5 6a2 2 0 0 1 2-2z',more:'M5 12h.01M12 12h.01M19 12h.01',minus:'M6 12h12',plus:'M6 12h12M12 6v12',x:'M6 6l12 12M18 6L6 18',star:'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z',edit:'M5 19h4L19 9l-4-4L5 15z',card:'M4 7h16v11H4zM4 11h16',help:'M12 17.5v.01M9 9a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 2.2',user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0',cal:'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4'};
const ic=n=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(s.namespaceURI,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.setAttribute('class','ic');p.setAttribute('d',ICON[n]);if(n==='more')s.style.strokeWidth=4;s.append(p);return s};
const REG=new Intl.DisplayNames(['en'],{type:'region'});
// Country comes from the phone number, since GetYourGuide's emails don't give one
const phoneOf=p=>{try{const x=libphonenumber.parsePhoneNumberFromString(p||'');if(!x)return{};return{cc:x.country||'',country:x.country?REG.of(x.country):'',nice:x.formatInternational()}}catch{return{}}};
const flag=cc=>cc?String.fromCodePoint(...[...cc].map(c=>127397+c.charCodeAt(0))):'';

// Dot-matrix numbers, 5 by 7
const FONT={0:'01110100011001110101110011000101110',1:'00100011000010000100001000010001110',2:'01110100010000100010001000100011111',3:'11111000100010000010000011000101110',4:'00010001100101010010111110001000010',5:'11111100001111000001000011000101110',6:'00110010001000011110100011000101110',7:'11111000010001000100010000100001000',8:'01110100011000101110100011000101110',9:'01110100011000101111000010001001100','-':'00000000000000011111000000000000000',K:'10001100101010011000101001001010001',M:'10001110111010110101100011000110001','.':'0000001',':':'0010100',',':'000000000111'};
const dots=(e,t)=>{let x=0,o='';for(const c of t){const g=FONT[c],w=c==='.'||c===':'?1:c===','?2:5;if(c===','){o+='<circle cx="'+(x+1.5)+'" cy="6.5" r=".43"/><circle cx="'+(x+.7)+'" cy="7.5" r=".43"/>'}else for(let i=0;i<g.length;i++)if(g[i]==='1')o+='<circle cx="'+(x+i%w+.5)+'" cy="'+(Math.floor(i/w)+.5)+'" r=".43"/>';x+=w+1}e.setAttribute('viewBox','0 0 '+(x-1)+' 7');e.innerHTML=o};

const dm=(t,p={})=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('class','dm');s.setAttribute('aria-hidden','true');dots(s,String(t));return s};
// One ring per day. 20 guests fills it.
// A day's ring: 20 guests make it full. Parts are [guests, colour], drawn one after the other with a small gap.
const ring=(num,parts)=>{const C=2*Math.PI*21,sum=parts.reduce((s,p)=>s+p[0],0),k=C/Math.max(20,sum),many=parts.length>1;let at=0;const one=(from,len,color)=>'<circle cx="23" cy="23" r="21" fill="none" stroke="'+color+'" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="'+len.toFixed(2)+' '+C.toFixed(2)+'" transform="rotate('+(-90+from/C*360).toFixed(2)+' 23 23)"/>';
  return'<svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="21" fill="none" stroke="#25282e" stroke-width="2.6"/>'+parts.map(([n,color])=>{const from=at,len=n*k;at+=len;return many?one(from+3.2,Math.max(.1,len-6.4),color):one(from,len,color)}).join('')+'<text x="23" y="23" dominant-baseline="central">'+num+'</text></svg>'};
// The main walk is blue, and green once it is done. Any other tour keeps its own colour, so its days stand out.
const MAIN='Highlights Walk',ringColor=t=>tour(t).ring||tour(t).color;
const ringParts=(day,over)=>{const x=day||{};return Object.keys(x).sort((a,b)=>(b===MAIN)-(a===MAIN)).map(t=>[x[t],t===MAIN?'var(--'+(over?'up':'book')+')':ringColor(t)])};

// Money. Prices are in euro; GetYourGuide keeps 30%.
const RATE0=366.98,TAKA0=133.77,SET0={goal:1e6,rate:RATE0,taka:TAKA0,demand:1,extra:0,big:false};
const set={...SET0,...(ls.get('controls2')||{})},net=p=>p*(1-FEE)*set.rate,r3=n=>Math.round(n/1000)*1000;
const ft=n=>Math.abs(r3(n)).toLocaleString('en-US')+' Ft',tk=n=>'৳'+(Math.round(n/set.rate*set.taka/1000)*1000).toLocaleString('en-IN'),kk=n=>n>=1e6?(n/1e6).toFixed(n%1e6?2:0)+'M':Math.round(n/1e3)+'k',short=v=>r3(v)>=1e6?(Math.floor(r3(v)/1e4)/100).toFixed(2)+'M':r3(v)?Math.round(v/1e3)+'K':'0';
// Pages and days swap at once. Fading them would let the black background show through.
const calm=matchMedia('(prefers-reduced-motion:reduce)');
