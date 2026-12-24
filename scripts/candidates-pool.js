// Candidate moves' new master positions (always three moves; the beta's, CAND3 in the app), from data/candidates-3.json
// (scripts/candidates-search.js's finds, checked by candidates-verify.js: [game number, half-moves, good moves, top 5, depth]). Writes:
//  - the app's /*CAND3*/ block: pool, [game, half-moves, good moves] (exhibition games left out); daily, the positions of
//    the day: the game move is the engine's best, the best within ±400 cp, shuffled once (a fixed seed), as scripts/daily.js;
//  - candidates-evals.json: each position's top 5, as master-evals.json (what the review grades with: knownTop).
// Usage: node scripts/candidates-pool.js, then python3 scripts/build-site.py
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8') + ';if(typeof Chess!=="undefined")module.exports={Chess}')(m, m.exports); const { Chess } = m.exports;
const rows = JSON.parse(fs.readFileSync(R + '/data/candidates-3.json')), sans = Object.fromEntries(JSON.parse(fs.readFileSync(R + '/data/stats.json')).games.map(g => [g.id, g.sans]));
const info = JSON.parse(fs.readFileSync(R + '/app/data/GAME_INFO.txt', 'utf8')), evals = {}, pool = [], daily = [], by = {};
rows.forEach(r => (by[r[0]] = by[r[0]] || []).push(r));
for (const g in by) {
  if ((info['g' + g] || {}).skip) continue; const c = new Chess(), S = sans['g' + g], want = new Map(by[g].map(r => [r[1], r]));
  for (let k = 0; k < S.length; k++) {
    const fen = c.fen(), mv = c.move(S[k]), r = want.get(k); if (!r) continue;
    const top = r[3].split(',').map(x => x.split(':')), v = top[0][1]; pool.push(r.slice(0, 3));
    evals[fen.split(' ').slice(0, 4).join(' ')] = [top.slice(0, 3).map(x => x[0]), v[0] === 'm' ? null : +v, v[0] === 'm' ? +v.slice(1) : null, r[3], null, r[4] || null];   // (the last: the search's depth)
    if (mv.from + mv.to + (mv.promotion || '') === top[0][0] && v[0] !== 'm' && Math.abs(+v) <= 400) daily.push([r[0], r[1]]);
  }
}
let seed = 20261224; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let i = daily.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [daily[i], daily[j]] = [daily[j], daily[i]]; }
fs.writeFileSync(R + '/app/data/CAND3.txt', JSON.stringify({ pool, daily })); fs.writeFileSync(R + '/candidates-evals.json', JSON.stringify(evals));
console.log(pool.length, 'positions,', daily.length, 'for the position of the day,', Object.keys(evals).length, 'evaluations');
