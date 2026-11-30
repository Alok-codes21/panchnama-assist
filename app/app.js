/* Panchnama Assist - app UI wiring (tab architecture). Fictional data only. */
(function () {
  'use strict';
  const P = window.PanchnamaParser;
  const I = window.PanchnamaInventory;
  const DATA = window.PanchnamaData;
  let inv = I.createInventory();

  const $ = function (id) { return document.getElementById(id); };

  const TABS = ['record', 'items', 'draft'];
  let current = 'record';
  let animateScreens = false; // first render is instant; taps animate

  function showTab(name, pushHash) {
    if (TABS.indexOf(name) === -1) name = 'record';
    current = name;
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    const scr = $('tab-' + name);
    if (!animateScreens) {
      scr.style.animation = 'none';
      requestAnimationFrame(function () { scr.style.animation = ''; });
    }
    scr.classList.add('active');
    document.querySelectorAll('.tabbar .tab').forEach(function (t) {
      t.classList.toggle('active', t.dataset.tab === name);
    });
    document.body.classList.toggle('on-dark', name === 'record');
    // a toast belongs to the screen it fired on; never carry it across tabs
    clearTimeout(toastTimer);
    $('toast').hidden = true;
    if (name === 'items') renderItems();
    if (name === 'draft') refreshDraft();
    if (pushHash !== false && location.hash !== '#/' + name) location.hash = '/' + name;
    $('tab-' + name).scrollTop = 0;
    if (animateScreens) { // user-initiated switch: move focus to the screen title for screen readers
      const title = scr.querySelector('.page-title');
      if (title) title.focus({ preventScroll: true });
    }
  }

  document.querySelectorAll('.tabbar .tab').forEach(function (t) {
    t.addEventListener('click', function () { showTab(t.dataset.tab); });
  });
  window.addEventListener('hashchange', function () {
    const name = (location.hash || '').replace(/^#\//, '');
    if (name && name !== current && TABS.indexOf(name) !== -1) showTab(name, false);
  });

  /* ---------- toast ---------- */
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  /* ---------- assistant voice ---------- */
  /* The assistant never talks on its own: a spoken reply would be picked up by the open mic
     and mixed into the dictation. Text always shows; audio only on an explicit tap. */
  let lastSpoken = '';
  function sayAloud(text) {
    if (!('speechSynthesis' in window) || !text) return;
    if (typeof listening !== 'undefined' && listening) return; // never speak while the mic is open
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'hi-IN';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }
  function speak(text, explicit) {
    const prompt = $('prompt-line');
    if (prompt) prompt.hidden = true;
    $('assistant-bubble').hidden = false;
    $('readback-text').textContent = text;
    lastSpoken = text;
    if (explicit) sayAloud(text);
  }
  $('read-aloud').addEventListener('click', function () { sayAloud(lastSpoken); });

  function log(msg) {
    const li = document.createElement('li');
    li.textContent = msg;
    $('log').prepend(li);
  }

  /* ---------- device-local login gate ----------
     Officer ID + PIN, stored only in this browser's localStorage (salted hash).
     Honest scope: keeps casual eyes off the screen; not real security. Unlocked
     state lives in sessionStorage, so closing the tab locks the device again. */
  const AUTH = {
    KEY: 'pa.profiles', LAST: 'pa.lastProfile', ONBOARDED: 'pa.onboarded', SESS: 'pa.unlocked',
    mode: 'returning', currentId: null, misses: 0, missesId: null, lockTimer: null,
  };
  let deepLinked = false;

  function readProfiles() {
    try { return JSON.parse(localStorage.getItem(AUTH.KEY) || '{}'); } catch (e) { return {}; }
  }
  function writeProfiles(p) { localStorage.setItem(AUTH.KEY, JSON.stringify(p)); }
  function lockoutKey(id) { return 'pa.lockout.' + id; }
  function lockoutRemaining(id) {
    const until = +(localStorage.getItem(lockoutKey(id)) || 0);
    return Math.max(0, Math.ceil((until - Date.now()) / 1000));
  }
  function pinHash(salt, pin) {
    const str = salt + ':' + pin;
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (buf) {
        return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      });
    }
    // Non-secure-context fallback (file:// etc.): FNV-1a, deterrent only.
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return Promise.resolve('fnv1a-' + h.toString(16));
  }
  function initials(id) {
    const c = id.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    return (c[0] || 'P') + (c[1] || '');
  }
  function setLocked(locked) {
    $('login').hidden = !locked;
    if (locked) { $('onboarding').hidden = true; $('profile-sheet').hidden = true; }
  }
  function setupLogin() {
    const profiles = readProfiles();
    const ids = Object.keys(profiles);
    const last = localStorage.getItem(AUTH.LAST);
    AUTH.mode = ids.length ? 'returning' : 'create';
    if (AUTH.mode === 'create') {
      $('login-title').textContent = 'Create your device profile';
      $('login-sub').textContent = 'An officer profile is needed to use a feature (mic, check, confirm, export). It never leaves this device.';
      $('login-submit').textContent = 'Create profile';
      $('pin-confirm-row').hidden = false;
      $('login-switch').hidden = true;
      $('login-id').readOnly = false;
      $('login-id').value = '';
    } else {
      $('login-title').textContent = 'Officer sign in';
      $('login-sub').textContent = 'Enter your PIN to continue on this device.';
      $('login-submit').textContent = 'Unlock';
      $('pin-confirm-row').hidden = true;
      if (last && profiles[last]) { $('login-id').value = last; $('login-id').readOnly = true; }
      $('login-switch').hidden = !$('login-id').readOnly;
    }
    $('login-error').textContent = '';
    $('login-pin').value = ''; $('login-pin-confirm').value = '';
    setLocked(true);
    setTimeout(function () { ($('login-id').readOnly ? $('login-pin') : $('login-id')).focus(); }, 60);
  }
  function startLockoutCountdown(id) {
    const btn = $('login-submit');
    btn.disabled = true;
    clearInterval(AUTH.lockTimer);
    AUTH.lockTimer = setInterval(function () {
      const r = lockoutRemaining(id);
      if (r <= 0) {
        clearInterval(AUTH.lockTimer);
        btn.disabled = false;
        $('login-error').textContent = '';
      } else {
        $('login-error').textContent = 'Too many wrong tries. Try again in ' + r + 's.';
      }
    }, 500);
  }
  function enterApp(id, isNew) {
    AUTH.currentId = id;
    sessionStorage.setItem(AUTH.SESS, id);
    localStorage.setItem(AUTH.LAST, id);
    $('profile-btn').textContent = initials(id);
    $('profile-btn').hidden = false;
    $('profile-oid').textContent = id;
    setLocked(false);
    log('Profile ' + id + (isNew ? ' created on this device.' : ' signed in on this device.'));
    if (localStorage.getItem(AUTH.ONBOARDED) || deepLinked) {
      $('onboarding').hidden = true;
    } else {
      $('onboarding').hidden = false;
    }
    if (!deepLinked) showTab('record');
    toast('Signed in. Tap again to use it.');
  }

  $('pin-toggle').addEventListener('click', function () {
    const f = $('login-pin');
    const show = f.type === 'password';
    f.type = show ? 'text' : 'password';
    this.textContent = show ? 'Hide' : 'Show';
    this.setAttribute('aria-pressed', String(show));
    this.setAttribute('aria-label', show ? 'Hide PIN' : 'Show PIN');
    f.focus();
  });
  $('login-switch').addEventListener('click', function () {
    $('login-id').readOnly = false;
    $('login-id').select();
    this.hidden = true;
    $('login-sub').textContent = 'Sign in with any officer profile saved on this device.';
  });
  $('login-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    const id = $('login-id').value.trim();
    const pin = $('login-pin').value;
    const err = $('login-error');
    if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{1,23}$/.test(id)) {
      err.textContent = 'Officer ID: 2-24 letters, digits, dot, dash or space.';
      return;
    }
    if (!/^\d{4,6}$/.test(pin)) { err.textContent = 'PIN must be 4-6 digits.'; return; }
    if (lockoutRemaining(id) > 0) { startLockoutCountdown(id); return; }
    const profiles = readProfiles();
    const existing = profiles[id];
    if (AUTH.mode === 'create' || !existing) {
      if (existing) {
        AUTH.mode = 'returning';
        err.textContent = 'This officer ID already has a profile here. Enter its PIN.';
        $('pin-confirm-row').hidden = true;
        $('login-submit').textContent = 'Unlock';
        return;
      }
      if (pin !== $('login-pin-confirm').value) { err.textContent = 'PINs do not match.'; return; }
      const salt = Array.from(crypto.getRandomValues(new Uint8Array(8)))
        .map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      pinHash(salt, pin).then(function (hash) {
        profiles[id] = { salt: salt, hash: hash, createdAt: new Date().toISOString() };
        writeProfiles(profiles);
        enterApp(id, true);
      });
      return;
    }
    pinHash(existing.salt, pin).then(function (hash) {
      if (hash !== existing.hash) {
        AUTH.misses = (AUTH.missesId === id ? AUTH.misses : 0) + 1;
        AUTH.missesId = id;
        const left = 5 - AUTH.misses;
        if (left <= 0) {
          localStorage.setItem(lockoutKey(id), String(Date.now() + 30000));
          AUTH.misses = 0;
          startLockoutCountdown(id);
        } else {
          err.textContent = 'PIN does not match this profile. ' + left + ' ' + (left === 1 ? 'try' : 'tries') + ' left.';
        }
        return;
      }
      AUTH.misses = 0;
      localStorage.removeItem(lockoutKey(id));
      enterApp(id, false);
    });
  });

  /* ---------- lazy login: browse freely, sign in only to use a feature ---------- */
  const FEATURE_SEL = '#mic, #mic-retry, #send, #check-total, #download-json, .confirm-btn, #spoken-total, #command';
  function needLogin(ev) {
    if (AUTH.currentId) return;
    const t = ev.target && ev.target.closest ? ev.target.closest(FEATURE_SEL) : null;
    if (!t) return;
    ev.preventDefault(); ev.stopPropagation();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if ($('login').hidden) setupLogin();
  }
  document.addEventListener('click', needLogin, true);
  document.addEventListener('focusin', needLogin, true);
  $('login-cancel').addEventListener('click', function () { clearInterval(AUTH.lockTimer); setLocked(false); });

  /* ---------- profile sheet / lock ---------- */
  $('profile-btn').addEventListener('click', function () { $('profile-sheet').hidden = false; });
  $('sheet-close').addEventListener('click', function () { $('profile-sheet').hidden = true; });
  $('profile-sheet').addEventListener('click', function (ev) { if (ev.target === this) this.hidden = true; });
  $('lock-now').addEventListener('click', function () {
    sessionStorage.removeItem(AUTH.SESS);
    location.reload();
  });

  /* ---------- onboarding ---------- */
  $('fiction-ok').addEventListener('change', function () {
    $('begin-record').disabled = !$('fiction-ok').checked;
  });
  $('begin-record').addEventListener('click', function () {
    const label = ($('case-chip-label').textContent || 'Training Case 001').trim();
    $('draft-head').textContent =
      'DRAFT SEIZURE INVENTORY \u00B7 ' + label.toUpperCase() +
      ' \u00B7 TRAINING DOCUMENT \u00B7 NOT AN OFFICIAL RECORD';
    localStorage.setItem(AUTH.ONBOARDED, '1');
    $('onboarding').hidden = true;
    showTab('record');
  });

  /* ---------- microphone (Web Speech API, hi-IN) ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  let listening = false;
  let baseText = '';

  function buzz(ms) { if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }

  /* Scrolling canvas waveform (21st.dev / ElevenLabs UI pattern): real mic levels when
     getUserMedia works, synthetic activity values otherwise. Live timer while listening. */
  const wave = { raf: null, stream: null, ctx: null, analyser: null, timer: null, t0: 0, samples: [] };
  const waveCanvas = $('wave-canvas');
  const waveCtx = waveCanvas.getContext('2d');

  function drawWave(samples) {
    const W = waveCanvas.width, H = waveCanvas.height;
    waveCtx.clearRect(0, 0, W, H);
    const barW = 5, gap = 6, step = barW + gap;
    const n = Math.min(samples.length, Math.floor(W / step));
    waveCtx.fillStyle = '#E9E6DF';
    for (let i = 0; i < n; i++) {
      const v = samples[samples.length - n + i];
      const h = Math.max(4, Math.min(H - 8, v * (H - 8)));
      const x = W - (n - i) * step;
      const y = (H - h) / 2;
      waveCtx.beginPath();
      if (waveCtx.roundRect) waveCtx.roundRect(x, y, barW, h, barW / 2);
      else waveCtx.rect(x, y, barW, h);
      waveCtx.fill();
    }
  }
  function drawWaveIdle() { drawWave(new Array(40).fill(0.04)); }
  function fmtTime(ms) {
    const s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function stopWave() {
    if (wave.raf) cancelAnimationFrame(wave.raf);
    wave.raf = null;
    if (wave.timer) clearInterval(wave.timer);
    wave.timer = null;
    if (wave.stream) wave.stream.getTracks().forEach(function (t) { t.stop(); });
    if (wave.ctx) wave.ctx.close().catch(function () {});
    wave.stream = null; wave.ctx = null; wave.analyser = null;
    wave.samples = [];
    drawWaveIdle();
  }
  async function startWave() {
    stopWave();
    wave.t0 = Date.now();
    let analyser = null, data = null;
    try {
      /* Do NOT open a second mic stream: on Android Chrome it steals the mic from SpeechRecognition. Synthetic activity bars only. */
      throw new Error('skip-gum');
      wave.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      wave.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = wave.ctx.createMediaStreamSource(wave.stream);
      wave.analyser = wave.ctx.createAnalyser();
      wave.analyser.fftSize = 128;
      src.connect(wave.analyser);
      analyser = wave.analyser;
      data = new Uint8Array(analyser.frequencyBinCount);
    } catch (e) { analyser = null; }
    (function tick() {
      let v;
      if (analyser) {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        v = sum / data.length / 255;
      } else {
        const t = (Date.now() - wave.t0) / 1000;
        v = 0.1 + 0.22 * Math.abs(Math.sin(t * 2.3) + 0.6 * Math.sin(t * 4.1)) * 0.6 + Math.random() * 0.06;
      }
      wave.samples.push(v);
      if (wave.samples.length > 120) wave.samples.shift();
      drawWave(wave.samples);
      wave.raf = requestAnimationFrame(tick);
    })();
    wave.timer = setInterval(function () { if (window.__renderListening) window.__renderListening(); }, 250);
  }

  function setMicState(state, statusText) {
    const mic = $('mic');
    mic.classList.toggle('listening', state === 'listening');
    mic.disabled = state === 'processing';
    $('mic-status').textContent = statusText;
  }

  function showMicError(text, canRetry) {
    $('mic-error-text').textContent = text;
    $('mic-error').hidden = false;
    $('mic-retry').hidden = !canRetry;
  }

  if (!SR) {
    $('mic-zone').hidden = true;
    $('wave-canvas').hidden = true;
    $('mic-status').hidden = true;
    showMicError('Voice capture isn\u2019t available in this browser. Type below, or dictate with Wispr Flow, then tap "Review captured entries".', false);
  } else {
    const LANGS = [['hi-IN', 'Hindi'], ['en-IN', 'English (India)']];
    let langIdx = 0;
    let stage = 'Tap to speak';
    let gotAny = false, gotError = false, startedAt = 0, watchdog = null, userStopped = false;
    let starting = false, stopTimer = null, sessionTimer = null, audioStarted = false, heardSpeech = false;
    let wantCapture = false, silenceTimer = null, restartTimer = null, restarts = 0;
    $('lang-toggle').hidden = false;
    function langLabel() { return 'Voice language: ' + LANGS[langIdx][1] + ' \u00B7 tap to switch'; }
    $('lang-toggle').textContent = langLabel();
    $('lang-toggle').addEventListener('click', function () {
      if (listening || starting) return;
      langIdx = (langIdx + 1) % LANGS.length;
      $('lang-toggle').textContent = langLabel();
      setStage('Language set to ' + LANGS[langIdx][1] + '. Tap the mic and speak.');
    });
    function setStage(t) {
      stage = t;
      if (!listening) $('mic-status').textContent = t;
      else renderListening();
    }
    function renderListening() {
      if (userStopped) { $('mic-status').textContent = 'Finishing capture...'; return; }
      $('mic-status').innerHTML = '<span class="rec-dot">\u25CF</span> ' + fmtTime(Date.now() - startedAt) + ' \u00B7 ' + stage;
    }
    window.__renderListening = function () { if (listening) renderListening(); };
    function clearWatchdog() { if (watchdog) { clearTimeout(watchdog); watchdog = null; } }

    function buildRec() {
      const r = new SR();
      r.lang = LANGS[langIdx][0];
      r.interimResults = true;
      r.continuous = true;
      const prefix = baseText;
      r.maxAlternatives = 1;
      r.onstart = function () { setStage('Listening... tap again to stop'); };
      r.onaudiostart = function () { audioStarted = true; clearWatchdog(); startWave(); armSilence(); setStage('Listening... tap again to stop'); };
      r.onspeechstart = function () { heardSpeech = true; clearTimeout(silenceTimer); setStage('Hearing you... tap again to stop'); };
      r.onspeechend = function () { armSilence(); setStage('Pause... tap again to stop'); };
      r.onnomatch = function () { setStage('Not clear yet... keep speaking or tap to stop'); };
      r.onresult = function (e) {
        const segments = [];
        let hasFinal = false;
        for (let i = 0; i < e.results.length; i++) {
          segments.push(e.results[i][0].transcript.trim());
          if (e.results[i].isFinal) hasFinal = true;
        }
        const transcript = segments.filter(Boolean).join(' ');
        if (!transcript) return;
        gotAny = true;
        $('command').value = (prefix + transcript).trim();
        clearTimeout(silenceTimer);
        if (e.results[e.results.length - 1].isFinal) armSilence();
        setStage('Hearing you... tap again to stop');
        if (hasFinal) $('input-mode').textContent = 'live microphone (browser speech-to-text)';
        updateSendState();
      };
      r.onerror = function (e) {
        if (userStopped) return;
        gotError = true; wantCapture = false;
        clearWatchdog();
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          showMicError('Mic blocked. Allow Microphone in site settings, then reload. If opened inside another app, try Chrome. You can type below.', true);
        } else if (e.error === 'no-speech') {
          showMicError(heardSpeech ? 'Speech heard but no text returned. Try English (India), or type below.' : 'Heard nothing. Tap the mic and try again, or type below.', true);
        } else if (e.error === 'audio-capture') {
          showMicError('No microphone found or another app is using it (audio-capture). Close other apps using the mic, or type below.', true);
        } else if (e.error === 'network') {
          showMicError('Speech service unreachable (network). Check internet, or type below / dictate with your keyboard mic.', true);
        } else if (e.error === 'language-not-supported' && langIdx === 0) {
          langIdx = 1; $('lang-toggle').textContent = langLabel();
          showMicError('Hindi voice is not supported on this device. Switched to English (India). Tap the mic again.', true);
        } else {
          showMicError('Voice capture failed (' + e.error + '). Tap the mic to retry, or type below.', true);
        }
        finishCapture();
        try { r.abort(); } catch (err) {}
      };
      r.onend = function () {
        clearWatchdog(); clearTimeout(stopTimer);
        rec = null;
        if (wantCapture && !gotError && !document.hidden && Date.now() - startedAt < 60000 && restarts < 5) {
          baseText = $('command').value ? $('command').value.trim() + ' ' : baseText;
          restarts++;
          setStage('Continuing... tap again to stop');
          restartTimer = setTimeout(function () { if (wantCapture) startRecognizer(); }, 250);
          return;
        }
        if (wantCapture && !gotError) showMicError('Capture limit reached. Text is kept. Check it, or tap the mic to continue.', true);
        finishCapture();
      };
      // Ignore delayed callbacks from a previous, stopped recognizer.
      ['start', 'audiostart', 'speechstart', 'speechend', 'nomatch', 'result', 'error', 'end'].forEach(function (name) {
        const handler = r['on' + name];
        r['on' + name] = function (ev) { if (rec === r) handler(ev); };
      });
      return r;
    }
    function armSilence() {
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(function () { if (wantCapture) stopCapture(); }, 3000);
    }
    function finishCapture() {
      wantCapture = false; listening = false; starting = false; rec = null;
      clearWatchdog(); clearTimeout(stopTimer); clearTimeout(sessionTimer); clearTimeout(silenceTimer); clearTimeout(restartTimer);
      stopWave();
      setMicState('idle', gotAny ? 'Text ready. Review it, then tap Review captured entries' : 'Tap to speak');
      $('mic').setAttribute('aria-label', 'Start voice capture');
      if (!gotAny && !gotError && !userStopped) showMicError(heardSpeech ? 'Speech heard but no text returned. Try English (India), or type below.' : 'Heard nothing. Tap the mic and try again, or type below.', true);
      updateSendState();
    }
    function startRecognizer() {
      audioStarted = false;
      try {
        rec = buildRec();
        const r = rec;
        r.start();
        clearWatchdog();
        watchdog = setTimeout(function () {
          if (rec === r && wantCapture && !audioStarted) {
            gotError = true; wantCapture = false;
            showMicError('Mic did not start. Allow Microphone in site settings, or type below.', true);
            try { r.abort(); } catch (e) {}
            finishCapture();
          }
        }, 5000);
      } catch (err) {
        gotError = true;
        showMicError('Voice capture could not start. Check the text or type below.', true);
        finishCapture();
      }
    }
    function stopCapture() {
      if (userStopped) return;
      clearTimeout(stopTimer);
      wantCapture = false; userStopped = true;
      clearWatchdog(); clearTimeout(sessionTimer); clearTimeout(silenceTimer); clearTimeout(restartTimer);
      const r = rec;
      if (!r) { finishCapture(); return; }
      stopWave(); setMicState('processing', 'Finishing capture...');
      try { r.stop(); } catch (e) {}
      stopTimer = setTimeout(function () {
        if (rec !== r) return;
        try { r.abort(); } catch (e) {}
        finishCapture();
      }, 3000);
    }

    $('mic').addEventListener('click', async function () {
      $('mic-error').hidden = true;
      buzz(12);
      if (starting) return;
      if (listening) { stopCapture(); return; }
      starting = true;
      baseText = $('command').value ? $('command').value + ' ' : '';
      const wasSpeaking = 'speechSynthesis' in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      if (wasSpeaking) await new Promise(function (r) { setTimeout(r, 500); });
      if (document.hidden) { starting = false; return; }
      gotAny = false; gotError = false; userStopped = false; audioStarted = false; heardSpeech = false;
      wantCapture = true; listening = true; starting = false; restarts = 0;
      startedAt = Date.now(); stage = 'Starting mic... tap again to stop';
      setMicState('listening', stage);
      $('mic').setAttribute('aria-label', 'Stop voice capture');
      updateSendState();
      startRecognizer();
      sessionTimer = setTimeout(function () {
        if (wantCapture) { showMicError('60-second limit reached. Text is kept; tap the mic to continue.', true); stopCapture(); }
      }, 60000);
    });
    $('command').addEventListener('input', function () { if (listening) { const r = rec; wantCapture = false; finishCapture(); if (r) { try { r.abort(); } catch (e) {} } } });
    $('mic-retry').addEventListener('click', function () {
      $('mic-error').hidden = true;
      $('mic').click();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && listening) stopCapture();
    });
  }

  /* ---------- record tab: input handling ---------- */
  function updateSendState() {
    $('send').disabled = listening || !$('command').value.trim();
  }
  $('command').addEventListener('input', function () {
    $('input-mode').textContent = 'typed / dictated';
    updateSendState();
  });

  function handle(text) {
    if (!text.trim()) { speak('Nothing was heard. Please repeat.'); return; }
    if (inv.pending) {
      const msg = I.answerPending(inv, text, P);
      log(msg); speak(msg);
      renderItems();
      if (!inv.pending) toast('Saved - confirm it in Items');
      return;
    }
    const cmd = P.parseCommand(text);
    if (cmd.action !== 'unknown') {
      let msg;
      if (cmd.action === 'readAgain') {
        const item = I.getItem(inv, null);
        msg = item ? 'Item ' + item.id + ': ' + I.describe(item) : 'No item recorded yet.';
      } else if (cmd.action === 'confirm') { msg = I.confirmItem(inv, cmd.index); }
      else if (cmd.action === 'reject') { msg = I.rejectItem(inv, cmd.index); }
      else if (cmd.action === 'correctQuantity') { msg = I.correctQuantity(inv, cmd.index, cmd.quantity); }
      else if (cmd.action === 'denomination') { msg = I.addDenomination(inv, cmd.denom, cmd.count); }
      log(msg); speak(msg); renderItems();
      return;
    }
    const r = P.parseItemStatement(text);
    const msg = I.addParseResult(inv, r);
    log(msg);
    if (r.kind === 'item') {
      const item = I.getItem(inv, null);
      buzz(20);
      speak('Item ' + item.id + ': ' + I.describe(item) + '. Please confirm it in the Items tab.');
      toast('Item ' + item.id + ' added - confirm it in Items');
    } else {
      speak(msg); // clarification question or rejection stays on this screen
    }
    renderItems();
  }

  function goToItemsIfAdded(beforeItems, beforeCash) {
    if (inv.pending) return; // a question is open: stay here so it can be answered
    const added = inv.items.length - beforeItems;
    const cashAdded = inv.cashDenoms.length - beforeCash;
    if (added > 0) {
      toast(added + (added === 1 ? ' item' : ' items') + ' added. Now confirm in Items.');
      setTimeout(function () { showTab('items'); }, 700);
    } else if (cashAdded > 0) {
      toast('Cash noted. See the total in Items.');
      setTimeout(function () { showTab('items'); }, 700);
    }
  }

  $('send').addEventListener('click', function () {
    const v = $('command').value; $('command').value = ''; baseText = '';
    updateSendState();
    const b0 = inv.items.length, c0 = inv.cashDenoms.length;
    handle(v);
    if (inv.pending && /^(compound|unparsed)$/.test(inv.pending.parseResult.kind)) { $('command').value = v; updateSendState(); }
    goToItemsIfAdded(b0, c0);
  });

  /* ---------- items tab ---------- */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function renderItems() {
    const list = $('items-list');
    list.innerHTML = '';
    $('items-empty').hidden = inv.items.length > 0;
    const badge = $('items-count');
    badge.hidden = inv.items.length === 0;
    badge.textContent = String(inv.items.length);
    $('items-subtitle').textContent = inv.items.length === 0
      ? 'Confirm every line before it reaches the draft'
      : inv.items.length + ' captured \u00B7 ' + inv.items.filter(function (i) { return i.status === 'confirmed'; }).length + ' confirmed';
    inv.items.forEach(function (item) {
      const statusClass = item.status === 'confirmed' ? 'confirmed' : (item.status === 'unresolved' ? 'unresolved' : 'proposed');
      const card = document.createElement('div');
      card.className = 'item-card' + (item.status === 'confirmed' ? ' done' : ' needs');
      card.style.animationDelay = (Math.min(item.id, 8) * 40) + 'ms';
      card.innerHTML =
        '<span class="item-num">' + String(item.id).padStart(2, '0') + '</span>' +
        '<div class="item-top">' +
          '<p class="item-desc">' + escapeHtml(I.describe(item)) + '</p>' +
          '<span class="badge ' + statusClass + '">' + item.status + '</span>' +
        '</div>' +
        '<p class="item-transcript">&ldquo;' + escapeHtml(item.transcript) + '&rdquo;</p>' +
        (item.incident ? '<p class="item-fix">Reported theft (as spoken): accused ' + escapeHtml(item.incident.accused) + ' (unverified), victim: ' + escapeHtml(item.incident.victim) + (item.incident.assumedQuantity ? '. Quantity assumed 1, please check.' : '') + '</p>' : '') +
        (item.person ? '<p class="item-fix">Recovered from: ' + escapeHtml(item.person.name) + ' (unverified, as spoken)</p>' : '') +
        (item.corrections && item.corrections.length ? '<p class="item-fix">Heard &ldquo;' + item.corrections.map(function (c) { return escapeHtml(c.from) + '&rdquo; &rarr; &ldquo;' + escapeHtml(c.to); }).join('&rdquo;, &ldquo;') + '&rdquo;. Auto-corrected, please check.</p>' : '') +
        '<p class="item-cat">' + escapeHtml(item.category) + ' &middot; classifies the words said, not the substance</p>' +
        '<div class="item-actions">' +
          (item.status === 'confirmed'
            ? '<button class="confirm-btn" disabled tabindex="-1">Confirmed</button>'
            : '<button class="confirm-btn" data-act="confirm" data-id="' + item.id + '">Confirm</button>') +
          '<button class="fix-btn" data-act="reject" data-id="' + item.id + '">Fix by voice</button>' +
          '<button class="read-btn" data-act="read" data-id="' + item.id + '">Read back</button>' +
        '</div>';
      list.appendChild(card);
    });
    list.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        const id = parseInt(b.dataset.id, 10);
        if (b.dataset.act === 'confirm') {
          log(I.confirmItem(inv, id));
          buzz(15);
          const el = b.closest('.item-card');
          if (el) el.classList.add('just-confirmed');
        }
        if (b.dataset.act === 'reject') {
          log(I.rejectItem(inv, id));
          speak('Item ' + id + ' marked for correction. Say the correction, for example "item ' + id + ' ki quantity chaar karo".');
          showTab('record');
          renderItems();
          return;
        }
        if (b.dataset.act === 'read') {
          const item = I.getItem(inv, id);
          if (item) speak('Item ' + item.id + ': ' + I.describe(item) + '. Category ' + item.category + '.', true);
        }
        renderItems(); refreshDraft();
      });
    });
    renderCash();
  }

  $('empty-record').addEventListener('click', function () { showTab('record'); });

  function renderCash() {
    const ul = $('denoms');
    ul.innerHTML = '';
    inv.cashDenoms.forEach(function (d) {
      const li = document.createElement('li');
      li.textContent = d.count + ' x \u20B9' + d.denom + ' = \u20B9' + (d.count * d.denom);
      ul.appendChild(li);
    });
    $('cash-total').textContent = String(I.cashTotal(inv));
  }

  $('check-total').addEventListener('click', function () {
    const n = parseInt(($('spoken-total').value || '').replace(/\D/g, ''), 10);
    if (isNaN(n)) { $('cash-flag').textContent = 'Enter the spoken total as a number.'; return; }
    $('cash-flag').textContent = I.checkCashAgainstSpoken(inv, n);
  });

  /* ---------- draft tab ---------- */
  function refreshDraft() {
    $('draft-output').textContent = I.exportDraft(inv);
    const confirmedRows = inv.items.filter(function (item) { return item.status === 'confirmed'; });
    const unresolved = inv.items.length - confirmedRows.length;
    const rows = confirmedRows.map(function (item, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + escapeHtml(item.description) + '</td><td>' + item.quantity + ' ' + escapeHtml(item.unit) + '</td><td>' + (item.incident ? 'Reported theft: accused ' + escapeHtml(item.incident.accused) + ' (unverified), victim ' + escapeHtml(item.incident.victim) + (item.incident.assumedQuantity ? '; quantity assumed 1' : '') : item.person ? escapeHtml(item.person.name) + ' (unverified, as spoken)' : '[NOT RECORDED]') + '</td><td>Confirmed</td></tr>';
    }).join('');
    const cashRows = inv.cashDenoms.map(function (d) { return '<tr><td>Rs ' + d.denom + '</td><td>' + d.count + '</td><td>Rs ' + (d.denom * d.count) + '</td></tr>'; }).join('');
    $('panchnama-document').innerHTML = '<div class="doc-warning">FICTIONAL TRAINING DRAFT · NOT AN OFFICIAL RECORD</div>' +
      '<h2>Panchnama-style seizure inventory</h2><p class="doc-sub">Review template only. Not a chargesheet or a legally validated form.</p>' +
      '<dl class="doc-fields"><div><dt>Police station / district</dt><dd>[UNRESOLVED]</dd></div><div><dt>Case / reference number</dt><dd>[UNRESOLVED]</dd></div><div><dt>Date and time</dt><dd>[UNRESOLVED]</dd></div><div><dt>Place of recovery</dt><dd>[UNRESOLVED]</dd></div><div><dt>Recording officer / designation</dt><dd>[UNRESOLVED]</dd></div><div><dt>Persons present / witnesses</dt><dd>[UNRESOLVED]</dd></div></dl>' +
      '<h3>1. Confirmed inventory</h3><p>Only entries explicitly confirmed in this prototype are listed below. A confirmation does not prove identity, legality or authenticity.</p>' +
      '<table><thead><tr><th>No.</th><th>Description as recorded</th><th>Quantity</th><th>Recovered from</th><th>Review state</th></tr></thead><tbody>' + (rows || '<tr><td colspan="5">[NO HUMAN-CONFIRMED ITEMS]</td></tr>') + '</tbody></table>' +
      '<p class="doc-open">Unconfirmed item entries excluded: ' + unresolved + '. Circumstances of recovery, ownership, packing, seal and custody details: [UNRESOLVED].</p>' +
      '<h3>2. Cash observations</h3>' + (cashRows ? '<p>System-calculated from entered denominations. Separate human verification: [UNRESOLVED].</p><table><thead><tr><th>Denomination</th><th>Note count</th><th>Subtotal</th></tr></thead><tbody>' + cashRows + '</tbody></table><p>Calculated total: Rs ' + I.cashTotal(inv) + '</p>' : '<p>[NO CASH ENTRY RECORDED]</p>') +
      '<h3>3. Review and signatures</h3><p>No attestation is implied. Complete missing facts and obtain appropriate human review before any use.</p>' +
      '<div class="doc-signatures"><div>Recording officer<br><span>[UNSIGNED]</span></div><div>Witness 1<br><span>[UNSIGNED]</span></div><div>Witness 2<br><span>[UNSIGNED]</span></div></div><p class="doc-footer">Fictional training use only. No law sections, accusations, identities, dates or locations have been inferred.</p>';

    const confirmed = inv.items.filter(function (i) { return i.status === 'confirmed'; }).length;
    const ex = $('download-json');
    const note = $('export-note');
    if (confirmed === 0) {
      ex.disabled = true;
      if (note) note.textContent = 'Nothing to export yet. A draft needs at least one confirmed item; unresolved fields stay marked in the export.';
    } else {
      ex.disabled = false;
      if (note) note.textContent = '';
    }
  }

  $('check-id').addEventListener('click', function () {
    const v = $('identifier').value;
    if (!v.trim()) { $('id-result').textContent = 'Identifier dijiye.'; return; }
    const r = P.checkIdentifier(v);
    const digits = P.readIdentifierDigits(v);
    $('id-result').textContent =
      'Stored exactly as: "' + v + '". Digit read-back: ' + digits + '. ' +
      (r.flags.length ? 'Flags: ' + r.flags.join(', ') + '. ' : 'No format flags. ') + r.note + '.';
    speak('Digits: ' + digits, true);
  });

  $('download-json').addEventListener('click', function () {
    let blob;
    try {
      blob = new Blob([I.exportJSON(inv)], { type: 'application/json' });
    } catch (err) {
      toast('Export failed: ' + err.message);
      log('Export failed: ' + err.message);
      return;
    }
    const a2 = document.createElement('a');
    a2.href = URL.createObjectURL(blob);
    a2.download = 'panchnama-draft-TRAINING-FICTIONAL.json';
    a2.click();
    URL.revokeObjectURL(a2.href);
    log('JSON draft downloaded (training draft, fictional data).');
  });
  $('print-draft').addEventListener('click', function () { window.print(); });

  let resetArmed = false;
  let resetTimer = null;
  $('reset').addEventListener('click', function () {
    if (!resetArmed) {
      resetArmed = true;
      $('reset').textContent = 'Tap again to confirm reset';
      resetTimer = setTimeout(function () {
        resetArmed = false;
        $('reset').textContent = 'Start over (clears all fictional entries)';
      }, 3000);
      return;
    }
    clearTimeout(resetTimer);
    resetArmed = false;
    $('reset').textContent = 'Start over (clears all fictional entries)';
    inv = I.createInventory();
    $('log').innerHTML = ''; $('id-result').textContent = ''; $('cash-flag').textContent = '';
    $('spoken-total').value = ''; $('identifier').value = ''; $('command').value = ''; baseText = '';
    updateSendState();
    renderItems(); refreshDraft();
    $('prompt-line').hidden = false;
    $('assistant-bubble').hidden = true;
    speak('Reset done. State the first item.');
    $('prompt-line').hidden = false;
    $('assistant-bubble').hidden = true;
    $('onboarding').hidden = false;
  });

  /* ---------- init ---------- */
  renderItems(); refreshDraft(); updateSendState();
  drawWaveIdle();

  const startName = (location.hash || '').replace(/^#\//, '');
  const params = new URLSearchParams(location.search);

  // Deep links skip the onboarding sheet (never the login gate).
  deepLinked = TABS.indexOf(startName) !== -1 || params.get('skipintro') === '1';
  if (deepLinked) {
    $('onboarding').hidden = true;
    showTab(TABS.indexOf(startName) !== -1 ? startName : 'record');
  } else {
    showTab('record');
  }

  // Login gate: every feature sits behind a device-local profile.
  const sessionId = sessionStorage.getItem(AUTH.SESS);
  if (sessionId && readProfiles()[sessionId]) {
    enterApp(sessionId, false);
  } else {
    sessionStorage.removeItem(AUTH.SESS);
    // Site opens directly; the login appears only when a feature is used.
    $('onboarding').hidden = true;
  }
  animateScreens = true;
})();
