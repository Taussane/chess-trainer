// Move selection's master positions: the evaluation that chooses their four moves and grades them: the top 5,
// and the game move when it's outside. The same search as Candidate moves' positions (depth 20 at most).
// A number of positions looked at instead of a time (1 million: 3 s on the workspace), and a cleared memory before each
// position: the same result on any run, however busy the machine.
// Usage: node scripts/final-evals.js SHARD/N MAX_MIN   (it goes on where it stopped; finder/.cache/final-SHARD.jsonl)
//        node scripts/final-evals.js write             (then: master-evals.json's evaluations, the pool with only the positions
//        that fit the rule, by the app's own code (pickDistinct), and the positions of the day: those where the game move is the
//        engine's best, whatever the evaluation, shuffled once). Then candidates-pool.js (it drops the evaluations no exercise
//        uses) and python3 scripts/build-site.py
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), R = path.join(__dirname, '..'), D = R + '/finder/.cache'; fs.mkdirSync(D, { recursive: true });
const FULL = 1000000, AGAIN = 800000, K = 0.00368208, win = l => l.mate != null ? (l.mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-K * l.cp));
const str = l => l.uci + ':' + (l.mate != null ? 'm' + l.mate : l.cp);
const read = () => { const o = {}; for (const f of fs.readdirSync(D)) if (/^final-\d+\.jsonl$/.test(f)) for (const l of fs.readFileSync(D + '/' + f, 'utf8').split('\n')) if (l) { const x = JSON.parse(l); o[x[0]] = x; } return o; };
const P = JSON.parse(fs.readFileSync(R + '/data/pools.json')).pools, sans = Object.fromEntries(JSON.parse(fs.readFileSync(R + '/data/stats.json')).games.map(g => [g.id, g.sans]));
const jobs = P.final;
const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8') + ';if(typeof Chess!=="undefined")module.exports={Chess}')(m, m.exports); const { Chess } = m.exports;
if (process.argv[2] === 'write') {
  const V = read(), miss = jobs.filter(e => !V[e.key]).length; if (miss) { console.log(miss, 'positions not searched yet: run the search first'); process.exit(1); }
  // the app's own rule, read from its source
  const app = fs.readFileSync(R + '/app/index.html', 'utf8'), fn = n => { const i = app.indexOf('\nfunction ' + n + '('); return app.slice(i, app.indexOf('\n}\n', i) + 3); }, line = n => app.match(new RegExp('^const ' + n + ' =.*$', 'm'))[0];
  const { pickDistinct } = new Function(line('GRADE_LINES') + line('BAD_GRADES') + ['winPercent', 'labelFromWinDrop', 'lineGrade', 'pickDistinct'].map(fn).join('') + 'return { pickDistinct };')();
  const parse = s => s.split(',').map(x => { const [uci, v] = x.split(':'); return v[0] === 'm' ? { uci, cp: null, mate: +v.slice(1) } : { uci, cp: +v, mate: null }; }), day = [], M = JSON.parse(fs.readFileSync(R + '/master-evals.json'));
  const keep = jobs.filter(e => { const [, top, g, depth] = V[e.key], l = parse(top), mv = new Chess(e.fen).move(sans[e.game][e.ply]), gm = mv.from + mv.to + (mv.promotion || ''), v = g && g.split(':')[1]; if (v) l.push(parse(gm + ':' + v)[0]);
    const four = pickDistinct(gm, l), a = parse(top); if (!four.length) return false; if (four[0] === gm) day.push([+e.game.slice(1), e.ply]);
    M[e.key] = [a.slice(0, 3).map(x => x.uci), a[0].cp, a[0].mate, top, v || null, depth]; return true; });
  let seed = 20261225; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = day.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [day[i], day[j]] = [day[j], day[i]]; }
  const put = (n, f) => { const p = R + '/app/data/' + n + '.txt', o = JSON.parse(fs.readFileSync(p, 'utf8')); f(o); fs.writeFileSync(p, JSON.stringify(o)); };
  put('POOLS', o => { o.final = keep.map(e => [+e.game.slice(1), e.ply]); }); put('DAILY', o => { o.final = day; });
  const pj = R + '/data/pools.json', all = JSON.parse(fs.readFileSync(pj, 'utf8')); all.pools.final = keep; fs.writeFileSync(pj, JSON.stringify(all, null, 1) + '\n'); fs.writeFileSync(R + '/master-evals.json', JSON.stringify(M));
  console.log(jobs.length, 'positions searched,', keep.length, 'fit,', day.length, 'for the position of the day'); process.exit();
}
const [SH, N] = process.argv[2].split('/').map(Number), END = Date.now() + 60000 * (+process.argv[3] || 1e6);
const e = spawn('node', [R + '/vendor/stockfish/stockfish-19-lite-single.js']); let buf = '', cb = () => {};
e.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { cb(buf.slice(0, i)); buf = buf.slice(i + 1); } });
const go = (fen, n, nodes, moves) => new Promise(res => { const L = {}; let depth = 0;
  cb = l => { const x = l.match(/ depth (\d+) .*multipv (\d+) score (cp|mate) (-?\d+).* pv (\S+)/); if (x) { if (x[2] === '1') depth = +x[1]; L[x[2]] = { uci: x[5], cp: x[3] === 'cp' ? +x[4] : null, mate: x[3] === 'mate' ? +x[4] : null }; }
    if (l.startsWith('bestmove')) res({ depth, l: Object.values(L).sort((a, b) => win(b) - win(a)) }); };
  e.stdin.write(`ucinewgame\nsetoption name MultiPV value ${n}\nposition fen ${fen}\ngo nodes ${nodes} depth 20${moves ? ' searchmoves ' + moves.join(' ') : ''}\n`); });
// a move outside the top 5, placed by how far it is below the best of its three best, never above its last (the app's knownEval)
const place = (top, s, ucis) => { const t3 = top.slice(0, 3).map(l => l.uci), ref = Math.max(...s.l.filter(l => t3.includes(l.uci)).map(win)), best = win(top[0]), last = win(top[top.length - 1]);
  return s.l.filter(l => ucis.includes(l.uci)).map(l => { if (l.mate != null && l.mate < 0) return l; const v = Math.max(0.1, Math.min(99.9, last, best - Math.max(0, ref - win(l)))) / 100; return { uci: l.uci, mate: null, cp: Math.round(Math.log(v / (1 - v)) / K) }; }); };
(async () => {
  e.stdin.write('uci\nisready\n'); await new Promise(r => cb = l => l.startsWith('readyok') && r());
  const V = read(); let n = 0;
  for (let i = SH; i < jobs.length && Date.now() < END; i += N) {
    const p = jobs[i]; if (V[p.key]) continue;
    const s = await go(p.fen, 5, FULL), c = new Chess(p.fen), mv = c.move(sans[p.game][p.ply]), gm = mv.from + mv.to + (mv.promotion || '');
    let g = null; if (!s.l.some(l => l.uci === gm)) { const t3 = s.l.slice(0, 3).map(l => l.uci); g = str(place(s.l, await go(p.fen, 4, AGAIN, [gm, ...t3]), [gm])[0]); }
    const row = [p.key, s.l.map(str).join(','), g, s.depth];
    fs.appendFileSync(`${D}/final-${SH}.jsonl`, JSON.stringify(row) + '\n'); n++;
  }
  console.log(`shard ${SH}: ${n} done`); e.kill(); process.exit();
})();
