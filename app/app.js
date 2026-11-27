/* Panchnama Assist - UI wiring. Fictional data only. */
(function () {
  'use strict';
  const P = window.PanchnamaParser;
  const I = window.PanchnamaInventory;
  const DATA = window.PanchnamaData;
  let inv = I.createInventory();

  const $ = function (id) { return document.getElementById(id); };

  // Tabs
  document.querySelectorAll('.tab').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.tab').forEach(function (b) { b.classList.remove('active'); });
      document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('active'); });
      btn.classList.add('active');
      $('view-' + btn.dataset.view).classList.add('active');
      if (btn.dataset.view === 'inventory') refreshDraft();
    });
  });

  function log(msg) {
    const li = document.createElement('li');
    li.textContent = msg;
    $('log').prepend(li);
  }

  function speak(text) {
    $('readback-text').textContent = text;
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'hi-IN';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
      $('tts-note').textContent = 'Spoken read-back via device speech synthesis (hi-IN). If you hear nothing, the text above is the read-back.';
    } else {
      $('tts-note').textContent = 'Spoken output unavailable on this device: the text above IS the read-back. Limitation shown, not hidden.';
    }
  }

  function renderItems() {
    const tbody = document.querySelector('#items-table tbody');
    tbody.innerHTML = '';
    inv.items.forEach(function (item) {
      const tr = document.createElement('tr');
      const statusClass = item.status === 'confirmed' ? 'confirmed' : (item.status === 'unresolved' ? 'unresolved' : 'proposed');
      tr.innerHTML =
        '<td>' + item.id + '</td>' +
        '<td>“' + escapeHtml(item.transcript) + '”</td>' +
        '<td>' + escapeHtml(I.describe(item)) + '</td>' +
        '<td>' + escapeHtml(item.category) + '<br><small>classifies the words said, not the substance</small></td>' +
        '<td><span class="badge ' + statusClass + '">' + item.status + '</span></td>' +
        '<td class="actions">' +
          '<button data-act="confirm" data-id="' + item.id + '">Confirm</button>' +
          '<button data-act="reject" data-id="' + item.id + '">Correct entry</button>' +
          '<button data-act="read" data-id="' + item.id + '">Read back</button>' +
        '</td>';
      tbody.appendChild(tr);
    });
    tbody.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        const id = parseInt(b.dataset.id, 10);
        if (b.dataset.act === 'confirm') { log(I.confirmItem(inv, id)); }
        if (b.dataset.act === 'reject') { log(I.rejectItem(inv, id)); }
        if (b.dataset.act === 'read') {
          const item = I.getItem(inv, id);
          if (item) speak('Item ' + item.id + ': ' + I.describe(item) + '. Category ' + item.category + '.');
        }
        renderItems(); renderCash(); refreshDraft();
      });
    });
    renderCash();
  }

  function renderCash() {
    const ul = $('denoms');
    ul.innerHTML = '';
    inv.cashDenoms.forEach(function (d) {
      const li = document.createElement('li');
      li.textContent = d.count + ' x ₹' + d.denom + ' = ₹' + (d.count * d.denom);
      ul.appendChild(li);
    });
    $('cash-total').textContent = String(I.cashTotal(inv));
  }

  function refreshDraft() { $('draft-output').textContent = I.exportDraft(inv); }

  function handle(text) {
    if (!text.trim()) { speak('Nothing was heard. Please repeat.'); return; }
    if (inv.pending) {
      const msg = I.answerPending(inv, text, P);
      log(msg); speak(msg);
      renderItems(); refreshDraft();
      return;
    }
    const cmd = P.parseCommand(text);
    if (cmd.action !== 'unknown') {
      let msg;
      if (cmd.action === 'readAgain') {
        const item = I.getItem(inv, null);
        msg = item ? 'Item ' + item.id + ': ' + I.describe(item) : 'No item recorded yet.';
        speak(msg); log(msg);
      } else if (cmd.action === 'confirm') { msg = I.confirmItem(inv, cmd.index); log(msg); speak(msg); }
      else if (cmd.action === 'reject') { msg = I.rejectItem(inv, cmd.index); log(msg); speak(msg); }
      else if (cmd.action === 'correctQuantity') { msg = I.correctQuantity(inv, cmd.index, cmd.quantity); log(msg); speak(msg); }
      else if (cmd.action === 'denomination') { msg = I.addDenomination(inv, cmd.denom, cmd.count); log(msg); speak(msg); }
      renderItems(); refreshDraft();
      return;
    }
    const r = P.parseItemStatement(text);
    const msg = I.addParseResult(inv, r);
    log(msg);
    if (r.kind === 'item') {
      const item = I.getItem(inv, null);
      speak('Item ' + item.id + ': ' + I.describe(item) + '. Please confirm in the review step.');
    } else {
      speak(msg);
    }
    renderItems(); refreshDraft();
  }

  $('send').addEventListener('click', function () {
    const v = $('command').value; $('command').value = '';
    handle(v);
  });
  $('command').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { const v = e.target.value; e.target.value = ''; handle(v); }
  });

  // Scripted replay: clearly labelled testing aid, never live voice.
  const SCENARIOS = (window.PanchnamaData && window.PanchnamaData.REPLAY_SCENARIOS) || [];
  function loadScenario(sc) {
    $('replay-buttons').innerHTML = '';
    sc.commands.forEach(function (cmd) {
      const b = document.createElement('button');
      b.textContent = '\u25B6 ' + cmd;
      b.addEventListener('click', function () {
        log('[SIMULATED, scripted, not live voice] ' + cmd);
        $('input-mode').textContent = 'scripted simulation (labelled)';
        handle(cmd);
      });
      $('replay-buttons').appendChild(b);
    });
    document.querySelectorAll('#scenario-buttons button').forEach(function (b) {
      b.classList.toggle('active-scenario', b.dataset.sc === sc.id);
    });
  }
  SCENARIOS.forEach(function (sc) {
    const b = document.createElement('button');
    b.textContent = sc.label;
    b.dataset.sc = sc.id;
    b.addEventListener('click', function () { loadScenario(sc); });
    $('scenario-buttons').appendChild(b);
  });
  if (SCENARIOS.length) loadScenario(SCENARIOS[0]);

  $('check-total').addEventListener('click', function () {
    const n = parseInt(($('spoken-total').value || '').replace(/\D/g, ''), 10);
    if (isNaN(n)) { $('cash-flag').textContent = 'Enter the spoken total as a number.'; return; }
    $('cash-flag').textContent = I.checkCashAgainstSpoken(inv, n);
  });

  $('check-id').addEventListener('click', function () {
    const v = $('identifier').value;
    if (!v.trim()) { $('id-result').textContent = 'Identifier dijiye.'; return; }
    const r = P.checkIdentifier(v);
    const digits = P.readIdentifierDigits(v);
    $('id-result').textContent =
      'Stored exactly as: "' + v + '". Digit read-back: ' + digits + '. ' +
      (r.flags.length ? 'Flags: ' + r.flags.join(', ') + '. ' : 'No format flags. ') + r.note + '.';
    speak('Digits: ' + digits);
  });

  $('refresh-draft').addEventListener('click', refreshDraft);
  $('print-draft').addEventListener('click', function () { window.print(); });
  $('download-json').addEventListener('click', function () {
    const blob = new Blob([I.exportJSON(inv)], { type: 'application/json' });
    const a2 = document.createElement('a');
    a2.href = URL.createObjectURL(blob);
    a2.download = 'panchnama-draft-TRAINING-FICTIONAL.json';
    a2.click();
    URL.revokeObjectURL(a2.href);
    log('JSON draft downloaded (training draft, fictional data).');
  });
  $('reset').addEventListener('click', function () {
    inv = I.createInventory();
    $('log').innerHTML = ''; $('id-result').textContent = ''; $('cash-flag').textContent = '';
    $('spoken-total').value = ''; $('identifier').value = '';
    renderItems(); refreshDraft();
    speak('Reset done. State the first item.');
  });

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  renderItems(); refreshDraft();
  speak('Panchnama Assist ready. State the first item.');
})();
