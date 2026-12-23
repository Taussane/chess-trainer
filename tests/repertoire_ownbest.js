// tests/repertoire_ownbest.js (node; needs playwright): the common lines' moves (beta): yours the engine's best, or in a
// close call (within 0.2 of a pawn) the most played; never a weaker one more played (the Scotch after 3… d5: 4. Nxe5, though 4. exd5 is played more); theirs the
// engine's good ones, its best though seldom played, and the most played one; no other. Lichess's figures and the engine's moves are stand-ins.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8907'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
const cj = fs.readFileSync(path.join(__dirname, '../vendor/chess.js/chess.js'), 'utf8');
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage();
  p.on('pageerror', e => fail.push('page error: ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto('http://localhost:8907/beta/');
  await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  const r = await p.evaluate(async () => {
    const at = s => { const g = new Chess(); s.split(' ').forEach(m => g.move(m)); return repKey(g.fen()); };
    const A = at('e4 e5 Nf3 Nc6 d4'), B = at('e4 e5 Nf3 Nc6 d4 d5');
    // (Lichess: after 3. d4, 3… exd4 and 3… d5; after 3… d5, 4. exd5 played most; then nothing more)
    const C = at('e4 e5 Nf3 Nc6 d4 exd4');
    const pop = { [A]: [['exd4', 5000], ['d5', 2000], ['Bb4', 1500]], [B]: [['exd5', 900], ['Nxe5', 300], ['dxe5', 100]], [C]: [['Bc4', 3000], ['Nxd4', 1000]] };
    const moves = async fen => pop[repKey(fen)] || [];
    // (the engine: after 3… d5, 4. Nxe5 best, 4. exd5 and 4. dxe5 sound; after 3… exd4, 4. Nxd4)
    // (after 3. d4: 3… Nf6 the engine's best though seldom played, 3… exd4 and 3… d5 good, 3… Bb4 played but not good)
    // (in hundredths of a pawn; after 3… exd4, 4. Bc4 a close call (0.08 behind 4. Nxd4) and more played: picked)
    const E = { [A]: [['Nf6', 40], ['exd4', 30], ['d5', 0]], [B]: [['Nxe5', 77], ['exd5', 31], ['dxe5', 25]], [C]: [['Nxd4', 38], ['Bc4', 30]], [at('e4 e5 Nf3 Nc6 d4 Nf6')]: [['dxe5', 50]] };
    window.repEngineTop = async (fen, n, sound) => { const l = E[repKey(fen)] || [], m = sound === true ? 80 : sound || 1e9; return l.filter(x => l[0][1] - x[1] <= m).slice(0, n).map(x => x[0]); };
    window.repEngMoves = async fen => { const l = E[repKey(fen)] || []; return Object.assign(l.filter(x => l[0][1] - x[1] <= 80).map((x, i, a) => [x[0], Math.round(1e6 / a.length)]), { eng: true }); };   // (after your move, nothing more: the line ends there)
    return (await repStarterLinesX('w', 'e4 e5 Nf3 Nc6 d4'.split(' '), null, null, moves)).l.map(l => l[0]);
  });
  check('yours the engine\'s best (4. Nxe5 after 3… d5, not 4. exd5 played more: 0.46 behind)', r.includes('e4 e5 Nf3 Nc6 d4 d5 Nxe5') && !r.some(l => /d5 exd5/.test(l)), r);
  check('a close call (within 0.2 of a pawn): the most played (4. Bc4, 0.08 behind 4. Nxd4)', r.includes('e4 e5 Nf3 Nc6 d4 exd4 Bc4'), r);
  check('theirs: the good ones (3… exd4, 3… d5), the engine\'s best though seldom played (3… Nf6); not 3… Bb4, played but not good',
    ['exd4', 'd5'].every(m => r.some(l => l.startsWith('e4 e5 Nf3 Nc6 d4 ' + m))) && r.includes('e4 e5 Nf3 Nc6 d4 Nf6 dxe5') && !r.some(l => /d4 Bb4/.test(l)), r);
  await b.close(); server.kill();
  if (fail.length) { console.log('\nFAILED:', fail.join('; ')); process.exit(1); }
  console.log('\nall passed');
})();
