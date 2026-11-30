// Optional browser regression suite: install puppeteer-core, then run from a writable directory.
const puppeteer = require(process.env.PUPPETEER_PATH || 'puppeteer-core');
const { spawn } = require('child_process');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const STUB = scenario => `
  window.__scen = ${JSON.stringify(scenario)};
  class FakeSR { constructor(){ window.__last = this; this.lang=''; }
    start(){ const s = window.__scen, self = this; window.__langs = (window.__langs||[]).concat(this.lang);
      const fire = (n, ev) => this['on'+n] && this['on'+n](ev||{});
      if (s === 'silent') return;
      if (s === 'startonly') { setTimeout(()=>fire('start'),50); return; }
      setTimeout(()=>fire('start'),50); setTimeout(()=>fire('audiostart'),100);
      if (s === 'ok') {
        setTimeout(()=>fire('speechstart'),300);
        const mk = (t, fin) => ({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: fin })] });
        setTimeout(()=>fire('result', mk('2 किलो आरडीएक्स', false)), 600);
        setTimeout(()=>fire('result', mk('2 किलो आरडीएक्स और तीन किलो गांजा', false)), 1000);
        setTimeout(()=>{ fire('result', mk('2 किलो आरडीएक्स और तीन किलो गांजा', true)); fire('speechend'); fire('end'); }, 1800);
      } else if (s === 'cumulative') {
        const seg = (t, fin) => Object.assign([{transcript:t}], {isFinal:fin});
        setTimeout(()=>fire('result',{resultIndex:0,results:[seg('2 किलो आरडीएक्स',true),seg('और तीन',false)]}),300);
        setTimeout(()=>{fire('result',{resultIndex:1,results:[seg('2 किलो आरडीएक्स',true),seg('और तीन किलो गांजा',true)]});fire('end');},600);
      } else if (s === 'empty') {setTimeout(()=>{fire('result',{resultIndex:0,results:[Object.assign([{transcript:''}],{isFinal:true})]});fire('end');},300);}
      else if (s === 'stale') {setTimeout(()=>{fire('end');setTimeout(()=>fire('result',{resultIndex:0,results:[Object.assign([{transcript:'STALE'}],{isFinal:true})]}),200);},200);}
      else if (s === 'nospeech') { setTimeout(()=>{ fire('error',{error:'no-speech'}); fire('end'); }, 600); }
      else if (s === 'denied') { setTimeout(()=>{ fire('error',{error:'not-allowed'}); fire('end'); }, 300); }
      else if (s === 'lang') { setTimeout(()=>{ fire('error',{error:'language-not-supported'}); fire('end'); }, 300); }
      else if (s === 'endonly') { setTimeout(()=>{ fire('end'); }, 600); }
    }
    stop(){ setTimeout(()=>this.onend && this.onend(),10); } abort(){ setTimeout(()=>this.onend && this.onend(),10); } }
  window.webkitSpeechRecognition = FakeSR; window.SpeechRecognition = FakeSR;
  localStorage.setItem('pa.profiles', JSON.stringify({ 'SI-T': { salt: 'x', hash: 'x' } }));
  localStorage.setItem('pa.onboarded', '1'); localStorage.setItem('pa.lastProfile', 'SI-T'); sessionStorage.setItem('pa.unlocked', 'SI-T');`;
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', '8397'], { cwd: require('path').join(__dirname, '../app'), stdio: 'ignore' });
  await sleep(1000);
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const out = {};
  for (const scen of ['ok', 'nospeech', 'denied', 'lang', 'endonly', 'silent', 'cumulative', 'empty', 'stale', 'startonly']) {
    const p = await b.newPage();
    await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.evaluateOnNewDocument(STUB(scen));
    await p.goto('http://127.0.0.1:8397/?skipintro=1#/record', { waitUntil: 'networkidle0' });
    await sleep(2800);
    await p.tap('#mic');
    const snap = () => p.evaluate(() => ({ status: document.getElementById('mic-status').innerText, text: document.getElementById('command').value, err: document.getElementById('mic-error').hidden ? '' : document.getElementById('mic-error-text').textContent, lang: document.getElementById('lang-toggle').textContent, listening: document.getElementById('mic').className.includes('listening') }));
    const r = { };
    if (scen === 'ok') { await sleep(900); r.mid = await snap(); await p.screenshot({ path: 'M1_interim.png' }); await sleep(1500); r.end = await snap(); await p.screenshot({ path: 'M2_result.png' }); r.sendEnabled = await p.$eval('#send', e => !e.disabled); }
    else if ((scen === 'silent' || scen === 'startonly')) { await sleep(5600); r.end = await snap(); await p.screenshot({ path: 'M3_silent.png' }); }
    else { await sleep(1200); r.end = await snap(); if (scen === 'denied') await p.screenshot({ path: 'M4_denied.png' }); }
    if (['empty','stale'].includes(scen) && r.end.text) throw Error('empty/stale changed input'); if(['startonly','silent'].includes(scen) && r.end.listening) throw Error('timeout failed'); r.langs = await p.evaluate(() => window.__langs); r.errs = errs; if (errs.length) throw Error('Page errors: '+errs); if(scen === 'cumulative' && r.end.text !== '2 किलो आरडीएक्स और तीन किलो गांजा') throw Error('cumulative mismatch '+r.end.text); out[scen] = r; await p.close();
  }
  console.log(JSON.stringify(out, null, 1)); await b.close(); srv.kill(); process.exit(0);
})().catch(e => { console.error('CRASH', e.message); process.exit(1); });
