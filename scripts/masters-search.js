// More master positions for Candidate moves and Move selection (decided 30 December 2026): every position of every master game
// is looked at, for both exercises in the same search. Candidate moves 12 half-moves apart, Move selection 6, no other limit;
// the positions already in the app stay, the new ones go around them. The app's own rules, read from its source:
//  - both: moves 5 to 40, 4+ legal moves, not right after a capture that can simply be taken back, not in a mate already under way;
//  - Candidate moves: 3 or 4 good moves in the top 5, in two searches (sharp positions the engine changes its mind on go);
//  - Move selection: four moves of different grades (pickDistinct), the game move one of them.
// The app's engine, always the same result: a short look first (60,000 positions, 0.1 s) leaves out what's far from both rules,
// then 1 million (2 s), which grades the position in the app; Candidate moves' check, 300,000.
//
//   node scripts/masters-search.js 0/2 [MAX_MIN]    one per core (1/2 for the other). It goes on where it stopped, game after game,
//                                                   in a fixed shuffled order: stopped early, it still covers every period.
//   node scripts/masters-search.js status           games done, positions found, time left
//   node scripts/masters-search.js write            into the app: the pools, their evaluations, the positions of the day (added after
//                                                   the present ones, so no day changes). Then python3 scripts/build-site.py.
//                                                   Works at any point; run again after more games, it adds only what's new.
//                                                   DRY=1: only counts.
// Found positions: data/search/SHARD.jsonl, one game a line. Commit them on a side branch between sessions (the workspace goes).
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process'), R = path.join(__dirname, '..'), D = process.env.OUT || R + '/data/search';
const SPACE = { c: 12, f: 6 }, LOOK = 60000, FULL = 1000000, CHECK = 300000, GAME_MOVE = 200000;
const J = f => JSON.parse(fs.readFileSync(R + '/' + f, 'utf8')), load = f => { const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync(R + '/' + f, 'utf8') + ';if(typeof Chess!=="undefined")module.exports={Chess}')(m, m.exports); return m.exports; };
const { Chess } = load('vendor/chess.js/chess.js');
const app = fs.readFileSync(R + '/app/index.html', 'utf8'), fn = n => { const i = app.indexOf('\nfunction ' + n + '('); return app.slice(i, app.indexOf('\n}\n', i) + 3); }, line = n => app.match(new RegExp('^const ' + n + ' =.*$', 'm'))[0];
const { pickDistinct, winPercent, GRADE_LINES } = new Function(line('GRADE_LINES') + line('BAD_GRADES') + ['winPercent', 'labelFromWinDrop', 'lineGrade', 'pickDistinct'].map(fn).join('') + 'return { pickDistinct, winPercent, GRADE_LINES };')();
const win = l => winPercent(l.cp, l.mate), str = l => l.uci + ':' + (l.mate != null ? 'm' + l.mate : l.cp), parse = s => s.split(',').map(x => { const [uci, v] = x.split(':'); return v[0] === 'm' ? { uci, cp: null, mate: +v.slice(1) } : { uci, cp: +v, mate: null }; });
const goodOf = t => t.filter(l => win(t[0]) - win(l) < GRADE_LINES.ok).length;
const fitsC = t => t.length >= 5 && t[0].mate == null && [3, 4].includes(goodOf(t));
const fitsF = (t, gm, gl) => { const l = t.slice(); if (!l.some(x => x.uci === gm)) { if (!gl) return []; l.push(gl); } return pickDistinct(gm, l); };
const near = (k, x, n) => k.some(y => Math.abs(y - x) < n), keyOf = fen => fen.split(' ').slice(0, 4).join(' '), uci = m => m.from + m.to + (m.promotion || '');
const info = JSON.parse(fs.readFileSync(R + '/app/data/GAME_INFO.txt', 'utf8')), games = J('data/stats.json').games.filter(g => !(info[g.id] || {}).skip), sans = Object.fromEntries(games.map(g => [g.id, g.sans]));
const pools = () => { const P = JSON.parse(fs.readFileSync(R + '/app/data/POOLS.txt', 'utf8')), by = {}; for (const [k, a] of [['c', 'candidates'], ['f', 'final']]) for (const [g, p] of P[a]) ((by['g' + g] = by['g' + g] || { c: [], f: [] })[k]).push(p); return by; };
const read = () => { const o = {}; if (fs.existsSync(D)) for (const f of fs.readdirSync(D).sort()) if (/^\d+\.jsonl$/.test(f)) for (const l of fs.readFileSync(D + '/' + f, 'utf8').split('\n')) if (l) try { const x = JSON.parse(l); o[x[0]] = x; } catch (e) {} return o; };   // (a line cut short by a stop: its game is searched again)
const rand = s => () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const order = (() => { const r = rand(20261230); return games.map(g => [r(), g]).sort((a, b) => a[0] - b[0]).map(x => x[1]); })();
const cmd = process.argv[2] || 'status';

if (cmd === 'status') {
  const V = Object.values(read()), n = V.length, c = V.reduce((t, x) => t + x[1].filter(p => p[4]).length, 0), f = V.reduce((t, x) => t + x[1].filter(p => p[5]).length, 0), s = V.reduce((t, x) => t + x[2], 0), P = pools(), have = k => Object.values(P).reduce((t, x) => t + x[k].length, 0);
  console.log(`${n} of ${games.length} games. Found: Candidate moves ${c}, Move selection ${f} (in the app now: ${have('c')} and ${have('f')}).`);
  if (n) console.log(`At this rate, once all are done: about ${have('c') + Math.round(c / n * games.length)} and ${have('f') + Math.round(f / n * games.length)}. Left: about ${(s / n * (games.length - n) / 2 / 3600).toFixed(1)} h on 2 cores.`);
} else if (cmd === 'write') {
  const V = read(), P = pools(), pj = J('data/pools.json'), C3 = J('data/candidates-3.json'), M = J('master-evals.json'), seen = { c: new Set(pj.pools.candidates.map(e => e.key)), f: new Set(pj.pools.final.map(e => e.key)) }, addF = [], day = []; let addC = 0;
  for (const g of order) { if (!V[g.id]) continue; const ch = new Chess(), W = new Map(V[g.id][1].map(x => [x[0], x])), kept = P[g.id] || { c: [], f: [] }, num = +g.id.slice(1);
    for (let k = 0; k < g.sans.length; k++) { const x = W.get(k), fen = x && ch.fen(), mv = ch.move(g.sans[k]); if (!x) continue; const [, top, gl, depth, c, f] = x, key = keyOf(fen), t = parse(top), gm = uci(mv);
      if (c && fitsC(t) && !seen.c.has(key) && !near(kept.c, k, SPACE.c)) { seen.c.add(key); kept.c.push(k); C3.push([num, k, goodOf(t), top, depth]); addC++; }
      const four = f && !seen.f.has(key) && !near(kept.f, k, SPACE.f) ? fitsF(t, gm, gl && parse(gm + ':' + gl)[0]) : [];
      if (four.length === 4) { seen.f.add(key); kept.f.push(k); addF.push({ key, fen, moveNo: +fen.split(' ')[5], side: fen.split(' ')[1], metrics: {}, game: g.id, ply: k }); if (four[0] === gm) day.push([num, k]);
        M[key] = [t.slice(0, 3).map(l => l.uci), t[0].cp, t[0].mate, top, gl || null, depth]; } } }
  console.log(`${Object.keys(V).length} games searched. New: Candidate moves ${addC}, Move selection ${addF.length} (${day.length} for the position of the day).`);
  if (process.env.DRY) process.exit();
  const byGame = (a, b) => a[0] - b[0] || a[1] - b[1], num = e => [+e.game.slice(1), e.ply]; C3.sort(byGame); fs.writeFileSync(R + '/data/candidates-3.json', '[\n' + C3.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
  const r = rand(20261230); for (let i = day.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [day[i], day[j]] = [day[j], day[i]]; }
  const put = (n, f) => { const p = R + '/app/data/' + n + '.txt', o = JSON.parse(fs.readFileSync(p, 'utf8')); f(o); fs.writeFileSync(p, JSON.stringify(o)); };
  pj.pools.final = pj.pools.final.concat(addF).sort((a, b) => byGame(num(a), num(b))); fs.writeFileSync(R + '/data/pools.json', JSON.stringify(pj, null, 1) + '\n');
  put('POOLS', o => { o.final = pj.pools.final.map(num); }); put('DAILY', o => { o.final = o.final.concat(day); }); fs.writeFileSync(R + '/master-evals.json', JSON.stringify(M));
  console.log(execFileSync('node', [R + '/scripts/candidates-pool.js']).toString().trim());   // (Candidate moves' pool, its easier ones, its positions of the day)
} else {
  const [SH, N] = cmd.split('/').map(Number), END = Date.now() + 60000 * (+process.argv[3] || 1e6); if (!(N > 0 && SH < N)) { console.log('0/2 and 1/2, status or write'); process.exit(1); }
  fs.mkdirSync(D, { recursive: true }); const F = D + '/' + SH + '.jsonl', done = read(), P = pools(), pass = J('master-pass.json');
  if (fs.existsSync(F) && !/(^|\n)$/.test(fs.readFileSync(F, 'utf8'))) fs.appendFileSync(F, '\n');
  const e = spawn('node', [R + '/vendor/stockfish/stockfish-19-lite-single.js']); let buf = '', cb = () => {};
  e.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { cb(buf.slice(0, i)); buf = buf.slice(i + 1); } });
  const go = (fen, n, nodes, moves) => new Promise(res => { const L = {}; let depth = 0;
    cb = l => { const x = l.match(/ depth (\d+) .*multipv (\d+) score (cp|mate) (-?\d+).* pv (\S+)/); if (x) { if (x[2] === '1') depth = +x[1]; L[x[2]] = { uci: x[5], cp: x[3] === 'cp' ? +x[4] : null, mate: x[3] === 'mate' ? +x[4] : null }; }
      if (l.startsWith('bestmove')) res({ depth, l: Object.values(L).sort((a, b) => win(b) - win(a)) }); };
    e.stdin.write(`ucinewgame\nsetoption name MultiPV value ${n}\nposition fen ${fen}\ngo nodes ${nodes} depth 20${moves ? ' searchmoves ' + moves.join(' ') : ''}\n`); });
  // the game move outside the top 5: placed by how far it is below the best of the top 3, never above the 5th (as final-evals.js, the app's knownEval)
  const place = async (fen, top, gm) => { const t3 = top.slice(0, 3).map(l => l.uci), s = (await go(fen, 4, GAME_MOVE * 4, [gm, ...t3])).l, g = s.find(l => l.uci === gm); if (!g || g.mate != null && g.mate < 0) return g || null;
    const ref = Math.max(...s.filter(l => t3.includes(l.uci)).map(win)), v = Math.max(0.1, Math.min(99.9, win(top[top.length - 1]), win(top[0]) - Math.max(0, ref - win(g)))) / 100; return { uci: gm, mate: null, cp: Math.round(Math.log(v / (1 - v)) / 0.00368208) }; };
  (async () => {
    e.stdin.write('uci\nisready\n'); await new Promise(r => cb = l => l.startsWith('readyok') && r()); let n = 0;
    for (let i = SH; i < order.length && Date.now() < END; i += N) {
      const g = order[i]; if (done[g.id]) continue; const t0 = Date.now(), ps = (pass[g.id] || '').split(' '), mate = k => /:m/.test(ps[k] || ''), have = P[g.id] || { c: [], f: [] }, kc = have.c.slice(), kf = have.f.slice(), out = [], list = [], c = new Chess(); let prev = null;
      for (let k = 0; k < g.sans.length && k < 80; k++) { const mv = c.moves({ verbose: true }), ok = k >= 8 && mv.length >= 4 && !(prev && prev.captured && mv.some(x => x.to === prev.to && x.captured)) && !(mate(k - 1) && mate(k)), fen = c.fen(); prev = c.move(g.sans[k]); if (!prev) break; if (ok) list.push([k, fen, uci(prev)]); }
      const r = rand(+g.id.slice(1) * 7919 + 1); r(); const c0 = 8 + Math.floor(r() * SPACE.c), f0 = 8 + Math.floor(r() * SPACE.f);   // (a random start in each game, so they aren't all the opening's first positions)
      for (const [k, fen, gm] of list) {
        const needC = k >= c0 && !near(kc, k, SPACE.c), needF = k >= f0 && !near(kf, k, SPACE.f); if (!needC && !needF) continue;
        const q = (await go(fen, 5, LOOK)).l, d = q.map(l => win(q[0]) - win(l)); if (q.length < 2) continue;
        const mayC = needC && q.length >= 5 && d[2] < 4 && d[4] > 1.5, mayF = needF && d[1] < 6 && (d[d.length - 1] > 4 || !q.some(l => l.uci === gm)); if (!mayC && !mayF) continue;
        const s = await go(fen, 5, FULL), t = s.l, isC = mayC && fitsC(t) && fitsC((await go(fen, 5, CHECK)).l); let isF = false, gl = null;
        if (needF && (t.some(l => l.uci === gm) || win(t[0]) - win(t[1]) < GRADE_LINES.inaccuracy)) { if (!t.some(l => l.uci === gm)) gl = await place(fen, t, gm); isF = fitsF(t, gm, gl).length === 4; }
        if (isC) kc.push(k); if (isF) kf.push(k); if (isC || isF) out.push([k, t.map(str).join(','), gl ? str(gl).split(':')[1] : null, s.depth, isC ? 1 : 0, isF ? 1 : 0]);
      }
      fs.appendFileSync(F, JSON.stringify([g.id, out, Math.round((Date.now() - t0) / 1000)]) + '\n'); n++;
    }
    console.log(`shard ${SH}/${N}: ${n} games done this time`); e.kill(); process.exit();
  })();
}
