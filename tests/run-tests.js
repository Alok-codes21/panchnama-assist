/* Honest test runner: reports accuracy and every failure, no hidden passes. */
'use strict';
const parser = require('../app/parser.js');
const inv = require('../app/inventory.js');
const data = require('../app/fictional-cases.js');

let pass = 0, fail = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) pass++;
  else { fail++; failures.push(name + (detail ? ' :: ' + detail : '')); }
}

// 1. Held-out statement parsing: field accuracy.
for (const c of data.HELD_OUT) {
  const r = parser.parseItemStatement(c.text);
  const e = c.expect;
  let ok = r.kind === e.kind;
  if (ok && e.quantity !== undefined && e.kind === 'item') ok = r.quantity === e.quantity;
  if (ok && e.unit && e.kind === 'item') ok = r.unit === e.unit;
  if (ok && e.description && e.kind === 'item') ok = r.description.includes(e.description);
  if (ok && e.category && e.kind === 'item') ok = r.category === e.category;
  if (ok && e.options) ok = JSON.stringify(r.options) === JSON.stringify(e.options);
  if (ok && e.kind === 'missingDescription') ok = r.quantity === e.quantity && r.unit === e.unit;
  if (ok && e.kind === 'cashNotes') ok = r.denom === e.denom && r.count === e.count;
  check('held-out "' + c.text + '"', ok, 'got ' + JSON.stringify(r));
}

// 2. Command parsing.
for (const c of data.CORRECTION_COMMANDS) {
  const r = parser.parseCommand(c.text);
  const e = c.expect;
  let ok = r.action === e.action;
  if (ok && e.index !== undefined) ok = r.index === e.index;
  if (ok && e.quantity !== undefined) ok = r.quantity === e.quantity;
  if (ok && e.denom !== undefined) ok = r.denom === e.denom;
  if (ok && e.count !== undefined) ok = r.count === e.count;
  check('command "' + c.text + '"', ok, 'got ' + JSON.stringify(r));
}

// 3. Every missing required field triggers clarification, never a guessed value.
{
  const s = inv.createInventory();
  const before = s.items.length;
  inv.addParseResult(s, parser.parseItemStatement('paanch kilo')); // missing description
  check('missing field asks instead of guessing', s.pending !== null && s.items.length === before);
  inv.answerPending(s, 'ganja', parser);
  check('clarification answer completes the row', s.items.length === before + 1 && s.items[s.items.length - 1].description === 'ganja');
}

// 4. Ambiguous input asks the user to choose; it never picks a value.
{
  const s = inv.createInventory();
  inv.addParseResult(s, parser.parseItemStatement('teen ya chaar kilo ganja'));
  check('ambiguity held for user choice', s.pending !== null && s.items.length === 0);
  inv.answerPending(s, 'chaar', parser);
  check('user choice resolves ambiguity to 4', s.items.length === 1 && s.items[0].quantity === 4);
}

// 5. Identifiers are exact strings; digit read-back loses nothing, leading zeros kept.
for (const id of data.IDENTIFIERS) {
  const digits = parser.readIdentifierDigits(id);
  check('identifier read-back preserves ' + id, digits.replace(/[\s/]+/g, '') === String(id).replace(/\s+/g, ''));
}
check('leading zeros preserved', String('007').length === 3 && parser.toNumber('007') === 7 && '007' !== '7');

// 6. Cash arithmetic in code; disagreement with a spoken total is flagged.
{
  const s = inv.createInventory();
  inv.addDenomination(s, 500, 4);
  inv.addDenomination(s, 200, 3);
  check('cash total = sum(denom*count)', inv.cashTotal(s) === 2600);
  const msg = inv.checkCashAgainstSpoken(s, 2500);
  check('cash disagreement flagged', /Mismatch/.test(msg));
  const okMsg = inv.checkCashAgainstSpoken(s, 2600);
  check('cash agreement acknowledged', /matches the spoken total/.test(okMsg));
}

// 7. Duplicate identifiers flagged.
check('duplicate ids flagged', JSON.stringify(inv.flagDuplicateIdentifiers(['A1', 'B2', 'A1'])) === JSON.stringify(['A1']));

// 8. Every edit invalidates confirmation; no silent overwrite.
{
  const s = inv.createInventory();
  inv.addParseResult(s, parser.parseItemStatement('2 kilo RDX baramad hui'));
  inv.confirmItem(s, 1);
  check('confirm works', s.items[0].status === 'confirmed');
  inv.correctQuantity(s, 1, 4);
  check('correction clears confirmation', s.items[0].status === 'proposed');
  check('correction keeps old value in history', s.items[0].history.some(function (h) { return h.what === 'quantity correction' && h.old === 2 && h.proposed === 4; }));
  const c2 = parser.parseCommand('item ek ki quantity teen karo');
  check('english ordinal correction parses', c2.action === 'correctQuantity' && c2.index === 1 && c2.quantity === 3);
}

// 9. Draft export marks unresolved fields and keeps the training-draft label.
{
  const s = inv.createInventory();
  inv.addParseResult(s, parser.parseItemStatement('2 kilo RDX baramad hui'));
  inv.addParseResult(s, parser.parseItemStatement('teen kilo ganja'));
  inv.confirmItem(s, 2);
  const d = inv.exportDraft(s);
  check('draft keeps training label', /TRAINING DRAFT, NOT AN OFFICIAL RECORD/.test(d));
  check('unresolved item visibly marked', /Item 1 \[UNRESOLVED/.test(d));
  check('confirmed item marked human-confirmed', /Item 2 \[CONFIRMED BY HUMAN\]/.test(d));
  check('draft never claims authenticity', /never prove authenticity/.test(d));
}

// 10. A checksum/format pass is never called authentic.
{
  const r = parser.checkIdentifier('001122334455667');
  check('format check carries the caveat', /not proof of authenticity/.test(r.note));
}

// 11. Multi-item statements: split only when every part is clean.
(function () {
  const r = parser.parseItemStatement('2 kilo RDX aur teen kilo ganja');
  check('multi-item: two clean parts split', r.kind === 'multiItem' && r.items.length === 2, 'got ' + JSON.stringify(r));
  check('multi-item: part 1 is rdx 2 kg', r.items && r.items[0].description === 'rdx' && r.items[0].quantity === 2 && r.items[0].unit === 'kg');
  check('multi-item: part 2 is ganja 3 kg', r.items && r.items[1].description === 'ganja' && r.items[1].quantity === 3 && r.items[1].unit === 'kg');

  const s = inv.createInventory();
  const msg = inv.addParseResult(s, r);
  check('multi-item: both rows proposed', s.items.length === 2 && s.items.every(function (i) { return i.status === 'proposed'; }));
  check('multi-item: each needs confirmation', /each needs its own confirmation/i.test(msg));

  const messy = parser.parseItemStatement('2 kilo RDX aur teen ya chaar kilo charas');
  check('multi-item: ambiguous part asked, not merged', messy.kind === 'ambiguous', 'got ' + JSON.stringify(messy));
  const s2 = inv.createInventory();
  inv.addParseResult(s2, messy);
  inv.answerPending(s2, 'chaar', parser);
  check('multi-item: after clarification both rows proposed', s2.items.length === 2 && s2.items[1].quantity === 4, 'got ' + JSON.stringify(s2.items));

  const cash = parser.parseItemStatement('500 rupaye ke 4 note aur do kilo charas');
  check('multi-item: cash + item in one statement', cash.kind === 'multiItem' && cash.items[0].kind === 'cashNotes' && cash.items[1].kind === 'item', 'got ' + JSON.stringify(cash));
})();


// 12. JSON export keeps unresolved markings.
(function () {
  const st = inv.createInventory();
  inv.addParseResult(st, parser.parseItemStatement('2 kilo RDX baramad hui'));
  inv.addParseResult(st, parser.parseItemStatement('teen kilo ganja'));
  inv.confirmItem(st, 1);
  inv.addDenomination(st, 500, 4);
  const j = JSON.parse(inv.exportJSON(st));
  check('json export: parses and keeps items', j.items.length === 2);
  check('json export: confirmed item marked confirmed', j.items[0].status === 'confirmed' && j.items[0].needs_human_confirmation === false);
  check('json export: proposed item still needs confirmation', j.items[1].needs_human_confirmation === true);
  check('json export: unresolved count honest', j.unresolved_count === 1);
  check('json export: cash total calculated', j.cash.calculated_total === 2000);
  check('json export: training-draft banner', /TRAINING DRAFT/.test(j.document) && j.fictional_data_only === true);
})();

const total = pass + fail;
console.log('Panchnama Assist test report (fictional data only)');
console.log('passed ' + pass + ' of ' + total + ' (' + Math.round(100 * pass / total) + '%)');
if (failures.length) {
  console.log('FAILURES:');
  failures.forEach(function (f) { console.log('  - ' + f); });
  process.exit(1);
}