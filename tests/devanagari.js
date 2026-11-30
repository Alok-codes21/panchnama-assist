'use strict';
const P = require('../app/parser.js');
let pass = 0, fail = 0;
function ok(n, c, d) { if (c) pass++; else { fail++; console.log('FAIL', n, d || ''); } }
const one = (t) => P.parseItemStatement(t);
let r = one('2 किलो आरडीएक्स बरामद हुई'); ok('rdx', r.kind === 'item' && r.quantity === 2 && r.unit === 'kg' && r.category === 'explosive', JSON.stringify(r));
r = one('तीन किलो गांजा'); ok('ganja', r.kind === 'item' && r.quantity === 3 && r.category === 'narcotic', JSON.stringify(r));
r = one('२ किलो आरडीएक्स और तीन किलो गाँजा'); ok('multi', r.kind === 'multi' || (r.items && r.items.length === 2) || r.kind === 'items', JSON.stringify(r).slice(0, 200));
r = one('पंद्रह कट्टे बरामद हुए'); ok('katte counted as 15 pieces', r.kind === 'item' && r.quantity === 15 && r.unit === 'piece' && r.category === 'weapon', JSON.stringify(r));
r = one('तीन या चार किलो चरस'); ok('ambiguous', r.kind !== 'item' && /3|4/.test(JSON.stringify(r)), JSON.stringify(r));
r = one('500 रुपये के 4 नोट'); ok('cash', r.kind === 'cashNotes', JSON.stringify(r));
r = P.parseCommand('चार'); ok('cmd-unknown ok', r.action === 'unknown');
r = P.parseCommand('कन्फर्म आइटम एक'); ok('confirm', r.action === 'confirm' && r.index === 1, JSON.stringify(r));
r = one('3 kilo ganja'); ok('latin still works', r.kind === 'item' && r.quantity === 3);
console.log('devanagari tests: passed ' + pass + ' of ' + (pass + fail));
process.exit(fail ? 1 : 0);
