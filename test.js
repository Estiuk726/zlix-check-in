// Run with: node test.js  (made-up guests)
const G=require('./parse.js'),assert=require('assert');
const T='Budapest Highlights Walking Tour: Parliament to Buda Castle';
const book=(ref,date,parts,at)=>({id:ref+'b',subject:'Booking - S1 - '+ref,date:at,plaintextBody:`| | ${T} ${T} |\n\n| | Reference number *${ref}* |\n\n| | Date *${date}* |\n\n| | Number of participants ${parts} |\n\n| | Main customer Ann Example customer-x@reply.getyourguide.com Phone: +15550100 Language: English |`});
const a=book('GYGAAAAAA1','January 5, 2027, 10:00 AM','*2 x* Adults (Age 0 - 99) *2 x* with public transportation','2027-01-01T10:00Z');
const b=book('GYGBBBBBB2','January 5, 2027, 2:00 PM','*3 x* Adults (Age 0 - 99)','2027-01-01T11:00Z');
const move={id:'c',subject:'Booking detail change: - S1 - GYGBBBBBB2',date:'2027-01-02T10:00Z',plaintextBody:'| | Date New January 6, 2027 at 10:00 AM January 5, 2027 at 2:00 PM |\n\n| | Number of participants 3 |'};
const cancel={id:'d',subject:'A booking has been canceled - S1 - GYGAAAAAA1',date:'2027-01-03T10:00Z',plaintextBody:'| | Name: | Ann Example |\n\n| | Date: | January 5, 2027, 10:00 AM |'};
let r=G.build([a,b],'2027-01-05');
assert.deepStrictEqual(r.guests.map(g=>[g.time,g.n,g.transport,g.tour,g.name]),[['10:00',2,2,T,'Ann Example'],['14:00',3,0,T,'Ann Example']]);
r=G.build([a,b,move,cancel],'2027-01-05');assert.strictEqual(r.guests.length,0);assert.strictEqual(r.gone.length,2);
r=G.build([b,move],'2027-01-06');assert.strictEqual(r.guests[0].time,'10:00');
assert.deepStrictEqual(G.missing([move],'2027-01-06'),['GYGBBBBBB2']);
// Emails from before autumn 2026 have no comma after the year
assert.strictEqual(G.one(book('GYGCCCCCC3','January 5, 2027 1:00 PM','*1 x* Adult (Age 0 - 99)','2027-01-01T10:00Z')).time,'13:00');
assert.strictEqual(G.one({...a,plaintextBody:a.plaintextBody+'\n\n| | Tour language English (Live tour guide) |\n\n| | Price € 39.20 |\n\n[Open booking](https://example.com/b)'}).price,39.2);
console.log('All checks passed');
