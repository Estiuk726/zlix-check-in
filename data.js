// Every booking ever, worked out from the emails.
const Data=(()=>{
  let B={},by={},v=0;
  function fold(){if(v===Store.ver)return;v=Store.ver;by=GYG.group(Store.list('ev'));const N={};
    for(const ref in by){const E=by[ref],b=E.find(e=>e.kind==='book'),x=E.find(e=>e.kind==='cancel');if(!b||!b.day||!b.n)continue;
      const g=N[ref]={day:b.day,time:b.time,price:b.price||0,n:b.n,tr:b.transport||0,at:b.at,cat:0,c:false,t:tour(b.tour).short,name:b.name,phone:b.phone};
      for(const e of E)if(e.kind==='change'&&e.day){g.day=e.day;g.time=e.time;if(e.n&&e.n!==g.n){g.tr=g.tr===g.n?e.n:Math.min(g.tr,e.n);g.price=g.price/g.n*e.n;g.n=e.n}}
      if(x){g.c=true;g.cat=x.at}}
    B=N}
  return{day:d=>{fold();return GYG.day(by,d)},has:()=>Store.full,get B(){fold();return B},get inv(){return Store.list('inv')},get paid(){return Store.list('paid')},get full(){return Store.full},get left(){return Store.left},get total(){return Store.total}}})();
const invoiced=m=>Data.inv.find(x=>x.m===m);
