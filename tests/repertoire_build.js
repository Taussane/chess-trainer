// tests/repertoire_build.js (node; needs playwright): an opening not worked out ahead (beta), on a phone, by taps; the
// engine's work stubbed (a few steps, then its lines), so the flow is what's checked, not the engine:
//  - the wizard's words; its last step: such an opening says its lines are worked out when added, no depths; its
//    cards not highlighted once tapped;
//  - Create: the ones worked out ahead added at once, straight to the trainer; the other shown there, with what
//    happens and its progress, and in Repertoire and Import › Openings while you go there; when done, its lines in,
//    a note, the card gone;
//  - Import › Openings, the Rapport-Jobava System, with e6: Add offers its common lines, one button (Solid), the
//    same wording; the same card, the same end.
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const PORT = 8772, ROOT = path.join(__dirname, '..');
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8');
const fail = [], check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ' — got ' + JSON.stringify(got))); if (!ok) fail.push(name); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 5'] })).newPage();
  p.on('pageerror', e => fail.push('page error ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto(`http://localhost:${PORT}/beta/`); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  await p.evaluate(async () => { repEngineTop = async () => [];
    // (the engine's work: steps you release one by one, then lines from the opening's moves)
    window.__go = 0; repStarterLines = async (c, sans, onStep) => { for (let i = 1; i <= 3; i++) { while (window.__go < i) await new Promise(r => setTimeout(r, 50)); onStep(i, i / 4); }
      while (window.__go < 4) await new Promise(r => setTimeout(r, 50)); const g = new Chess(); sans.forEach(m => g.move(m)); return g.moves().slice(0, 3).map(m => { const h = new Chess(g.fen()); h.move(m); return sans.concat([m, h.moves()[0]]); }); };   // (3 lines: any legal moves on)
    await repStartersLoad(); screen = 'repertoire'; rep = null; render(); });
  await p.waitForTimeout(500);
  const tap = async sel => { await p.waitForSelector(sel, { timeout: 30000 }); await p.tap(sel); await p.waitForTimeout(300); };
  const txt = () => p.evaluate(() => document.getElementById('app').innerText);
  const RJ = 'Rapport-Jobava System, with e6';
  // the wizard
  check('wizard: "Your repertoire can be completed later." alone', (await txt()).includes('Your repertoire can be completed later.') && !(await txt()).includes('opening by opening'), null);
  await tap('#wzMore');
  check('More as White: no note on Black\'s defences', !(await txt()).includes("White's own openings"), await txt());
  await p.fill('#wzQ', 'Rapport'); await p.waitForTimeout(300);
  await tap(`[data-wz="${RJ}"]`);
  await tap('#wzMore'); check('More as Black: no note on White\'s openings', !(await txt()).includes("Black's own defences"), null);
  await p.tap('#wzBack'); await p.waitForTimeout(300);
  await tap('[data-wz="Caro-Kann Defense"]'); await tap('#wzSkip');
  const t5 = await txt();
  check('last step: "How deep for each, you can change it later from Import."', t5.includes('How deep for each, you can change it later from Import.'), t5);
  const sum = await p.evaluate(() => [...document.querySelectorAll('.rep-wiz-sum')].map(c => [c.querySelector('.card-title').textContent, c.querySelectorAll('[data-wz-layer]').length, c.innerText.includes('Its common lines worked out when added (takes a minute or two).')]));
  check('last step: the Rapport-Jobava, not worked out ahead, says so, no depths; the Caro-Kann its depths', JSON.stringify(sum) === JSON.stringify([[RJ, 0, true], ['Caro-Kann Defense', 3, false]]), sum);
  const panel = await p.evaluate(() => { const d = document.createElement('div'); d.style.background = 'var(--panel)'; document.body.appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; });
  const box = await (await p.$('.rep-wiz-sum .card-title')).boundingBox(); await p.touchscreen.tap(box.x + 5, box.y + 5); await p.waitForTimeout(500);
  const bg = await p.evaluate(() => getComputedStyle(document.querySelector('.rep-wiz-sum')).backgroundColor);
  check('last step: a card tapped, not highlighted', bg === panel, [bg, panel]);
  // Create
  await tap('#wzBuild'); await p.waitForTimeout(500);
  const c1 = await p.evaluate(() => [rep.view, repChunks('b').length > 0, repChunks('w').length, [...document.querySelectorAll('.rep-builds .card-title')].map(x => x.textContent), document.querySelector('.rep-builds') && document.querySelector('.rep-builds').innerText]);
  check('Create: the Caro-Kann in at once, to the trainer; the Rapport-Jobava shown, what happens, its progress', c1[0] === 'train' && c1[1] && c1[2] === 0 && c1[3].join() === RJ && /Adding its common lines \(takes a minute or two\)\./.test(c1[4]) && !/\(\d+\)|checking/.test(c1[4]), c1);
  await p.evaluate(() => { window.__go = 2; }); await p.waitForTimeout(400);
  await tap('#repReview');
  const c2 = await p.evaluate(() => [document.querySelector('.rep-builds .card-title') && document.querySelector('.rep-builds .card-title').textContent, document.querySelector('.rep-builds .rep-prog') && document.querySelector('.rep-builds .rep-prog').getAttribute('aria-valuenow')]);
  check('Repertoire meanwhile: the same card, its progress moving', c2[0] === RJ && +c2[1] > 0, c2);
  await tap('#repImport');
  check('Import › Openings meanwhile: the same card, in Your openings', await p.evaluate(rj => [...document.querySelectorAll('.rep-depth .card-title')].some(x => x.textContent === rj), RJ), null);
  await p.evaluate(() => { window.__go = 4; }); await p.waitForFunction(() => !repBuilds.length, null, { timeout: 10000 }); await p.waitForTimeout(300);
  const c3 = await p.evaluate(() => [repChunks('w').length, document.querySelectorAll('.rep-prog').length, Object.values(repLoad().sto).map(v => v.n)]);
  check('done: its lines in, the card gone, the opening in Your openings', c3[0] === 3 && c3[1] === 0 && c3[2].includes('Rapport-Jobava System, with e6'), c3);
  // Import › Openings: Add on the Rapport-Jobava System, with e6 (after Reset of White: its lines out)
  await p.evaluate(rj => { const sto = repLoad().sto; const k = Object.keys(sto).find(k => k.startsWith('w|')); if (k) repSetDepth(k, -1); window.__go = 0;
    const cat = openingCatalog(), sans = cat.best.get(rj), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
    const op = { id: 'o|w|' + rj, kind: 'open', c: 'w', name: rj, sans: sans.slice(), k: repKey(g.fen()), san: sans[sans.length - 1], replies: {}, n: 0 };
    rep.view = 'line'; rep.lv = { id: op.id, op, ply: sans.length, from: 'import' }; rep.im = { path: [], q: '', src: 'open' }; render(); }, RJ);
  await tap('#repAddLine');
  const m = await p.evaluate(() => { const d = document.getElementById('raModal'); return d && [!!document.getElementById('raOne'), !d.querySelector('.ra-h') && !d.querySelector('.ra-note'), [...d.querySelectorAll('[data-ra-layer]')].map(x => [x.querySelector('.ra-t').textContent, x.querySelector('.ra-d') && x.querySelector('.ra-d').textContent].join(' / '))]; });
  check('Add on the Rapport-Jobava, with e6: this line, or one button "With its common lines", "Takes a minute or two." below as Just this line\'s, no heading or note', m && m[0] && m[1] && m[2].join() === 'With its common lines / Takes a minute or two.', m);
  await p.screenshot({ path: '/home/claude/work/addchoice.png' });
  await tap('[data-ra-layer]');
  const a1 = await p.evaluate(() => [rep.view, document.querySelector('.rep-depth .rep-prog') ? 1 : 0, repBuilds.length && repBuilds[0].layer]);
  check('Add them: back to Import, the same card with its progress, Solid', a1[0] === 'import' && a1[1] === 1 && a1[2] === 1, a1);
  await p.evaluate(() => { window.__go = 4; }); await p.waitForFunction(() => !repBuilds.length, null, { timeout: 10000 });
  check('done: its lines in, the same as from the wizard', await p.evaluate(() => repChunks('w').length) === 3, await p.evaluate(() => repChunks('w').map(x => x.key)));
  await b.close(); server.kill();
  if (fail.length) { console.log('\n' + fail.map(f => 'FAIL ' + f).join('\n')); process.exit(1); }
  console.log('\nall passed');
})();
