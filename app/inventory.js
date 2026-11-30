/* Panchnama Assist - inventory state machine.
   Every row is proposed -> (unresolved while a question is open) -> confirmed.
   A human confirms only the displayed version. Any edit clears confirmation.
   Nothing is silently overwritten or deleted. Fictional training data only. */
(function (root) {
  'use strict';

  function createInventory() {
    return {
      label: 'TRAINING DRAFT, NOT AN OFFICIAL RECORD',
      items: [],          // { id, quantity, unit, description, category, transcript, status, history[] }
      pending: null,      // { parseResult, question } waiting on the user
      cashDenoms: [],     // { denom, count }
      log: []
    };
  }

  function say(inv, msg) { inv.log.push(msg); return msg; }

  // Add from a parser result. Only kind 'item' creates a proposed row.
  function addParseResult(inv, r) {
    if (r.kind === 'multiItem') {
      const msgs = r.items.map(function (sub) { return addParseResult(inv, sub); });
      return say(inv, r.items.length + ' entries from one statement. Each needs its own confirmation.');
    }
    if (r.kind === 'cashNotes') {
      inv.pending = null;
      return addDenomination(inv, r.denom, r.count);
    }
    if (r.kind === 'item') {
      const item = {
        id: inv.items.length + 1,
        quantity: r.quantity, unit: r.unit,
        description: r.description, category: r.category,
        transcript: r.transcript, corrections: r.corrections || [], person: r.person || null, incident: r.incident || null, status: 'proposed',
        history: [{ at: inv.log.length, what: 'created from speech', quantity: r.quantity, unit: r.unit, description: r.description }]
      };
      inv.items.push(item);
      return say(inv, 'Item ' + item.id + ' proposed: ' + describe(item) +
        '. Category "' + item.category + '" classifies the description, not the actual substance. Please confirm, or say "galat hai" to correct.');
    }
    inv.pending = { parseResult: r, question: r.question };
    return say(inv, r.question);
  }

  // Answer to a pending clarification (missing unit / description / ambiguity).
  function answerPending(inv, answerText, parser) {
    if (!inv.pending) return null;
    const p = inv.pending.parseResult;
    if (p.kind === 'ambiguous') {
      const n = parser.toNumber(parser.normalize(answerText).split(' ')[0]);
      if (n !== null && p.options.indexOf(n) !== -1) {
        inv.pending = null;
        const text = parser.normalize(p.transcript).replace(/(\S+)\s+(?:ya|or)\s+(\S+)/i, String(n));
        return addParseResult(inv, parser.parseItemStatement(text));
      }
      return say(inv, 'Please choose only: ' + p.options.join(' or ') + '.');
    }
    if (p.kind === 'missingUnit') {
      const unit = parser.UNITS[parser.normalize(answerText).split(' ')[0]];
      if (unit) {
        inv.pending = null;
        return addParseResult(inv, { kind: 'item', quantity: p.quantity, unit, description: p.description, category: p.category, corrections: p.corrections, transcript: p.transcript + ' | unit: ' + answerText });
      }
      return say(inv, p.question);
    }
    if (p.kind === 'missingDescription') {
      const desc = parser.normalize(answerText);
      if (desc) {
        inv.pending = null;
        return addParseResult(inv, { kind: 'item', quantity: p.quantity, unit: p.unit, description: desc, category: parser.suggestCategory(desc), transcript: p.transcript + ' | desc: ' + answerText });
      }
      return say(inv, p.question);
    }
    inv.pending = null;
    return addParseResult(inv, parser.parseItemStatement(answerText));
  }

  function describe(item) {
    return item.quantity + ' ' + item.unit + ' ' + item.description;
  }

  function getItem(inv, index) {
    if (index === null || index === undefined) return inv.items[inv.items.length - 1] || null;
    return inv.items[index - 1] || null;
  }

  function confirmItem(inv, index) {
    const item = getItem(inv, index);
    if (!item) return say(inv, 'Item not found.');
    item.status = 'confirmed';
    item.history.push({ at: inv.log.length, what: 'confirmed by human', snapshot: describe(item) });
    return say(inv, 'Item ' + item.id + ' confirmed: ' + describe(item) + '.');
  }

  function rejectItem(inv, index) {
    const item = getItem(inv, index);
    if (!item) return say(inv, 'Item not found.');
    item.status = 'proposed';
    item.history.push({ at: inv.log.length, what: 'human said galat hai; back to correction' });
    return say(inv, 'Item ' + item.id + ' sent back for correction. Please state the correct value.');
  }

  // A correction ALWAYS clears a prior confirmation and needs fresh confirmation.
  function correctQuantity(inv, index, newQty) {
    const item = getItem(inv, index);
    if (!item) return say(inv, 'Item ' + index + ' not found.');
    const was = item.status;
    item.history.push({ at: inv.log.length, what: 'quantity correction', old: item.quantity, proposed: newQty, clearedStatus: was });
    item.quantity = newQty;
    item.status = 'proposed'; // invalidates any earlier confirmation
    return say(inv, 'Item ' + item.id + ': quantity ' + item.history[item.history.length - 1].old +
      ' to ' + newQty + ' proposed.' + (was === 'confirmed' ? ' Previous confirmation cleared;' : '') + ' Please confirm again.');
  }

  function addDenomination(inv, denom, count) {
    inv.cashDenoms.push({ denom, count });
    const total = cashTotal(inv);
    return say(inv, count + ' notes x ' + denom + ' = ' + (denom * count) + '. Running cash total: ' + total + '.');
  }

  function cashTotal(inv) {
    return inv.cashDenoms.reduce(function (s, d) { return s + d.denom * d.count; }, 0);
  }

  // Flag disagreement between computed total and a spoken total.
  function checkCashAgainstSpoken(inv, spokenTotal) {
    const t = cashTotal(inv);
    if (t !== spokenTotal) {
      return say(inv, 'Mismatch: spoken total is ' + spokenTotal + ' but the calculated total is ' + t + '.');
    }
    return say(inv, 'Calculated cash total ' + t + ' matches the spoken total.');
  }

  function flagDuplicateIdentifiers(identifiers) {
    const seen = {}; const dups = [];
    identifiers.forEach(function (id) {
      const k = String(id);
      if (seen[k]) dups.push(k); else seen[k] = true;
    });
    return dups;
  }

  // Draft export: unresolved and proposed fields stay visibly marked.
  // Machine-readable export of the same draft state. Unresolved fields stay
  // marked here too; nothing is silently promoted.
  function exportJSON(inv) {
    return JSON.stringify({
      document: 'TRAINING DRAFT seizure inventory - NOT an official record',
      fictional_data_only: true,
      items: inv.items.map(function (item) {
        return {
          id: item.id, quantity: item.quantity, unit: item.unit,
          description: item.description, category: item.category,
          status: item.status,
          needs_human_confirmation: item.status !== 'confirmed',
          transcript: item.transcript
        };
      }),
      cash: {
        denominations: inv.cashDenoms,
        calculated_total: cashTotal(inv)
      },
      unresolved_count: inv.items.filter(function (i) { return i.status !== 'confirmed'; }).length
    }, null, 2);
  }

  function exportDraft(inv) {
    const lines = [
      inv.label,
      'Generated by a prototype using FICTIONAL training data.',
      'Format/checksum checks flag some entry errors; they never prove authenticity.',
      ''
    ];
    inv.items.forEach(function (item) {
      const mark = item.status === 'confirmed' ? '[CONFIRMED BY HUMAN]' : '[UNRESOLVED - ' + item.status.toUpperCase() + ', NEEDS HUMAN CONFIRMATION]';
      lines.push('Item ' + item.id + ' ' + mark + ': ' + describe(item) + ' | suggested category: ' + item.category + ' (classifies the words said, not the substance) | transcript: "' + item.transcript + '"');
    });
    if (inv.cashDenoms.length) {
      lines.push('');
      lines.push('Cash by denomination (system-calculated):');
      inv.cashDenoms.forEach(function (d) { lines.push('  ' + d.count + ' x ' + d.denom + ' = ' + (d.count * d.denom)); });
      lines.push('  TOTAL = ' + cashTotal(inv));
    }
    return lines.join('\n');
  }

  const api = {
    createInventory, addParseResult, answerPending, describe, getItem,
    confirmItem, rejectItem, correctQuantity,
    addDenomination, cashTotal, checkCashAgainstSpoken,
    flagDuplicateIdentifiers, exportDraft, exportJSON
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PanchnamaInventory = api;
})(typeof window !== 'undefined' ? window : globalThis);
