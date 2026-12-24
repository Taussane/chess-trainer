// Move selection's four moves from the evaluations shipped with the app (master-evals.json), for every master position:
// the game move read as itself, so no extra search before the four moves show; four moves, three steps apart or more (spreadOf).
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const s = spawn('python3', ['-m', 'http.server', '8931'], { cwd: R, stdio: 'ignore' }), cj = fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8');
const P = JSON.parse(fs.readFileSync(R + '/data/pools.json')).pools.final;
(async () => { await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), p = await b.newPage();
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto('http://localhost:8931/'); await p.waitForFunction(() => masterEvals && Object.keys(masterEvals).length > 1000);
  const o = await p.evaluate(P => { const o = { n: 0, bad: [], few: 0 };
    for (const x of P) { const c = new Chess(), m = GAME_MOVES[x.game].split(' ').filter(Boolean); for (let i = 0; i < x.ply; i++) c.move(m[i]); const h = c.move(m[x.ply]), q = { key: x.key, hist: { uci: h.from + h.to + (h.promotion || '') } }, src = quickTop(q); o.n++;
      if (!src || !src.lines.some(l => l.uci === q.hist.uci)) { o.bad.push(x.key); continue; }
      const best = winPercent(src.lines[0].cp, src.lines[0].mate), u = pickFinalUcis(q, src);
      if (u.length !== 4 || new Set(u.map(v => { const l = src.lines.find(z => z.uci === v); return v === src.lines[0].uci ? 'best' : spreadOf(best - winPercent(l.cp, l.mate)); })).size < 3) o.few++; } return o; }, P);
  await b.close(); s.kill(); const ok = o.n > 3000 && !o.bad.length && !o.few;
  console.log(ok ? 'ok   ' + o.n + ' positions: the game move read from the shipped evaluations, four moves, three steps apart or more' : 'FAIL ' + JSON.stringify([o.n, o.bad.length, o.few, o.bad.slice(0, 2)])); process.exit(ok ? 0 : 1);
})().catch(e => { console.log('FAIL', e); s.kill(); process.exit(1); });
