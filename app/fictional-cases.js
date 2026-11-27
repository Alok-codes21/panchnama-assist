/* FICTIONAL training/test data for Panchnama Assist.
   Every statement is invented for development and testing only.
   Development examples are kept separate from held-out tests. */
(function (root) {
  'use strict';

  // Development examples (used while building the parser).
  const DEV = [
    { text: '2 kilo RDX baramad hui', expect: { kind: 'item', quantity: 2, unit: 'kg', description: 'rdx', category: 'explosive' } },
    { text: 'teen kilo ganja jabt ki', expect: { kind: 'item', quantity: 3, unit: 'kg', description: 'ganja', category: 'narcotic' } },
    { text: 'ek pistol aur das goli mili', expect: { kind: 'item', quantity: 1, unit: null } },
    { text: 'paanch packet charas', expect: { kind: 'item', quantity: 5, unit: 'packet', description: 'charas' } },
    { text: 'do mobile phone baramad hue', expect: { kind: 'item', quantity: 2, unit: null } },
    { text: '500 rupaye ke 4 note mile', expect: { kind: 'item', quantity: 4, unit: null } },
    { text: 'aadha kilo afim', expect: { kind: 'unparsed-or-clarify' } }
  ];

  // Held-out tests (never used while tuning the grammar).
  const HELD_OUT = [
    { text: 'do kilo charas baramad hui', expect: { kind: 'item', quantity: 2, unit: 'kg', description: 'charas', category: 'narcotic' } },
    { text: 'ek katta aur chhe cartridge', expect: { kind: 'compound' } },
    { text: 'teen litre sharab ki botal', expect: { kind: 'item', quantity: 3, unit: 'litre' } },
    { text: 'saat bottle', expect: { kind: 'missingDescription', quantity: 7, unit: 'bottle' } },
    { text: 'paanch kilo', expect: { kind: 'missingDescription', quantity: 5, unit: 'kg' } },
    { text: 'nau gram heroin', expect: { kind: 'item', quantity: 9, unit: 'g', description: 'heroin' } },
    { text: 'teen ya chaar kilo ganja', expect: { kind: 'ambiguous', options: [3, 4] } },
    { text: 'ek laptop aur do mobile', expect: { kind: 'compound' } },
    { text: '', expect: { kind: 'unparsed' } },
    { text: 'kal raat ko pakda gaya', expect: { kind: 'unparsed' } },
    { text: 'bees gram smack jabt', expect: { kind: 'item', quantity: 20, unit: 'g', description: 'smack' } },
    { text: '4 kilo ganja', expect: { kind: 'item', quantity: 4, unit: 'kg', description: 'ganja' } },
    { text: '2000 rupaye ke 3 note', expect: { kind: 'cashNotes', denom: 2000, count: 3 } },
    { text: 'das packet', expect: { kind: 'missingDescription', quantity: 10, unit: 'packet' } }
  ];

  const CORRECTION_COMMANDS = [
    { text: 'item do ki quantity chaar karo', expect: { action: 'correctQuantity', index: 2, quantity: 4 } },
    { text: 'item teen ki quantity paanch karo', expect: { action: 'correctQuantity', index: 3, quantity: 5 } },
    { text: 'dobara padho', expect: { action: 'readAgain' } },
    { text: 'galat hai', expect: { action: 'reject' } },
    { text: 'confirm item', expect: { action: 'confirm' } },
    { text: 'confirm item do', expect: { action: 'confirm', index: 2 } },
    { text: '500 rupaye ke 4 note', expect: { action: 'denomination', denom: 500, count: 4 } },
    { text: '4 x 200', expect: { action: 'denomination', count: 4, denom: 200 } },
    { text: 'aaj mausam accha hai', expect: { action: 'unknown' } }
  ];

  const IDENTIFIERS = ['001122334455667', 'SIM-00912', 'imei 861234567890123', '007'];

  // Scripted replay scenarios: fictional commands only, clearly labelled
  // simulation, never presented as live speech.
  const REPLAY_SCENARIOS = [
    { id: 'A', label: 'Scenario A: narcotics seizure', commands: [
      '2 kilo RDX baramad hui', 'teen kilo ganja', 'confirm item',
      'item do ki quantity chaar karo', 'teen ya chaar kilo charas',
      'chaar', '500 rupaye ke 4 note', '4 x 200', 'dobara padho', 'kal raat ko pakda gaya'
    ] },
    { id: 'B', label: 'Scenario B: electronics + cash', commands: [
      'do piece mobile phone aur ek piece laptop', '2000 rupaye ke 3 note',
      'confirm item', 'item do ki quantity teen karo', 'dobara padho'
    ] }
  ];

  const api = { DEV, HELD_OUT, CORRECTION_COMMANDS, IDENTIFIERS, REPLAY_SCENARIOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PanchnamaData = api;
})(typeof window !== 'undefined' ? window : globalThis);
