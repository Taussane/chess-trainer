// tests/repertoire_engine.js (node; needs playwright): the common lines built with the real engine (the other common
// lines tests stand it in): the Italian from the owner's builder's rules, Lichess a stand-in (the engine's top 3 moves,
// fewer games deeper): several lines, every move a real move name, your moves and their replies the engine's.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8796'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
const cj = fs.readFileSync(path.join(__dirname, '../vendor/chess.js/chess.js'), 'utf8');
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage();
  p.on('pageerror', e => fail.push('page error: ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto('http://localhost:8796/beta/');
  await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded && sfState === 'ready', null, { timeout: 120000 });
  const r = await p.evaluate(async () => {
    const top = await repEngineTop(new Chess().fen(), 3, true);
    const xm = async fen => { const d = (+fen.split(' ')[5]) * 2; if (d > 14) return []; const t = await repEngineTop(fen, 3); return t.map((m, i) => [m, Math.round(50000 / Math.pow(2.5, d / 2) / (i + 1))]); };
    REP_LAYERS.splice(0, 3, 0.3, 0.2, 0.12);   // (a small tree: a minute, not four)
    const ls = (await repStarterLinesX('w', 'e4 e5 Nf3 Nc6 Bc4'.split(' '), null, null, xm)).l.map(l => l[0].split(' '));
    const legal = ls.every(l => { const g = new Chess(); return l.every(m => typeof m === 'string' && g.move(m)); });
    return { top, n: ls.length, legal, some: ls.slice(0, 4).map(l => l.join(' ')) };
  });
  check('the engine\'s top moves: move names', r.top.length >= 1 && r.top.every(m => typeof m === 'string' && /^[NBRQK]?[a-h]?[1-8]?x?[a-h][1-8]|^O-O/.test(m)), r.top);
  check('the Italian built: several lines, every move legal', r.n >= 3 && r.legal, r);
  await b.close(); server.kill();
  if (fail.length) { console.log('\nFAILED:', fail.join('; ')); process.exit(1); }
  console.log('\nall passed');
})();
