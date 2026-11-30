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
for(const text of ['2 kilo RDX aur 3 ganja','2 kilo RDX 3 kilo','2 kilo RDX 3 kilo ganja extra 4','2 kilo RDX aur 200 ke 3x8 note','2 kilo ganja aur aur 3 kilo charas']){const r=P.parseItemStatement(text);assert.notEqual(r.kind,'multiItem',text);const inv=I.createInventory();I.addParseResult(inv,r);assert.equal(inv.items.length,0);assert.equal(inv.cashDenoms.length,0);count++;}
for(const text of ['200 ke 3 note 500 ke 2 note','200 ke 3 note 2 kilo ganja']){const r=P.parseItemStatement(text);assert.equal(r.kind,'multiItem');assert.equal(r.items.length,2);count++;}
let r=P.parseItemStatement('2 kilo RDX aur teen ya chaar kilo ganja');assert.equal(r.kind,'ambiguous');count++;
const inv=I.createInventory();I.addParseResult(inv,P.parseItemStatement('2 किलो आरडीएक्स और तीन या चार किलो गांजा'));I.answerPending(inv,'चार',P);assert.equal(inv.items.length,2);assert.equal(inv.items[1].quantity,4);count++;
console.log('Multi-item tests passed: '+count);
{const P2=require('../app/parser.js');const r=P2.parseItemStatement('ढाई किलो गोल्ड कि chain 5 किलो चांदी की बिस्कुट');assert.equal(r.kind,'multiItem');assert.equal(r.items[0].quantity,2.5);assert.equal(r.items[1].quantity,5);console.log('gold/silver Hindi multi test passed');}
{const P3=require('../app/parser.js');
const cases=[['2 kilo gaanja','ganja'],['teen kilo charaz','charas'],['ek pistaul','pistol'],['ek mobail','mobile']];
for(const [t,w] of cases){const r=P3.parseItemStatement(t);assert.equal(r.description,w,t);assert.equal(r.corrections.length,1,t);}
for(const t of ['2 kilo weed','do kilo sugar','3 kilo ganja']){const r=P3.parseItemStatement(t);assert.equal(r.corrections.length,0,t);}
const q=P3.parseItemStatement('2 kilo gaanja');assert.equal(q.quantity,2);
const v=[['2 gram brown sugar','narcotic'],['ek tamancha','weapon'],['ek bike','vehicle'],['ek aadhaar card','document'],['३ तोला सोना','valuable']];
for(const [t,c] of v){const r=P3.parseItemStatement(t);assert.equal(r.kind,'item',t);assert.equal(r.category,c,t);}
console.log('autocorrect and police vocabulary tests passed');}
{const P4=require('../app/parser.js');
let r=P4.parseItemStatement('abdul ke pass se 3.5 kilo rdx 5 kilo gold');
assert.equal(r.kind,'multiItem');assert.equal(r.items.length,2);assert.equal(r.items[0].person.name,'Abdul');assert.equal(r.items[0].person.verified,false);assert.equal(r.items[1].quantity,5);
r=P4.parseItemStatement('अब्दुल के पास से 3.5 किलो आरडीएक्स और 5 किलो सोना');assert.equal(r.items[1].person.name,'अब्दुल');
r=P4.parseItemStatement('ek kilo ganja ke pass se');assert.ok(!r.person);
console.log('person-link tests passed');}
{const P5=require('../app/parser.js');
let r=P5.parseItemStatement('Yaaa rahul ke mahile ki kan ki bari churai');
assert.equal(r.kind,'item');assert.equal(r.description,'earring');assert.equal(r.incident.accused,'Rahul');assert.equal(r.incident.assumedQuantity,true);
r=P5.parseItemStatement('rahul ne mahila ki do chain churai');assert.equal(r.quantity,2);assert.equal(r.incident.assumedQuantity,false);
r=P5.parseItemStatement('rahul ne mahila ka gold churai');assert.notEqual(r.kind,'item');
console.log('theft tests passed');}
{const P6=require('../app/parser.js');
let r=P6.parseItemStatement('abdul ke pass se 3 kilo ganja aur rahul ke pass se 2 kilo rdx');
assert.equal(r.kind,'multiItem');assert.equal(r.items[0].person.name,'Abdul');assert.equal(r.items[1].person.name,'Rahul');assert.equal(r.items[1].description,'rdx');
r=P6.parseItemStatement('abdul ke pass se 3 kilo ganja rahul ke pass se 2 kilo rdx');assert.notEqual(r.kind,'multiItem');
assert.equal(P6.parseItemStatement('ek sone ki chain aur do anguthi').kind,'multiItem');
console.log('multi-person tests passed');}
