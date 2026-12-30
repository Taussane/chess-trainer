// Candidate moves' master positions (always three moves to find), from data/candidates-3.json (scripts/candidates-search.js's
// finds, checked by candidates-verify.js: [game number, half-moves, good moves, top 5, depth]). Writes:
//  - into the app: its pool (/*POOLS*/; exhibition games left out), the easier ones shown first (/*STARTERS*/: 4 good moves),
//    the positions of the day (/*DAILY*/: the game move is the engine's best, shuffled once, a fixed seed);
//  - data/pools.json (candidates), candidates-evals.json (each position's top 5 and depth: what grades it, knownTop);
//  - master-evals.json without the positions no other exercise uses.
// Usage: node scripts/candidates-pool.js, then python3 scripts/build-site.py
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8') + ';if(typeof Chess!=="undefined")module.exports={Chess}')(m, m.exports); const { Chess } = m.exports;
const rows = JSON.parse(fs.readFileSync(R + '/data/candidates-3.json')), sans = Object.fromEntries(JSON.parse(fs.readFileSync(R + '/data/stats.json')).games.map(g => [g.id, g.sans]));
const info = JSON.parse(fs.readFileSync(R + '/app/data/GAME_INFO.txt', 'utf8')), evals = {}, pool = [], daily = [], list = [], starters = [], by = {};
rows.forEach(r => (by[r[0]] = by[r[0]] || []).push(r));
for (const g in by) {
  if ((info['g' + g] || {}).skip) continue; const c = new Chess(), S = sans['g' + g], want = new Map(by[g].map(r => [r[1], r]));
  for (let k = 0; k < S.length; k++) {
    const fen = c.fen(), mv = c.move(S[k]), r = want.get(k); if (!r) continue;
    const top = r[3].split(',').map(x => x.split(':')), v = top[0][1], key = fen.split(' ').slice(0, 4).join(' ');
    pool.push([r[0], r[1]]); if (r[2] === 4) starters.push(r[0] + ':' + r[1]);
    list.push({ game: 'g' + g, ply: r[1], key, fen, moveNo: +fen.split(' ')[5], side: fen.split(' ')[1], metrics: { goodMoves: r[2] } });
    evals[key] = [top.slice(0, 3).map(x => x[0]), v[0] === 'm' ? null : +v, v[0] === 'm' ? +v.slice(1) : null, r[3], null, r[4] || null];   // (the last: the search's depth)
    if (mv.from + mv.to + (mv.promotion || '') === top[0][0]) daily.push([r[0], r[1]]);
  }
}
let seed = 20261224; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let i = daily.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [daily[i], daily[j]] = [daily[j], daily[i]]; }
// (the positions of the day already in the app keep their order, new ones after them: no day changes)
{ const id = e => e.join(':'), now = new Set(daily.map(id)), old = JSON.parse(fs.readFileSync(R + '/app/data/DAILY.txt', 'utf8')).candidates.filter(e => now.has(id(e))), had = new Set(old.map(id)); daily.splice(0, daily.length, ...old, ...daily.filter(e => !had.has(id(e)))); }
const D = R + '/app/data/', put = (n, f) => { const o = JSON.parse(fs.readFileSync(D + n + '.txt', 'utf8')); f(o); fs.writeFileSync(D + n + '.txt', JSON.stringify(o)); };
put('POOLS', o => { o.candidates = pool; }); put('STARTERS', o => { o.candidates = starters; }); put('DAILY', o => { o.candidates = daily; });
const pj = R + '/data/pools.json', P = JSON.parse(fs.readFileSync(pj, 'utf8')); P.pools.candidates = list; fs.writeFileSync(pj, JSON.stringify(P, null, 1) + '\n');
fs.writeFileSync(R + '/candidates-evals.json', JSON.stringify(evals));
const mf = R + '/master-evals.json', M = JSON.parse(fs.readFileSync(mf, 'utf8')), used = new Set([...P.pools.final, ...P.pools.imbalances].map(e => e.key)), n0 = Object.keys(M).length;
for (const k in M) if (!used.has(k)) delete M[k]; fs.writeFileSync(mf, JSON.stringify(M));
console.log(pool.length, 'positions,', starters.length, 'easier ones,', daily.length, 'for the position of the day; master-evals.json', n0, '->', Object.keys(M).length);
