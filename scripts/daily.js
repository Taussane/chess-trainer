// The position of the day's candidates (node scripts/daily.js): master positions where the game move is the
// engine's best move (master-evals.json's first), so the champion's move is the answer.
//  - Move selection: the best move clearly ahead of the second (60 cp or more), the position not already won
//    (the best within ±400 cp);
//  - Candidate moves: 2 or more good moves (decentMoves), the best within ±400 cp.
// Each list is shuffled once (a fixed seed: the same order for everyone) and written into app/index.html
// (/*DAILY*/ … /*END DAILY*/) as [game number, ply]. The app takes Move selection's on even days, Candidate
// moves' on odd ones (days since 2026-12-12), in order.
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8'), m = { exports: {} };
new Function('module', 'exports', src + ';module.exports=module.exports.Chess?module.exports:{Chess};')(m, m.exports);
const Chess = m.exports.Chess || global.Chess;
const pools = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pools.json'), 'utf8')).pools;
const evals = JSON.parse(fs.readFileSync(path.join(ROOT, 'master-evals.json'), 'utf8'));
const games = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/stats.json'), 'utf8')).games.map(g => [g.id, g.sans]));
const cps = e => Object.fromEntries((e[3] || '').split(',').filter(Boolean).map(x => { const [u, v] = x.split(':'); return [u, +v]; }));
const pick = (list, test) => list.filter(p => {
  const e = evals[p.key]; if (!e || !e[0] || !e[0][0]) return false;
  const sans = games[p.game], c = new Chess(p.fen), mv = sans && c.move(sans[p.ply]); if (!mv) return false;
  const uci = mv.from + mv.to + (mv.promotion || ''); if (uci !== e[0][0]) return false;
  const v = cps(e), best = v[uci]; if (best == null || Math.abs(best) > 400) return false;
  return test(p, v, best);
}).map(p => [+p.game.slice(1), p.ply]);
const final = pick(pools.final, (p, v, best) => { const rest = Object.entries(v).filter(([u]) => u !== Object.keys(v)[0]).map(([, x]) => x); return rest.length && best - Math.max(...rest) >= 60; });
const candidates = pick(pools.candidates, p => (p.metrics || {}).decentMoves >= 2);
let seed = 20261212; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const out = { final: shuffle(final), candidates: shuffle(candidates) };
const app = path.join(ROOT, 'app/index.html'); let html = fs.readFileSync(app, 'utf8');
const block = `/*DAILY*/${JSON.stringify(out)}/*END DAILY*/`;
html = /\/\*DAILY\*\/[\s\S]*?\/\*END DAILY\*\//.test(html) ? html.replace(/\/\*DAILY\*\/[\s\S]*?\/\*END DAILY\*\//, block) : html;
fs.writeFileSync(app, html);
console.log('Move selection', out.final.length, '· Candidate moves', out.candidates.length, html.includes(block) ? '(written)' : '(no /*DAILY*/ block in the app yet)');
