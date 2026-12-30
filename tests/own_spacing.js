// Your games' Candidate moves and Move selection positions: the opponent's (never shown) don't take the place of yours,
// yours are at least OWN.mineSpacing apart, and what was found before stays. (A master game as yours, its pass made up:
// every position fits both rules.) SMP=file: real searches instead, to count (one [game, [[ply, move, top 5, its line]]] a line).
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), PORT = 8971; let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + ': ' + JSON.stringify(v)); };
(async () => {
  const s = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: R, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch();
  try {
    const p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.route('**/*', r => r.request().url().startsWith('http://localhost') ? r.continue() : r.abort());
    await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded);
    const run = (gid, me, real) => p.evaluate(([gid, me, real]) => {
      const sans = GAME_MOVES[gid].split(' ').filter(Boolean), c = new Chess(), l = {}, evals = sans.map(() => ({ cp: 0, mate: null })), R = real && new Map(real.map(r => [r[0], r]));
      const line = x => x.uci + ':' + (x.mate != null ? 'm' + x.mate : x.cp);
      for (let k = 0; k <= sans.length; k++) { const U = c.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')), gm = k < sans.length ? (m => { c.undo(); return m.from + m.to + (m.promotion || ''); })(c.move(sans[k])) : null;
        if (real) { const r = R.get(k); l[k] = r ? r[2].map(line).join(',') : U.length ? U[0] + ':0' : ''; }
        else { const T = [gm, ...U.filter(u => u !== gm)].filter(Boolean).slice(0, 5), v = [0, -12, -25, -100, -400]; l[k] = T.map((u, i) => u + ':' + v[i]).join(','); }
        if (k < sans.length) c.move(sans[k]); }
      const get = () => { const t0 = performance.now(), g = { id: 'T' + gid, white: 'a', black: 'b', me, year: 2026, speed: 'rapid', site: 'lichess', evalBy: 'pass', status: 'ready', sans, evals, pass: { v: PASS_V, l, pv: {} }, positions: [] };
        extractOwnPositions(g); const o = ownPositionsOf(g, new Set()), of = a => o.filter(x => x.acts.includes(a) && x.extra).map(x => x.ply); return { candidates: of('candidates'), final: of('final'), mine: o.filter(x => x.extra && (x.acts.includes('candidates') || x.acts.includes('final'))).every(x => x.side === me), ms: Math.round(performance.now() - t0) }; };
      const now = get(), keep = OWN.mineSpacing; OWN.mineSpacing = { candidates: Infinity, final: Infinity }; const before = get(); OWN.mineSpacing = keep; return { now, before };
    }, [gid, me, real || null]);
    if (process.env.SMP) { const t = {}; let n = 0; for (const f of process.env.SMP.split(',')) for (const l of fs.readFileSync(f, 'utf8').trim().split('\n')) { const [gid, rows] = JSON.parse(l);
        for (const me of ['w', 'b']) { const r = await run(gid, me, rows); n++; for (const w of ['before', 'now']) for (const a of ['candidates', 'final']) t[w + ' ' + a] = (t[w + ' ' + a] || 0) + r[w][a].length; } }
      for (const k in t) t[k] = +(t[k] / n).toFixed(2); console.log(n, 'games, a game:', t); }
    else for (const me of ['w', 'b']) { const r = await run('g340', me), gap = L => Math.min(...L.slice(1).map((x, i) => x - L[i]));
      for (const [a, min] of [['candidates', 6], ['final', 2]]) { check(`${me} ${a}: at least ${min} apart`, r.now[a].length > 3 && gap(r.now[a]) >= min, r.now[a]);
        check(`${me} ${a}: the ones from before all stay, with more`, r.before[a].every(x => r.now[a].includes(x)) && r.now[a].length > r.before[a].length, [r.before[a].length, r.now[a].length]); }
      check(me + ': only where you are to move', r.now.mine, [r.before.ms, r.now.ms]); }
    check('no page error', !errs.length, errs);
  } finally { await b.close(); s.kill(); }
  process.exit(bad ? 1 : 0);
})();
