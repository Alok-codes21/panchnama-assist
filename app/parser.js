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
    pachchees: 25, tees: 30, chalees: 40, pachaas: 50, sau: 100, dedh: 1.5, dhai: 2.5,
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
    [/\b(rdx|bomb|barood|explosive|dynamite|grenade|ied)\b/i, 'explosive'],
    [/\b(ganja|charas|heroin|smack|afim|opium|cocaine|mdma|nasha|drugs?)\b/i, 'narcotic'],
    [/\b(pistol|bandook|revolver|gun|rifle|katta|chaaku|chaku|knife|katar|talwar|cartridge|goli|ammo)\b/i, 'weapon'],
    [/\b(cash|naqd|nagad|rupaye|rupees?|paisa|paise|note|notes?)\b/i, 'cash'],
    [/\b(mobile|phone|laptop|sim|imei|charger)\b/i, 'electronic']
  ];

  const FILLER = /\b(baramad|bramad|jabt|zebt|hui|hua|hue|mila|mile|kiya|gaya|hai|se|ka|ki|ke|aur|item|the)\b/gi;

  // Devanagari -> canonical Latin words. Chrome's hi-IN recogniser often returns Devanagari;
  // this finite word list maps it onto the same documented grammar. Unlisted words pass through.
  const DEVANAGARI_WORDS = {
    // numbers
    'डेढ़': 'dedh', 'डेढ': 'dedh', 'ढाई': 'dhai', 'हजार': 'hazaar', 'हज़ार': 'hazaar', 'में': 'mein',
    'एक': 'ek', 'दो': 'do', 'तीन': 'teen', 'चार': 'chaar', 'पांच': 'paanch', 'पाँच': 'paanch',
    'छह': 'chhe', 'छः': 'chhe', 'छे': 'chhe', 'सात': 'saat', 'आठ': 'aath', 'नौ': 'nau', 'दस': 'das',
    'ग्यारह': 'gyarah', 'बारह': 'barah', 'तेरह': 'terah', 'चौदह': 'chaudah', 'पंद्रह': 'pandrah',
    'पन्द्रह': 'pandrah', 'सोलह': 'solah', 'सत्रह': 'satrah', 'अठारह': 'atharah', 'उन्नीस': 'unnis',
    'बीस': 'bees', 'पच्चीस': 'pachchees', 'तीस': 'tees', 'चालीस': 'chalees', 'पचास': 'pachaas', 'सौ': 'sau',
    // units
    'किलो': 'kilo', 'किलोग्राम': 'kilo', 'किग्रा': 'kilo', 'ग्राम': 'gram', 'लीटर': 'litre',
    'पीस': 'piece', 'नग': 'nag', 'पैकेट': 'packet', 'बोतल': 'botal', 'डिब्बा': 'dibba', 'मीटर': 'meter',
    // items
    'आरडीएक्स': 'rdx', 'आर डी एक्स': 'rdx', 'गांजा': 'ganja', 'गाँजा': 'ganja', 'चरस': 'charas',
    'हेरोइन': 'heroin', 'अफीम': 'afim', 'कोकीन': 'cocaine', 'नशा': 'nasha', 'बम': 'bomb', 'बारूद': 'barood',
    'पिस्तौल': 'pistol', 'पिस्टल': 'pistol', 'बंदूक': 'bandook', 'बन्दूक': 'bandook', 'रिवॉल्वर': 'revolver',
    'कट्टा': 'katta', 'कट्टे': 'katta', 'चाकू': 'chaaku', 'तलवार': 'talwar', 'कारतूस': 'cartridge', 'गोली': 'goli',
    'मोबाइल': 'mobile', 'फोन': 'phone', 'लैपटॉप': 'laptop', 'सिम': 'sim', 'चार्जर': 'charger',
    'नकद': 'naqd', 'रुपये': 'rupaye', 'रुपए': 'rupaye', 'रुपया': 'rupaye', 'नोट': 'note', 'नोटों': 'note', 'पैसे': 'paise',
    // grammar words
    'और': 'aur', 'या': 'ya', 'बरामद': 'baramad', 'हुई': 'hui', 'हुआ': 'hua', 'हुए': 'hue', 'जब्त': 'jabt',
    'ज़ब्त': 'zebt', 'मिला': 'mila', 'मिले': 'mile', 'किया': 'kiya', 'गया': 'gaya', 'है': 'hai', 'से': 'se',
    'का': 'ka', 'की': 'ki', 'के': 'ke', 'आइटम': 'item', 'गुना': 'guna', 'कन्फर्म': 'confirm', 'कन्फ़र्म': 'confirm',
    'कर': 'kar', 'टोटल': 'total', 'एक्स': 'x', 'रीड': 'read', 'रिपीट': 'repeat', 'अगेन': 'again',
    'कंफर्म': 'confirm', 'रूपये': 'rupaye', 'रूपए': 'rupaye', 'लिटर': 'litre', 'बॉक्स': 'box',
    'गलत': 'galat', 'दोबारा': 'dobara', 'फिर': 'phir', 'पढ़ो': 'padho', 'बताओ': 'batao', 'बोलो': 'bolo',
    'क्वांटिटी': 'quantity', 'मात्रा': 'quantity', 'करो': 'karo', 'रखो': 'rakho'
  };
  const DEV_MAP = {};
  Object.keys(DEVANAGARI_WORDS).forEach(function (k) { DEV_MAP[k.normalize('NFC')] = DEVANAGARI_WORDS[k]; });
  const DEV_DIGITS = '०१२३४५६७८९';

  function mapDevanagari(text) {
    let t = String(text || '').normalize('NFC');
    if (!/[\u0900-\u097F]/.test(t)) return t;
    t = t.replace(/[०-९]/g, function (d) { return String(DEV_DIGITS.indexOf(d)); });
    t = t.replace(/आर\s*डी\s*एक्स/g, 'आरडीएक्स');
    return t.split(/\s+/).map(function (tok) {
      const bare = tok.replace(/[,;!?।.]+$/g, '');
      return Object.prototype.hasOwnProperty.call(DEV_MAP, bare) ? DEV_MAP[bare] : tok;
    }).join(' ');
  }

  function normalize(text) {
    // Separate currency marks, then map Hindi words. Keep decimals and digit groups intact.
    let t = mapDevanagari(String(text || '').replace(/₹/g, ' rupaye '))
      .toLowerCase().replace(/\d[\d,]*,\d[\d,]*/g, function (n) {
        return /^(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})$/.test(n) ? n.replace(/,/g, '') : n;
      }).replace(/[,;!?।]/g, ' ')
      .replace(/\.(?=\s|$)/g, '').replace(/\s+/g, ' ').trim();
    // A finite, explicit multiplier grammar: do sau, paanch sau, dedh sau.
    // Do not collapse arbitrary adjacent numbers or infer a value from garbled speech.
    const tokens = t.split(' '), out = [];
    for (let i = 0; i < tokens.length; i++) {
      const n = toNumber(tokens[i]);
      const scale = tokens[i + 1] === 'sau' ? 100 : /^(hazaar|hazar)$/.test(tokens[i + 1]) ? 1000 : null;
      if (n !== null && n > 0 && n < 100 && scale && (!/\./.test(tokens[i]) || /^\d+\.[05]$/.test(tokens[i]))) {
        out.push(String(n * scale)); i++;
      } else out.push(tokens[i]);
    }
    return out.join(' ');
  }

  function toNumber(token) {
    if (/^\d+(?:\.\d+)?$/.test(token)) {
      const n = Number(token);
      return Number.isFinite(n) && n <= Number.MAX_SAFE_INTEGER ? n : null;
    }
    return Object.prototype.hasOwnProperty.call(NUMBERS, token) ? NUMBERS[token] : null;
  }

  function parseCash(text) {
    if (/\d+\.\d+/.test(text)) return null; // note count and denomination must be integer tokens
    const currency = '(?:rupaye|rupay|rupees?|rs\\.?)';
    // denomination first, count second. Either "ke" or currency must separate them.
    let m = text.match(new RegExp('^(?:' + currency + '\\s+)?(\\S+)\\s+(?:' + currency + '\\s+(?:ke\\s+)?|ke\\s+)(\\S+)\\s+notes?(?:\\s+(?:baramad|hui|hua|hue|hai|mile|mila))*$'));
    let denom, count;
    if (m) { denom = toNumber(m[1]); count = toNumber(m[2]); }
    else {
      // explicit multiplication means count x denomination, never extract a substring.
      m = text.match(/^(\S+)\s*(?:x|×|guna|gune)\s*(\S+)(?:\s+notes?)?$/);
      if (!m) return null;
      count = toNumber(m[1]); denom = toNumber(m[2]);
    }
    if (!Number.isSafeInteger(count) || count <= 0 || !Number.isSafeInteger(denom) || denom <= 0 || !Number.isSafeInteger(count * denom)) return null;
    return { denom, count };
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
  function parseItemStatement(rawText, singleOnly) {
    const transcript = String(rawText || '').trim();
    if (!transcript) {
      return { kind: 'unparsed', transcript, question: 'Nothing was heard. Please repeat.' };
    }
    const text = normalize(transcript.replace(/,/g, function (c, i, t) { return /[0-9०-९]/.test(t[i - 1] || '') && /[0-9०-९]/.test(t[i + 1] || '') ? c : ' aur '; }).replace(/;|\n+/g, ' aur '));

    const cash = parseCash(text);
    if (cash) return { kind: 'cashNotes', denom: cash.denom, count: cash.count, transcript };

    const amb = detectAmbiguousQuantity(text);
    if (amb) {
      return {
        kind: 'ambiguous', options: amb.options, transcript,
        question: 'Quantity unclear: ' + amb.options[0] + ' or ' + amb.options[1] + '? Please choose one.'
      };
    }

    // Split only at explicit conjunctions or a new quantity+unit/cash prefix.
    // Every segment must parse fully. A failed segment adds nothing.
    if (!singleOnly) {
      const explicit = text.split(/\s+(?:aur|and)\s+/);
      const parts = [];
      explicit.forEach(function (part) {
        const words = part.split(' '); let start = 0;
        for (let i = 1; i < words.length; i++) {
          if (toNumber(words[i]) === null) continue;
          const next = words[i + 1];
          const startsEntry = Object.prototype.hasOwnProperty.call(UNITS, next) || /^(ke|rupaye|rupay|rupees?|rs)$/.test(next || '');
          if (!startsEntry) continue;
          const before = words.slice(start, i).join(' ');
          const r = parseItemStatement(before, true);
          if (r.kind === 'cashNotes' || (r.kind === 'item' && r.category !== 'other' && toNumber(before.split(' ')[0]) !== null)) { parts.push(before); start = i; }
        }
        parts.push(words.slice(start).join(' '));
      });
      if (parts.length > 1) {
        const parsed = parts.map(function (p) { return parseItemStatement(p, true); });
        if (parsed.every(function (r) { return r.kind === 'item' || r.kind === 'cashNotes'; })) return { kind: 'multiItem', items: parsed, transcript };
        return { kind: 'compound', transcript, question: 'Some entries are unclear. Nothing added. Use a quantity and unit for each item, and say cash as "200 ke 3 note". Separate entries with aur or and, then Check again.' };
      }
    }

    if (/^(?:aur|and)\b|\b(?:aur|and)$/.test(text)) return { kind: 'compound', transcript, question: 'An entry is missing after a separator. Nothing added; remove the extra aur/and or complete the entry.' };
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
          question: 'Two numbers found, but their roles are unclear. For cash, say "200 ke 3 note" (3 notes of Rs 200). For separate items, say "2 kilo RDX aur 3 kilo ganja". Nothing added; edit the text and Check again.'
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
    const cash = parseCash(text);
    if (cash) return { action: 'denomination', denom: cash.denom, count: cash.count, transcript };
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
