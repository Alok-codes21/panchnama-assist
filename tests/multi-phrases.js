'use strict';
const assert=require('assert'),P=require('../app/parser'),I=require('../app/inventory');let count=0;
for(const text of [
 '2 kilo RDX 3 kilo ganja 4 kilo charas 200 ke 3 note 500 ke 2 note',
 '2 kilo RDX aur 3 kilo ganja aur 4 kilo charas aur 200 ke 3 note aur 500 ke 2 note',
 '2 kg RDX and 3 kg ganja and 4 kg charas and 200 rupees ke 3 notes and 500 ke 2 notes',
 '२ किलो आरडीएक्स तीन किलो गांजा चार किलो चरस दो सौ के तीन नोट पाँच सौ के दो नोट',
 '2 kilo RDX,3 kilo ganja, 4 kilo charas, 200 ke 3 note, 500 ke 2 note',
 '2 kilo RDX; 3 kilo ganja\n4 kilo charas; 200 ke 3 note\n500 ke 2 note'
]){const r=P.parseItemStatement(text);assert.equal(r.kind,'multiItem',text);assert.equal(r.items.length,5,text);const inv=I.createInventory();I.addParseResult(inv,r);assert.equal(inv.items.length,3);assert(inv.items.every(x=>x.status==='proposed'));assert.equal(I.cashTotal(inv),1600);count++;}
for(const text of ['2 kilo RDX aur 3 ganja','2 kilo RDX 3 kilo','2 kilo RDX 3 kilo ganja extra 4','2 kilo RDX aur 200 ke 3x8 note','1 piece chain 10 gram sone ki','2 kilo ganja aur aur 3 kilo charas']){const r=P.parseItemStatement(text);assert.notEqual(r.kind,'multiItem',text);const inv=I.createInventory();I.addParseResult(inv,r);assert.equal(inv.items.length,0);assert.equal(inv.cashDenoms.length,0);count++;}
for(const text of ['200 ke 3 note 500 ke 2 note','200 ke 3 note 2 kilo ganja']){const r=P.parseItemStatement(text);assert.equal(r.kind,'multiItem');assert.equal(r.items.length,2);count++;}
let r=P.parseItemStatement('2 kilo RDX aur teen ya chaar kilo ganja');assert.equal(r.kind,'ambiguous');count++;
const inv=I.createInventory();I.addParseResult(inv,P.parseItemStatement('2 किलो आरडीएक्स और तीन या चार किलो गांजा'));I.answerPending(inv,'चार',P);assert.equal(inv.items.length,2);assert.equal(inv.items[1].quantity,4);count++;
console.log('Multi-item tests passed: '+count);
