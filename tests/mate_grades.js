// A mate missed or allowed is graded by Lichess's own rules on every screen that grades a move (lila, Advice.scala, written
// out again here on its own), and the scores follow the grades.
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), PORT = 8963, cj = fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8'); let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ': ' + JSON.stringify(v))); };
const wc = cp => 2 / (1 + Math.exp(-0.00368208 * cp)) - 1, by = v => v > 999 ? 'Inaccuracy' : v > 700 ? 'Mistake' : 'Blunder';
const lichess = (b, a) => { // null: no error
  if (b.mate == null && a.mate == null) { const d = wc(b.cp) - wc(a.cp) + 1e-9; return d >= 0.3 ? 'Blunder' : d >= 0.2 ? 'Mistake' : d >= 0.1 ? 'Inaccuracy' : null; }
  if (b.mate == null) return a.mate < 0 ? by(-b.cp) : null;
  return b.mate > 0 && !(a.mate > 0) ? by(a.mate != null ? 0 : a.cp) : null; };
(async () => {
  const s = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: R, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), errs = [];
  try {
    const p = await b.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.goto(`http://localhost:${PORT}/`); await p.waitForTimeout(2000);
    const M = m => ({ cp: null, mate: m }), C = c => ({ cp: c, mate: null }), pairs = [];
    for (const v of [300, 500, 650, 700, 701, 750, 900, 999, 1000, 1100]) { pairs.push([M(3), C(v)], [C(-v), M(-4)]); }
    pairs.push([M(3), M(-2)], [M(3), M(6)], [M(-3), M(-2)], [M(3), C(-200)], [C(900), M(5)], [C(20), C(-34)], [C(20), C(-40)], [C(0), C(-120)], [C(0), C(-400)], [C(0), C(-10)], [C(50), M(-1)]);
    const got = await p.evaluate(async pairs => {
      const W = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', B = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', keep = repEval, out = [];
      const flip = e => e.mate != null ? { cp: null, mate: -e.mate } : { cp: -e.cp, mate: null };
      for (const [x, y] of pairs) for (const [fen, u1, u2, san] of [[W, 'e2e4', 'a2a3', 'a3'], [B, 'e7e5', 'a7a6', 'a6']]) {
        const w = fen === W, lines = [{ uci: u1, ...x }, { uci: u2, ...y }], V = e => w ? e : flip(e), r = {};
        r.exercise = moveOutcome(fen, u2, { lines }).label; r.review = reviewLabel(V(x), V(y), w ? 'w' : 'b', false).label;
        r.line = repMoveGrade(fen, san, lines).label;
        repEval = async () => ({ lines }); r.proposal = (await repGradeAsync(fen, san)).label; repEval = keep;
        const c = new Chess(fen), mv = c.move(san), fa = c.fen(); let badge = null; const kb = repBadgeAt; repBadgeAt = (m, l) => { badge = l; };
        explorerEvals[fen] = { status: 'done', data: { lines: [lines[0]] } }; explorerEvals[fa] = { status: 'done', data: { lines: [{ uci: 'x', ...flip(y) }] } }; repMoveBadge(fen, mv); repBadgeAt = kb; delete explorerEvals[fen]; delete explorerEvals[fa]; r.badge = badge;
        r.pick = pickAccuracyPct([{ uci: u2 }], { lines }); const cp = { a: moverScore(x), b: moverScore(y) }; r.rank = [rankAccuracyPct(['a', 'b'], cp), rankAccuracyPct(['b', 'a'], cp)];
        out.push(r);
      }
      return out; }, pairs);
    const wrong = [], score = []; got.forEach((g, i) => { const [x, y] = pairs[i >> 1], L = lichess(x, y), all = [g.exercise, g.review, g.line, g.proposal, g.badge];
      if (!all.every(l => L ? l === L : ['Good', 'Ok'].includes(l))) wrong.push([x, y, L, all]);
      if (L && (g.pick !== 0 || g.rank[0] !== 100 || g.rank[1] !== 0)) score.push([x, y, L, g.pick, g.rank]); });
    check(`exercises, game review, the trainer's lines, proposals and badges: Lichess's grade in ${pairs.length} cases, both colours`, !wrong.length, wrong.slice(0, 4));
    check('scores: an Inaccuracy or worse earns nothing, a mate missed or allowed too', !score.length, score.slice(0, 4));
    check('no page error', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e); } finally { await b.close(); s.kill(); }
  console.log(bad ? 'FAILED ' + bad : 'all passed'); process.exit(bad ? 1 : 0);
})();
