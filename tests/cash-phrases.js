'use strict';
const assert = require('assert');
const P = require('../app/parser');
const I = require('../app/inventory');
let count = 0;
for (const [text, denom, notes] of [
 ['200 ke 3 note',200,3], ['do sau ke teen note',200,3], ['200 rupaye ke 3 note',200,3],
 ['२०० रुपये के तीन नोट',200,3], ['दो सौ के तीन नोट',200,3], ['₹200 ke 3 note',200,3],
 ['200 ₹ 3 note',200,3], ['₹ 200 ke teen note',200,3], ['200 के 3 नोट',200,3],
 ['paanch sau rupaye ke chaar note',500,4], ['पाँच सौ के चार नोट',500,4],
 ['dedh sau ke do note',150,2], ['ढाई सौ के दो नोट',250,2], ['3x200',200,3],
 ['3 × 200',200,3], ['4 guna 500',500,4], ['1,000 ke 2 note',1000,2], ['दो हजार के तीन नोट',2000,3]
]) {
 const a=P.parseItemStatement(text), b=P.parseCommand(text);
 assert.equal(a.kind,'cashNotes',text); assert.equal(a.denom,denom,text); assert.equal(a.count,notes,text);
 assert.equal(b.action,'denomination',text); assert.equal(b.denom,denom,text); assert.equal(b.count,notes,text);count++;
}
for (const text of ['200 के 348 में','200 ₹ 3x8 note','200 ke 3.5 note','200 ke 2.99999999999999999 note','200 ke 3.0 note','3,5 ke 2 note','200 ke 0 note','200 ke -3 note','200 ke teen ya chaar note','3x200 8 note','2 kilo RDX 3 kilo ganja','200 3 note','500 ke 3 note aur','200 ke 348 mein']) {
 const a=P.parseItemStatement(text), b=P.parseCommand(text);
 assert.notEqual(a.kind,'cashNotes',text); assert.notEqual(b.action,'denomination',text);count++;
}
for(const [text,n] of [['dedh kilo ganja',1.5],['ढाई किलो गांजा',2.5],['2.5 kilo ganja',2.5],['पांच सौ ग्राम गांजा',500]]) {
 const r=P.parseItemStatement(text);assert.equal(r.kind,'item',text);assert.equal(r.quantity,n,text);count++;
}
const inv=I.createInventory(); I.addParseResult(inv,P.parseItemStatement('200 के 348 में'));
assert(inv.pending);I.answerPending(inv,'200 ke 3 note',P);assert.equal(inv.cashDenoms.length,1);assert.equal(I.cashTotal(inv),600);assert.equal(inv.pending,null);count++;
I.addParseResult(inv,P.parseItemStatement('gibberish'));I.answerPending(inv,'2 kilo ganja',P);assert.equal(inv.items.length,1);count++;
console.log('Cash/quantity/retry tests passed: '+count);
