// A game Lichess analysed: the explorer's Statistics (accuracy, Inaccuracy, Mistake, Blunder) against the figures Lichess
// itself gives for it (tests/data/lichess-analysed.json: real games, imported as a player's are, by their PGN).
// (Tried on 42: 41 the same; in the other, the two engines didn't agree on a mate in 7.)
// The page's own engine gives the best moves where a mate comes or goes (the only place they count).
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PORT = 8960, GAMES = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/lichess-analysed.json'), 'utf8'));
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8');
(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(); let bad = 0;
  try {
    const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.goto(`http://localhost:${PORT}/`); await p.waitForTimeout(2500);
    const got = await p.evaluate(async games => {
      const out = [];
      for (const { pgn } of games) {
        myGames = []; myGamesLoaded = true; importPgnText(pgn, true, 'Taussane');
        const g = myGames[0]; if (!g) { out.push(null); continue; }
        const d = gameData('mine', g.id), G = { fens: d.fens, moves: d.moves, E: d.E, src: 'mine', id: g.id, sans: d.sans };
        const L = d.fens.length - 1, c = new Chess(d.fens[L]);
        if (!d.E[L] && c.in_checkmate()) d.E[L] = { cp: null, mate: d.fens[L].split(' ')[1] === 'w' ? -1 : 1, best: null };
        for (let k = 0; k < L; k++) if (d.E[k] && d.E[k].mate != null || d.E[k + 1] && d.E[k + 1].mate != null) { const v = await reviewSearch(d.fens[k]); if (v) d.E[k] = { ...d.E[k], best: reviewEntry(v, d.fens[k]).best }; }
        const box = document.createElement('div'); box.innerHTML = gameStatsHtml({ game: G });
        const row = l => { const s = [...box.querySelectorAll('.l')].find(x => x.textContent === l); return [parseInt(s.previousElementSibling.textContent), parseInt(s.nextElementSibling.textContent)]; };
        const R = ['Accuracy', 'Inaccuracy', 'Mistake', 'Blunder'].map(row); out.push({ w: R.map(x => x[0]), b: R.map(x => x[1]) });
      }
      return out;
    }, GAMES);
    GAMES.forEach((g, i) => { const same = JSON.stringify(got[i]) === JSON.stringify(g.expected); if (!same) { bad++; console.log('FAIL', g.id, 'app', JSON.stringify(got[i]), 'Lichess', JSON.stringify(g.expected)); } });
    if (errs.length) { bad++; console.log('FAIL page errors', errs.slice(0, 3)); }
    if (!GAMES.length) { bad++; console.log('FAIL no games'); }
    console.log(bad ? `FAILED: ${bad}` : 'PASS', `${GAMES.length - bad} of ${GAMES.length} games as Lichess's`);
  } finally { await b.close(); server.kill(); }
  process.exit(bad ? 1 : 0);
})();
