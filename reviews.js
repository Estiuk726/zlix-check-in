// The reviews page: the rating worked out from every review email, and what it takes to reach the target.
const Reviews=(()=>{
  const GOALS=[4.5,4.6,4.7,4.8,4.9,4.95];let goal=+ls.get('star')||4.9,only='',star=0,max=15;if(!GOALS.includes(goal))goal=4.9;
  // One review can be emailed twice. The newest email counts.
  let memo={};const list=()=>{if(memo.v!==Store.ver){const by={};for(const r of Store.list('rev'))if(!by[r.rid]||by[r.rid].at<r.at)by[r.rid]={...r,t:tour(r.tour).short};memo={v:Store.ver,L:Object.values(by).sort((a,b)=>b.at-a.at)}}return memo.L};
  const sum=L=>L.reduce((s,r)=>s+r.n,0),avg=L=>L.length?sum(L)/L.length:0,two=x=>(Math.floor(x*100+1e-6)/100).toFixed(2); // never rounded up
  // How many 5-star reviews in a row bring the average to the goal
  const need=(n,s,g)=>Math.max(0,Math.ceil((g*n-s)/(5-g)-1e-6)),name=g=>g===4.95?'4.95':g.toFixed(1);
  const stars=n=>el('span',{className:'st',role:'img','aria-label':many(n,'star')},Array.from({length:5},(_,i)=>{const e=ic('star');if(i<n)e.classList.add('y');return e}));
  const line=(a,b,c)=>el('li',{},el('span',{},a,c?el('small',{},c):null),el('b',{},b));
  function draw(){const all=list(),T=[...new Set(all.map(r=>r.t))].sort((a,b)=>all.filter(r=>r.t===b).length-all.filter(r=>r.t===a).length);if(!T.includes(only))only='';
    const L=all.filter(r=>!only||r.t===only),n=L.length,s=sum(L),a=avg(L),k=need(n,s,goal);
    $('rLoad').hidden=Store.full;if(!Store.full)$('rLoad').replaceChildren(el('b',{},'Reading your reviews'),el('p',{},'This happens only once. The numbers change until it is done.'),progress());
    $('rBody').hidden=!n;$('rS').textContent=n?'Since '+monthName(local(all[all.length-1].at).slice(0,7)):Store.full?'No reviews yet':'';
    $('rG').replaceChildren(...(T.length<2?[]:['',...T].map(t=>btn(()=>{only=t;star=0;max=15;draw()},{'aria-pressed':only===t},t||'All tours'))));if(!n)return;
    dots($('rAvg'),two(a));$('rAvgT').textContent=two(a)+' out of 5';$('rN').textContent=many(n,'review');
    const C=[5,4,3,2,1].map(x=>[x,L.filter(r=>r.n===x).length]),top=Math.max(...C.map(c=>c[1]));
    $('rBars').replaceChildren(...C.map(([x,c])=>btn(()=>{star=star===x?0:x;max=15;draw();if(star)$('rLT').scrollIntoView({block:'center',behavior:calm.matches?'auto':'smooth'})},{className:'rb','aria-pressed':star===x,disabled:!c,'aria-label':x+' stars, '+many(c,'review')},el('span',{},String(x),ic('star')),el('i',{},el('i',{style:'width:'+(c?Math.max(2,c/top*100):0)+'%'})),el('b',{},String(c)))));
    // Target
    const i=GOALS.indexOf(goal),to=j=>{goal=GOALS[j];ls.set('star',goal);draw()};
    $('rT').replaceChildren(btn(()=>to(i-1),{'aria-label':'Lower target',disabled:!i},ic('minus')),el('b',{},name(goal)),btn(()=>to(i+1),{'aria-label':'Higher target',disabled:i===GOALS.length-1},ic('plus')));
    dots($('rNeed'),String(k));$('rNeedB').classList.toggle('ok',!k);const room=Math.floor((s-goal*n)/(goal-4)+1e-6);
    $('rSay').textContent=k?(k===1?'more 5-star review':'more 5-star reviews in a row')+' to reach '+name(goal):'You have reached '+name(goal)+(room>0?', with room for '+many(room,'4-star review'):', keep it there with 5 stars');
    const R=L.filter(r=>r.at>Date.now()-30*DAY),ra=avg(R),slip=x=>Math.max(0,Math.round((goal-x)/(5-goal)));
    $('rFacts').replaceChildren(...[line('Last 30 days',R.length?two(ra):'None',R.length?many(R.length,'review')+(ra>=goal?', at your target':ra>a+.005?', better than your average':ra<a-.005?', below your average':', like your average'):''),
      k&&R.length?line('At this pace',k/R.length*30<11?'About '+many(Math.max(1,Math.round(k/R.length*30)),'day'):k/R.length*30<75?'About '+many(Math.round(k/R.length*30/7),'week'):'About '+many(Math.round(k/R.length),'month'),'If every new review has 5 stars'):null,
      line('Each 4-star review','+'+slip(4),'5-star reviews to make up for it'),line('Each 3-star review','+'+slip(3),'5-star reviews to make up for it')].filter(Boolean));
    const M={};for(const r of L)(M[local(r.at).slice(0,7)]=M[local(r.at).slice(0,7)]||[]).push(r);
    $('rMon').replaceChildren(...Object.keys(M).sort().reverse().map(m=>line(monthName(m),two(avg(M[m])),many(M[m].length,'review'))));
    // The reviews themselves: those with words first unless you picked a star
    const V=star?L.filter(r=>r.n===star):L.filter(r=>r.text);$('rLT').textContent=star?many(V.length,star+'-star review'):'What guests wrote';$('rAll').hidden=!star;
    $('rL').replaceChildren(...V.slice(0,max).map(r=>el('li',{},el('div',{},stars(r.n),el('small',{},fmt(local(r.at),{day:'numeric',month:'short'})+(only||T.length<2?'':', '+r.t))),el('p',{className:r.text?'':'dim'},r.text||'No comment written'))));
    $('rMore').hidden=V.length<=max}
  $('rMore').onclick=()=>{max+=30;draw()};$('rAll').onclick=()=>{star=0;max=15;draw()};
  return{draw,need}})();
