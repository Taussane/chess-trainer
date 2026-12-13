// tests/repertoire_starter.js (node; needs playwright): the Opening trainer's starter repertoire (beta), the engine's
// checks stubbed (the most played kept):
//  - an empty repertoire: the welcome offers the starter; its steps (White, Black against 1. e4, against 1. d4), each
//    skippable; one opening picked: its common lines added, all from its first moves, one move of yours per position;
//  - Import › Openings, an opening's page: "Add its common lines" adds them for the colour that chooses it;
//  - Reset: a second tap empties it (still empty after a reload), the welcome again.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const PORT = 8771, ROOT = path.join(__dirname, '..');
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8');
const fail = [], check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ' — got ' + JSON.stringify(got))); if (!ok) fail.push(name); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 412, height: 915 } })).newPage();
  p.on('pageerror', e => fail.push('page error ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  const open = async () => { await p.goto(`http://localhost:${PORT}/beta/`); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
    await p.evaluate(() => { repEngineTop = async () => []; screen = 'repertoire'; rep = null; render(); }); await p.waitForTimeout(500); };
  await open();
  check('an empty repertoire: the starter offered', await p.evaluate(() => !!document.getElementById('repWWiz')), null);
  await p.click('#repWWiz');
  const s1 = await p.evaluate(() => [document.querySelector('.rep-wiz-q').textContent, document.querySelectorAll('[data-wz]').length]);
  check('step 1: as White, the openings to pick', s1[0] === 'As White, what do you play?' && s1[1] >= 8, s1);
  await p.click('[data-wz="Scotch Game"]'); await p.click('#wzSkip'); await p.click('#wzSkip');
  check('the summary: the Scotch only', await p.evaluate(() => document.querySelectorAll('.rep-wiz .card-title').length === 1 && !!document.getElementById('wzBuild')), null);
  await p.click('#wzBuild'); await p.waitForFunction(() => rep && rep.view !== 'wizard', null, { timeout: 120000 });
  const w = await p.evaluate(() => { const L = repChunks('w').map(x => x.key.split(' ')), own = new Map(); let clash = 0;
    for (const l of L) { const g = new Chess(); l.forEach((m, i) => { const k = repKey(g.fen()); if (i % 2 === 0) { if (own.has(k) && own.get(k) !== m) clash++; own.set(k, m); } g.move(m); }); }
    return { n: L.length, scotch: L.every(l => l.slice(0, 5).join(' ') === 'e4 e5 Nf3 Nc6 d4'), clash, black: repChunks('b').length }; });
  check('the Scotch added: its lines, from its moves, one move of yours per position', w.n >= 2 && w.scotch && !w.clash && !w.black, w);
  // Import: an opening's common lines at once
  await p.evaluate(() => { const cat = openingCatalog(), path = []; for (let x = cat.byName.get('Semi-Slav Defense'); x; x = x.up) path.unshift(x.name); rep.view = 'import'; rep.im = { path, q: '', src: 'open' }; render(); });
  await p.click('#repFamAdd'); await p.waitForFunction(() => !rep.im.busy, null, { timeout: 120000 });
  const ss = await p.evaluate(() => repChunks('b').map(x => x.key));
  check('Import: the Semi-Slav\'s common lines, for Black', ss.length >= 3 && ss.every(k => k.startsWith('d4 d5 c4 c6 Nf3 Nf6 Nc3 e6')), ss.length);
  // Reset
  await p.evaluate(() => { rep.view = 'review'; render(); }); await p.click('#repReset');
  const ask = await p.evaluate(() => [repChunks('w').length, document.getElementById('repReset').textContent]);
  check('Reset: a first tap asks', ask[0] > 0 && /Tap again/.test(ask[1]), ask);
  await p.click('#repReset'); await p.waitForTimeout(400);
  const rs = await p.evaluate(() => [repChunks('w').length, repChunks('b').length, !!document.getElementById('repWWiz'), rep.view, document.querySelector('h1') && document.querySelector('h1').textContent]);
  check('Reset: emptied, the welcome again', !rs[0] && !rs[1] && rs[2], rs);
  await open();
  check('Reset: still empty after a reload', await p.evaluate(() => !repChunks('w').length && !repChunks('b').length), null);
  await b.close(); server.kill();
  if (fail.length) { console.log('\n' + fail.map(f => 'FAIL ' + f).join('\n')); process.exit(1); }
  console.log('\nall passed');
})();
