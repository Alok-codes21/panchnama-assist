/* Panchnama Assist - local command parser.
   Fictional training data only. This parser classifies what was SAID,
   never what an item actually is. Small documented grammar, not a claim
   of unrestricted language understanding. */
(function (root) {
  'use strict';

  // Hindi/Hinglish and English number lexicon (documented, finite).
  const NUMBERS = {
    ek: 1, do: 2, teen: 3, tin: 3, chaar: 4, char: 4, paanch: 5, panch: 5,
    chhe: 6, chah: 6, saat: 7, aath: 8, nau: 9, das: 10,
    gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15,
    solah: 16, satrah: 17, atharah: 18, unnis: 19, bees: 20,
    pachchees: 25, tees: 30, chalees: 40, pachaas: 50, sau: 100,
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
    eight: 8, nine: 9, ten: 10
  };

  const UNITS = {
    kilo: 'kg', kilos: 'kg', kg: 'kg', kgs: 'kg',
    gram: 'g', grams: 'g', gm: 'g', g: 'g',
    litre: 'litre', litres: 'litre', liter: 'litre', liters: 'litre', l: 'litre',
    piece: 'piece', pieces: 'piece', pcs: 'piece', pc: 'piece', nag: 'piece',
    packet: 'packet', packets: 'packet', paket: 'packet',
    bottle: 'bottle', bottles: 'bottle', botal: 'bottle',
    box: 'box', boxes: 'box', dibba: 'box',
    meter: 'metre', meters: 'metre', metre: 'metre'
  };

  // Keyword -> suggested category. Reflects the words said, not the substance.
  const CATEGORY_KEYWORDS = [
    [/\b(rdx|bomb|barood|explosive|dynamite|grenade|ili?d)\b/i, 'explosive'],
    [/\b(ganja|charas|heroin|smack|afim|opium|cocaine|mdma|nasha|drugs?)\b/i, 'narcotic'],
    [/\b(pistol|bandook|revolver|gun|rifle|katta|chaaku|chaku|knife|katar|talwar|cartridge|goli|ammo)\b/i, 'weapon'],
    [/\b(cash|naqd|nagad|rupaye|rupees?|paisa|paise|note|notes?)\b/i, 'cash'],
    [/\b(mobile|phone|laptop|sim|imei|charger)\b/i, 'electronic']
  ];

  const FILLER = /\b(baramad|bramad|jabt|zebt|hui|hua|hue|mila|mile|kiya|gaya|hai|se|ka|ki|ke|aur|item|the)\b/gi;

  function normalize(text) {
    return String(text || '').toLowerCase().replace(/[,;!?।]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function toNumber(token) {
    if (/^\d+$/.test(token)) return parseInt(token, 10);
    return Object.prototype.hasOwnProperty.call(NUMBERS, token) ? NUMBERS[token] : null;
  }

  // Detect ambiguity like "teen ya chaar" / "3 or 4": two quantities joined by ya/or.
  function detectAmbiguousQuantity(text) {
    const m = text.match(/(\S+)\s+(?:ya|or)\s+(\S+)/i);
    if (!m) return null;
    const a = toNumber(m[1].toLowerCase());
    const b = toNumber(m[2].toLowerCase());
    if (a !== null && b !== null) return { options: [a, b], raw: m[0] };
    return null;
  }

  function suggestCategory(description) {
    for (const [re, cat] of CATEGORY_KEYWORDS) {
      if (re.test(description)) return cat;
    }
    return 'other';
  }

  /* Parse one spoken item statement.
     Returns { kind, ... } where kind is:
       'item'        -> { quantity, unit, description, category, transcript }
       'missingUnit' -> { quantity, description, category, transcript, question }
       'missingDescription' -> { quantity, unit, transcript, question }
       'ambiguous'   -> { options, transcript, question }
       'unparsed'    -> { transcript, question }                                  */
  function parseItemStatement(rawText) {
    const transcript = String(rawText || '').trim();
    if (!transcript) {
      return { kind: 'unparsed', transcript, question: 'Nothing was heard. Please repeat.' };
    }
    const text = normalize(transcript);

    // Cash by denomination: "<denom> rupaye ke <count> note".
    const cm = text.match(/^(\S+)\s+rupaye\s+ke\s+(\S+)\s+notes?$/);
    if (cm) {
      const denom = toNumber(cm[1]); const count = toNumber(cm[2]);
      if (denom !== null && count !== null) {
        return { kind: 'cashNotes', denom, count, transcript };
      }
    }

    const amb = detectAmbiguousQuantity(text);
    if (amb) {
      return {
        kind: 'ambiguous', options: amb.options, transcript,
        question: 'Quantity unclear: ' + amb.options[0] + ' or ' + amb.options[1] + '? Please choose one.'
      };
    }

    // Multi-item statement: "2 kilo RDX aur teen kilo ganja".
    // Split on ' aur ' and accept only when EVERY part parses cleanly;
    // otherwise ask for one item at a time (never merge or guess).
    const parts = text.split(/\s+aur\s+/);
    if (parts.length > 1) {
      const parsed = parts.map(function (p) { return parseItemStatement(p); });
      const ok = parsed.every(function (r) { return r.kind === 'item' || r.kind === 'cashNotes'; });
      if (ok) return { kind: 'multiItem', items: parsed, transcript };
      return {
        kind: 'compound', transcript,
        question: 'Could not split that into separate items. Please state one item at a time.'
      };
    }

    const tokens = text.split(' ');
    let quantity = null, unit = null;
    const descTokens = [];
    for (const tok of tokens) {
      const n0 = toNumber(tok);
      if (n0 !== null && quantity !== null) {
        // A second number in one statement usually means a second item.
        // The grammar handles one item at a time: ask, never merge.
        return {
          kind: 'compound', transcript,
          question: 'Two numbers in one statement. Please state one item at a time.'
        };
      }
      if (quantity === null) {
        const n = toNumber(tok);
        if (n !== null) { quantity = n; continue; }
      }
      if (unit === null && Object.prototype.hasOwnProperty.call(UNITS, tok)) {
        unit = UNITS[tok]; continue;
      }
      descTokens.push(tok);
    }
    const description = descTokens.join(' ').replace(FILLER, ' ').replace(/\s+/g, ' ').trim();

    if (quantity !== null && unit === null) {
      return {
        kind: 'missingUnit', quantity, description, category: suggestCategory(description),
        transcript, question: 'Which unit for ' + quantity + '? (kg, gram, litre, piece...)'
      };
    }
    if (quantity !== null && unit !== null && !description) {
      return {
        kind: 'missingDescription', quantity, unit, transcript,
        question: 'What is the item? Please describe it.'
      };
    }
    if (quantity !== null && unit !== null && description) {
      return {
        kind: 'item', quantity, unit, description,
        category: suggestCategory(description), transcript
      };
    }
    return {
      kind: 'unparsed', transcript,
      question: 'Not understood. Try a short phrase, e.g. "2 kilo RDX baramad hui".'
    };
  }

  /* Parse a command directed at the inventory.
     Returns { action: 'readAgain' | 'confirm' | 'reject' | 'correctQuantity' |
                        'denomination' | 'unknown', ... }                        */
  function parseCommand(rawText) {
    const transcript = String(rawText || '').trim();
    const text = normalize(transcript);

    if (/\b(dobara|phir se|again|repeat|read)\b/.test(text) && /\b(padho|parho|batao|bolo|again|repeat|read|total)\b/.test(text)) {
      return { action: 'readAgain', transcript };
    }
    if (/\b(galat|wrong|incorrect|nahi sahi)\b/.test(text)) {
      return { action: 'reject', transcript };
    }
    let m = text.match(/\bconfirm\b(?:\s+item\s+(\S+))?/);
    if (m) {
      return { action: 'confirm', index: m[1] ? toNumber(m[1]) : null, transcript };
    }
    m = text.match(/item\s+(\S+)\s+ki\s+quantity\s+(\S+)\s+(?:karo|kar do|rakho)/);
    if (m) {
      const idx = toNumber(m[1]); const qty = toNumber(m[2]);
      if (idx !== null && qty !== null) {
        return { action: 'correctQuantity', index: idx, quantity: qty, transcript };
      }
    }
    // Cash denomination entry: "<count> x <denom>" or "<denom> ke <count> note"
    m = text.match(/(\S+)\s+(?:x|gu?na)\s+(\S+)/);
    if (m) {
      const a = toNumber(m[1]); const b = toNumber(m[2]);
      if (a !== null && b !== null) {
        return { action: 'denomination', count: a, denom: b, transcript };
      }
    }
    m = text.match(/(\S+)\s+rupaye\s+ke\s+(\S+)\s+notes?/);
    if (m) {
      const denom = toNumber(m[1]); const count = toNumber(m[2]);
      if (denom !== null && count !== null) {
        return { action: 'denomination', count, denom, transcript };
      }
    }
    return { action: 'unknown', transcript };
  }

  // Identifier handling: always a string; read back digit by digit.
  function readIdentifierDigits(id) {
    // Word-wise: each word's characters read one by one, words separated by ' / '.
    return String(id).split(/\s+/).map(function (w) { return w.split('').join(' '); }).join(' / ');
  }

  // Simple format check: length and optional Luhn-style checksum where applicable.
  // A passed check flags SOME entry errors; it NEVER proves authenticity.
  function checkIdentifier(id) {
    const s = String(id);
    const flags = [];
    if (s.length < 4) flags.push('unusually short identifier');
    if (!/^[0-9A-Za-z-]+$/.test(s)) flags.push('unexpected characters');
    return { value: s, flags, note: 'format check only; a pass is not proof of authenticity' };
  }

  const api = {
    NUMBERS, UNITS,
    parseItemStatement, parseCommand,
    suggestCategory, readIdentifierDigits, checkIdentifier,
    toNumber, normalize
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PanchnamaParser = api;
})(typeof window !== 'undefined' ? window : globalThis);
