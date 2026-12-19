// tests/repertoire_rare.js (node; needs playwright): a rare line's common lines (beta), on a phone, by taps. Signed in
// with Lichess, whose games there are too few (1. e4 Na6 2. h4 Nb4 3. a3: a few games a position): the engine's moves
// take over, so it gets its lines, not just itself. Lichess and the engine stubbed (a few games a position; the
// engine's moves: the first legal ones), so the walk is what's checked, not the engine's choices.
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const PORT = 8774, ROOT = path.join(__dirname, '..');
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8'), { Chess } = require(path.join(ROOT, 'vendor/chess.js/chess.js'));
const fail = [], check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ' — got ' + JSON.stringify(got))); if (!ok) fail.push(name); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 5'] })).newPage();
  p.on('pageerror', e => fail.push('page error ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' });
    if (u.includes('explorer.lichess.ovh')) { const fen = new URL(u).searchParams.get('fen'), g = new Chess(fen).moves().sort(); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ moves: g.slice(0, 2).map((san, i) => ({ san, white: 3 - i, draws: 0, black: 2 })) }) }); }
    return r.abort(); });
  await p.goto(`http://localhost:${PORT}/beta/`); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  await p.evaluate(async () => {
    lichessAuth = { username: 'me', token: 't' };
    const legal = fen => new Chess(fen).moves().sort();
    repEngMoves = async fen => legal(fen).slice(0, 3).map((m, i) => [m, [600000, 300000, 100000][i]]);
    repEngineTop = async (fen, n) => legal(fen).slice(0, n);
    await repStartersLoad(); screen = 'repertoire'; rep = null; render(); });
  const sans = 'e4 Na6 h4 Nb4 a3'.split(' ');
  await p.evaluate(sans => { const g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
    const op = { id: 'o|w|custom', kind: 'open', c: 'w', name: 'Custom', sans, k: repKey(g.fen()), san: sans[sans.length - 1], replies: {}, n: 0 };
    rep = { c: 'w', drill: null, view: 'line', lv: { id: op.id, op, ply: sans.length, from: 'import' }, im: { path: [], q: '', src: 'open' } }; render(); }, sans);
  await p.waitForSelector('#repAddLine'); await p.tap('#repAddLine'); await p.waitForTimeout(300);
  await p.tap('[data-ra-layer]'); await p.waitForFunction(() => !repBuilds.length, null, { timeout: 120000 }); await p.waitForTimeout(300);
  const r = await p.evaluate(() => [repChunks('w').length, repChunks('w').map(x => x.key).slice(0, 4)]);
  check('a rare line (1. e4 Na6 2. h4 Nb4 3. a3), Lichess with a few games a position: the engine\'s moves take over, its common lines in (more than itself)', r[0] > 3, r);
  await b.close(); server.kill();
  if (fail.length) { console.log('\n' + fail.map(f => 'FAIL ' + f).join('\n')); process.exit(1); }
  console.log('\nall passed');
})();
