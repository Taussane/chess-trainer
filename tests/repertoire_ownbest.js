// tests/repertoire_ownbest.js (node; needs playwright): the common lines' moves (beta): yours the engine's best, not the
// most played among its sound moves (the Scotch after 3… d5: 4. Nxe5, though 4. exd5 is played more); theirs the most
// played. Lichess's figures and the engine's moves are stand-ins.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8791'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
const cj = fs.readFileSync(path.join(__dirname, '../vendor/chess.js/chess.js'), 'utf8');
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage();
  p.on('pageerror', e => fail.push('page error: ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto('http://localhost:8791/beta/');
  await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  const r = await p.evaluate(async () => {
    const at = s => { const g = new Chess(); s.split(' ').forEach(m => g.move(m)); return repKey(g.fen()); };
    const A = at('e4 e5 Nf3 Nc6 d4'), B = at('e4 e5 Nf3 Nc6 d4 d5');
    // (Lichess: after 3. d4, 3… exd4 and 3… d5; after 3… d5, 4. exd5 played most; then nothing more)
    const pop = { [A]: [['exd4', 5000], ['d5', 2000]], [B]: [['exd5', 900], ['Nxe5', 300], ['dxe5', 100]] };
    const moves = async fen => pop[repKey(fen)] || [];
    // (the engine: after 3… d5, 4. Nxe5 best, 4. exd5 and 4. dxe5 sound; after 3… exd4, 4. Nxd4)
    window.repEngineTop = async (fen, n) => { const k = repKey(fen); return k === B ? ['Nxe5', 'exd5', 'dxe5'].slice(0, n) : k === at('e4 e5 Nf3 Nc6 d4 exd4') ? ['Nxd4'].slice(0, n) : []; };
    repXBlank = true;
    const ls = await repStarterLinesX('w', 'e4 e5 Nf3 Nc6 d4'.split(' '), null, null, 0.01, moves);
    repXBlank = false;
    return ls.map(l => l.join(' '));
  });
  check('yours the engine\'s best (4. Nxe5 after 3… d5, not 4. exd5 played more); theirs the most played (3… exd4, 3… d5)',
    r.includes('e4 e5 Nf3 Nc6 d4 d5 Nxe5') && !r.some(l => /d5 exd5/.test(l)) && r.includes('e4 e5 Nf3 Nc6 d4 exd4 Nxd4'), r);
  await b.close(); server.kill();
  if (fail.length) { console.log('\nFAILED:', fail.join('; ')); process.exit(1); }
  console.log('\nall passed');
})();
