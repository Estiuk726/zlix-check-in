// "Done": what you have taken care of goes away, on all your devices. A newer message from the same guest shows again.
// Kept like the check-ins, under one fixed date: per guest or notice, the time up to which it is done.
const Done=(()=>{
  const D='2000-01-01',upTo=k=>(Marks.of(D)[k]||{}).done||0;let bar=null,timer=0;
  const redraw=()=>{App.draw();Notes.draw()},hide=()=>{clearTimeout(timer);if(bar)bar.remove();bar=null};
  function mark(L){const old=L.map(([k])=>[k,upTo(k)||null]);for(const[k,at]of L)Marks.set(D,k,{done:at});redraw();hide();
    bar=el('div',{className:'toast',role:'status'},el('span',{},L.length>1?L.length+' marked done':'Marked done'),btn(()=>{hide();for(const[k,at]of old)Marks.set(D,k,{done:at});redraw()},{},'Undo'));
    ($('notes').open?$('notes'):document.body).append(bar);timer=setTimeout(hide,6e3)}
  $('notes').addEventListener('close',hide);
  return{mark,is:(k,at)=>at<=upTo(k)}})();
