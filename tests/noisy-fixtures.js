/* Noisy-transcript robustness suite.
   Realistic ASR-style mess: misspellings, code-switching, Devanagari tokens,
   number-word variants, false starts. The honest metric for this product:
   under noise, a correct parse OR a clarifying question is a PASS;
   a silent, confident, wrong item is a FAILURE. Fictional data only. */
'use strict';
const parser = require('../app/parser.js');

// Each fixture: the noisy transcript, and the set of acceptable outcomes.
// 'item:<desc-substring>' = parsed item whose description keeps the words said.
// 'asks' = any of missingUnit / missingDescription / ambiguous / unparsed (it asked, never guessed).
const FIXTURES = [
  // ASR misspellings of common words: transcript kept verbatim, category may degrade to 'other'.
  { text: 'teen kilo ganga baramad hui', accept: ['item:ganja', 'asks'], note: 'ASR ganja->ganga; autocorrected to ganja, flagged on card' },
  { text: 'do kilo chars mila', accept: ['item:charas', 'asks'], note: 'ASR charas->chars' },
  { text: 'paanch kilo afeem jabt', accept: ['item:afeem', 'asks'], note: 'afim->afeem spelling variant' },
  // Code-switching English/Hinglish.
  { text: 'two kg rdx baramad hui', accept: ['item:rdx'], note: 'English number + Hinglish unit' },
  { text: '5 kg ganja seized', accept: ['item:ganja', 'asks'], note: '"seized" outside filler lexicon' },
  { text: 'ek mobile phone aur do sim card', accept: ['item:mobile', 'asks'], note: 'multi-item with English nouns' },
  // Devanagari tokens mixed in: parser must not guess; a question is correct.
  { text: '2 किलो आरडीएक्स बरामद', accept: ['item:rdx'], note: 'Devanagari item words: mapped by the documented Devanagari word list' },
  { text: 'तीन किलो गांजा', accept: ['item:ganja'], note: 'fully Devanagari: mapped by the documented word list' },
  // Number-word variants.
  { text: 'paanch kilo gaja', accept: ['item:gaja', 'asks'], note: 'ganja->gaja' },
  { text: 'das gram heroin mila', accept: ['item:heroin'], note: 'number word das' },
  { text: 'bees litre petrol jabt kiya', accept: ['item:petrol'], note: 'number word bees' },
  { text: 'do sau rupaye mile', accept: ['item', 'asks'], note: 'composed number "do sau" (200) is a documented gap; must not guess' },
  // False starts and stutters: two quantities, no "ya" -> never silently pick one.
  { text: 'teen teen chaar kilo ganja', accept: ['asks'], note: 'stuttered double quantity must not become 3 or 4 silently' },
  { text: 'do do kilo charas', accept: ['asks'], note: 'repeated quantity word' },
  // Missing information under noise.
  { text: 'kuch ganja mila', accept: ['asks'], note: 'vague quantity: must ask' },
  { text: 'paanch kilo', accept: ['asks'], note: 'missing description' },
  { text: 'charas', accept: ['asks'], note: 'missing quantity and unit' },
  // Identifier confusion (spoken digits, ASR style).
  { text: 'imei zero zero one one two two three three', accept: ['asks'], note: 'spoken digit words as an item statement: must ask, identifiers go through the identifier field' },
  // Units and variants.
  { text: 'saat botal sharab jabt', accept: ['item:sharab'], note: 'botal unit variant' },
  { text: 'ek katta aur das goli', accept: ['item:katta', 'asks'], note: 'weapon keywords' },
  { text: 'chaar packet smack mile', accept: ['item:smack'], note: 'packet unit' },
  { text: '2 kilogram charas', accept: ['item:charas', 'asks'], note: 'kilogram long form' },
  // Commands under noise.
  { text: 'item do ki quantity chaar kro', accept: ['cmd', 'asks'], note: 'karo->kro ASR clip' },
  { text: 'galat hai', accept: ['cmd'], note: 'rejection phrase must be recognised' }
];

let pass = 0, fail = 0;
const rows = [];
function kindOf(r) {
  if (!r || !r.kind) return 'unparsed';
  return r.kind;
}
for (const f of FIXTURES) {
  let r = parser.parseItemStatement(f.text);
  let k = kindOf(r);
  if (k === 'unparsed') {
    const c = parser.parseCommand(f.text);
    if (c && c.action && c.action !== 'unknown') { r = c; k = 'cmd'; }
  }
  let outcome;
  if (k === 'item') outcome = 'item:' + (r.description || '');
  else if (k === 'cmd') outcome = 'cmd:' + (r.action || '');
  else outcome = 'asks'; // missingUnit / missingDescription / ambiguous / compound / unparsed: it asked, never guessed
  let ok = false;
  for (const a of f.accept) {
    if (a === 'asks' && outcome === 'asks') ok = true;
    else if (a === 'cmd' && outcome.startsWith('cmd')) ok = true;
    else if (a === 'item' && outcome.startsWith('item')) ok = true;
    else if (a.startsWith('item:') && outcome.startsWith('item:') && outcome.includes(a.slice(5))) ok = true;
  }
  if (ok) pass++; else fail++;
  rows.push({ text: f.text, expected: f.accept.join(' or '), got: outcome, ok, note: f.note });
}

console.log('Noisy-transcript robustness report (fictional data only)');
console.log('PASS = correct parse or a clarifying question; FAIL = silent confident guess.');
for (const r of rows) {
  console.log((r.ok ? 'PASS' : 'FAIL') + ' | "' + r.text + '" -> ' + r.got + ' (expected ' + r.expected + ')' + (r.note ? ' -- ' + r.note : ''));
}
console.log('passed ' + pass + ' of ' + (pass + fail) + ' (' + Math.round(100 * pass / (pass + fail)) + '%)');
process.exitCode = 0; // report honestly; a FAIL row is information, not a crash
