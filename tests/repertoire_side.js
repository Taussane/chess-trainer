// tests/repertoire_side.js (node; needs playwright): Import › Openings, by taps on a phone: an opening opens on the side
// that played its last move, however deep in the list (King's Knight Opening 2. Nf3: White; its Normal Variation
// 2… Nc6: Black); flipped, on your own turn: Add greyed out, why in a note when tapped; your move picked on the board: Add again.
const { chromium, devices } = require('playwright'); const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const PORT = +(process.env.PORT || 8947), ROOT = path.join(__dirname, '..'), OUT = process.env.OUT;
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' }); process.on('exit', () => server.kill());
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8'), fail = [];
const check = (n, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ' — got ' + JSON.stringify(got))); if (!ok) fail.push(n); };
(async () => {
  await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 5'], viewport: { width: 412, height: 839 } })).newPage(); p.on('pageerror', e => { console.log('PAGE ERROR', e.message); fail.push('page error ' + e.message); });
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  await p.evaluate(async () => { await repStartersLoad(); screen = 'repertoire'; rep = { c: 'both', view: 'import', im: { path: [], q: '', src: 'open' } }; render(); });
  const tap = async s => { await p.locator(s).first().tap({ force: true }); await p.waitForTimeout(500); };
  const at = () => p.evaluate(() => ({ c: rep.lv.op.c, flip: repFlip(), off: document.getElementById('repAddLine').disabled || document.getElementById('repAddLine').getAttribute('aria-disabled') === 'true', why: (document.querySelector('.rep-why') || {}).innerText || '', txt: (document.querySelector('.rep-txt') || {}).innerText || '' }));
  await tap(`[data-go="King's Pawn Game"]`); await tap(`[data-add="King's Knight Opening"]`); let s = await at(); check('2. Nf3: from White\'s side, Add ready', s.c === 'w' && !s.flip && !s.off, s); await tap('#repLineBack');
  await tap(`[data-go="King's Knight Opening"]`); await tap(`[data-add="King's Knight Opening: Normal Variation"]`); s = await at(); check('2… Nc6: from Black\'s side, Add ready, no message', s.c === 'b' && s.flip && !s.off && !/Pick your move/.test(s.why), s);
  await tap('#repLineFlip'); s = await at(); check('flipped to White, on White\'s turn: Add greyed out, nothing said yet', s.c === 'w' && s.off && !s.why && !/Pick your move/.test(s.txt), s);
  await tap('#repAddLine'); await tap('#repLineBack + h1'); s = await at(); check('a tap elsewhere closes the note', !s.why, s);
  await tap('#repAddLine'); s = await at(); check('Add tapped: why, in a note, nothing added', !(await p.$('#raModal')) && /Can't add for White on White's turn\. Pick your move first\./.test(s.why), s);
  if (OUT) { await p.waitForTimeout(2500); await p.screenshot({ path: OUT + '/side-en.png' }); await p.evaluate(() => { settings.lang = 'fr'; setLanguage(); render(); }); await p.waitForTimeout(700); await p.screenshot({ path: OUT + '/side-fr.png' }); await p.evaluate(() => { settings.lang = 'en'; setLanguage(); render(); }); await p.waitForTimeout(400); }
  await tap('#board [data-sq="d2"]'); await tap('#board [data-sq="d4"]'); s = await at(); check('3. d4 picked: Add again', !s.off && !/Pick your move/.test(s.why), s);
  await tap('#repAddLine'); await tap('#raCommon'); const a = await p.evaluate(() => Object.entries(repLoad().sto).map(([k, v]) => k + '=' + v.n)); check('its common lines: the Scotch, White', a.join() === 'w|e4 e5 Nf3 Nc6 d4=Scotch Game', a);
  // the whole list: each on the side of its last move
  const bad = await p.evaluate(() => { const cat = openingCatalog(), out = []; rep.view = 'import'; for (const n of [...cat.best.keys()].filter((_, i) => i % 60 === 0)) { rep.view = 'import'; rep.im = { path: [], q: n, src: 'open' }; render(); const e = [...document.querySelectorAll('[data-add]')].find(x => x.dataset.add === n); if (!e) continue; e.click(); if ((rep.lv.op.sans.length % 2 ? 'w' : 'b') !== rep.lv.op.c) out.push(n); } return out; }); check('a sample of the whole list: the last move\'s side', !bad.length, bad);
  await b.close(); if (fail.length) { console.log('FAILED: ' + fail.join('; ')); process.exit(1); } console.log('all passed'); process.exit(0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
