// Text everyone: write one text, then send it guest by guest from your own WhatsApp.
// WhatsApp lets a site open a chat with the text ready, but only you can press send.
const Blast=(()=>{
  const box=$('blast'),inp=$('blI');let S=ls.get('blast')||{},only='';const keep=()=>ls.set('blast',S);
  // One line per phone number, so a guest with two bookings gets one text
  const people=()=>{const seen=new Set();return Checkin.people().map(g=>({...g,ph:Checkin.digits(g),k:g.time+'|'+g.tour})).filter(g=>(!only||g.k===only)&&(!g.ph||!seen.has(g.ph)&&seen.add(g.ph)))};
  const first=g=>(g.name||'').trim().split(/\s+/)[0]||'there',href=g=>'https://wa.me/'+g.ph.replace(/^\+|^00/,'')+'?text='+encodeURIComponent(inp.value.trim().replace(/\[name\]/gi,first(g)));
  const link=(g,cls,...k)=>el('a',{className:cls,href:href(g),target:'_blank',rel:'noopener',onclick:()=>{setTimeout(()=>{S.done[g.ph]=1;keep();draw()},300)}},...k);
  function draw(){const text=inp.value.trim(),L=people(),can=L.filter(g=>g.ph),todo=can.filter(g=>!S.done[g.ph]),n=can.length-todo.length,all=Checkin.people(),T=[...new Map(all.map(g=>[g.time+'|'+g.tour,g])).entries()];
    $('blD').textContent=fmt(S.day,{weekday:'long',day:'numeric',month:'long'})+', '+many(L.length,'booking');
    $('blG').replaceChildren(...(T.length<2?[]:[['','All tours'],...T.map(([k,g])=>[k,g.time+' '+tour(g.tour).short])].map(([k,x])=>btn(()=>{only=k;draw()},{'aria-pressed':only===k},x))));
    $('blR').hidden=!n&&!inp.value;$('blR').textContent=n?'Start over':'Clear';
    $('blL').replaceChildren(...L.map(g=>{const y=g.ph&&S.done[g.ph];return el('li',{className:y?'y':''},el('i',{},y?ic('check'):null),el('div',{},el('b',{},g.name),el('span',{},g.ph?g.time+', '+ppl(g.n)+(y?', chat opened':''):'No phone number')),g.ph&&text?link(g,'',y?'Again':'Text'):null)}));
    const g=todo[0];$('blF').replaceChildren(!can.length?el('button',{className:'solid',disabled:true},'No phone numbers here'):!text?el('button',{className:'solid',disabled:true},'Write your text first'):g?link(g,'solid',ic('chat'),(n?'Next: ':'Start with ')+first(g)+' ('+(n+1)+' of '+can.length+')'):btn(()=>box.close(),{className:'solid ok'},ic('check'),'All '+can.length+' done'))}
  // A new text after everyone was reached starts a new round. Fixing a typo half way keeps the ticks.
  inp.oninput=()=>{S.text=inp.value;if(people().filter(g=>g.ph).every(g=>S.done[g.ph]))S.done={};keep();draw()};
  $('blN').onclick=()=>{inp.setRangeText('[name]',inp.selectionStart,inp.selectionEnd,'end');inp.focus();inp.oninput()};
  $('blR').onclick=()=>{if($('blR').textContent==='Clear'){inp.value=S.text='';inp.focus()}S.done={};keep();draw()};$('blX').onclick=()=>box.close();box.onclick=e=>{if(e.target===box)box.close()};
  $('blB').onclick=()=>{if(S.day!==Checkin.day)S={day:Checkin.day,text:S.text||'',done:{}};only='';inp.value=S.text||'';keep();draw();box.showModal();box.querySelector('.blb').scrollTop=0;box.focus()};
  return{clear(){S={};inp.value='';ls.set('blast',null);if(box.open)box.close()}}})();
