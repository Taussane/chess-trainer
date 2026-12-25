// The master positions' stored evaluations: what the app grades with, on every device (no search while you play).
//  - Candidate moves: every legal move outside the top 5 (candidates-evals.json has the top 5): all of them quickly, then
//    the best six again, each with the three best moves, and placed by how far it is below them (as the app's knownEval);
//    never above the 3rd move, so the review's top 3 is always the one that chose the position;
//  - Move selection: the top 5, and the game move when it's outside: the same search as Candidate moves' (depth 20 at most).
// A number of positions looked at instead of a time (1 million: 3 s on the workspace), and a cleared memory before each
// position: the same result on any run, however busy the machine.
// Usage: node scripts/stored-evals.js SHARD/N MAX_MIN   (it goes on where it stopped; finder/.cache/stored-SHARD.jsonl)
//        node scripts/stored-evals.js write             (then candidates-rest.json and final-evals.json)
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), R = path.join(__dirname, '..'), D = R + '/finder/.cache'; fs.mkdirSync(D, { recursive: true });
const FULL = 1000000, LOOK = 330000, AGAIN = 800000, K = 0.00368208, win = l => l.mate != null ? (l.mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-K * l.cp));
const str = l => l.uci + ':' + (l.mate != null ? 'm' + l.mate : l.cp), parse = s => s.split(',').map(x => { const [uci, v] = x.split(':'); return v[0] === 'm' ? { uci, cp: null, mate: +v.slice(1) } : { uci, cp: +v, mate: null }; });
const read = () => { const o = {}; for (const f of fs.readdirSync(D)) if (/^stored-\d+\.jsonl$/.test(f)) for (const l of fs.readFileSync(D + '/' + f, 'utf8').split('\n')) if (l) { const x = JSON.parse(l); o[x[0] + x[1]] = x; } return o; };
const P = JSON.parse(fs.readFileSync(R + '/data/pools.json')).pools, C = JSON.parse(fs.readFileSync(R + '/candidates-evals.json')), sans = Object.fromEntries(JSON.parse(fs.readFileSync(R + '/data/stats.json')).games.map(g => [g.id, g.sans]));
const jobs = P.candidates.map(e => ['c', e]).concat(P.final.map(e => ['f', e]));
if (process.argv[2] === 'write') {
  const V = read(), c = {}, f = {}; let miss = 0;
  for (const [a, e] of jobs) { const x = V[a + e.key]; if (!x) { miss++; continue; } if (a === 'c') c[e.key] = x[2]; else f[e.key] = x.slice(2); }
  fs.writeFileSync(R + '/candidates-rest.json', JSON.stringify(c)); fs.writeFileSync(R + '/final-evals.json', JSON.stringify(f));
  console.log(Object.keys(c).length, 'Candidate moves,', Object.keys(f).length, 'Move selection,', miss, 'missing'); process.exit();
}
const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8') + ';if(typeof Chess!=="undefined")module.exports={Chess}')(m, m.exports); const { Chess } = m.exports;
const [SH, N] = process.argv[2].split('/').map(Number), END = Date.now() + 60000 * (+process.argv[3] || 1e6);
const e = spawn('node', [R + '/vendor/stockfish/stockfish-19-lite-single.js']); let buf = '', cb = () => {};
e.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { cb(buf.slice(0, i)); buf = buf.slice(i + 1); } });
const go = (fen, n, nodes, moves) => new Promise(res => { const L = {}; let depth = 0;
  cb = l => { const x = l.match(/ depth (\d+) .*multipv (\d+) score (cp|mate) (-?\d+).* pv (\S+)/); if (x) { if (x[2] === '1') depth = +x[1]; L[x[2]] = { uci: x[5], cp: x[3] === 'cp' ? +x[4] : null, mate: x[3] === 'mate' ? +x[4] : null }; }
    if (l.startsWith('bestmove')) res({ depth, l: Object.values(L).sort((a, b) => win(b) - win(a)) }); };
  e.stdin.write(`ucinewgame\nsetoption name MultiPV value ${n}\nposition fen ${fen}\ngo nodes ${nodes} depth 20${moves ? ' searchmoves ' + moves.join(' ') : ''}\n`); });
// moves outside the top 5, placed by how far they are below the best of its three best, never above its `cap`th
const place = (top, s, ucis, cap) => { const t3 = top.slice(0, 3).map(l => l.uci), ref = Math.max(...s.l.filter(l => t3.includes(l.uci)).map(win)), best = win(top[0]), last = win(top[Math.min(cap, top.length) - 1]);
  return s.l.filter(l => ucis.includes(l.uci)).map(l => { if (l.mate != null && l.mate < 0) return l; const v = Math.max(0.1, Math.min(99.9, last, best - Math.max(0, ref - win(l)))) / 100; return { uci: l.uci, mate: null, cp: Math.round(Math.log(v / (1 - v)) / K) }; }); };
(async () => {
  e.stdin.write('uci\nisready\n'); await new Promise(r => cb = l => l.startsWith('readyok') && r());
  const V = read(); let n = 0;
  for (let i = SH; i < jobs.length && Date.now() < END; i += N) {
    const [a, p] = jobs[i]; if (V[a + p.key]) continue; let row;
    if (a === 'c') {
      const top = parse(C[p.key][3]), t3 = top.slice(0, 3).map(l => l.uci), rest = new Chess(p.fen).moves({ verbose: true }).map(x => x.from + x.to + (x.promotion || '')).filter(u => !top.some(l => l.uci === u));
      let out = [];
      if (rest.length) {
        const all = await go(p.fen, rest.length + 3, LOOK, rest.concat(t3)), near = all.l.map(l => l.uci).filter(u => rest.includes(u)).slice(0, 6), again = await go(p.fen, near.length + 3, AGAIN, near.concat(t3));
        out = place(top, again, near, 3).concat(place(top, all, rest.filter(u => !near.includes(u)), 3)); }
      if (out.length !== rest.length) { console.log('incomplete', p.key, out.length, rest.length); }
      row = [a, p.key, out.map(str).join(',')];
    } else {
      const s = await go(p.fen, 5, FULL), c = new Chess(p.fen), mv = c.move(sans[p.game][p.ply]), gm = mv.from + mv.to + (mv.promotion || '');
      let g = null; if (!s.l.some(l => l.uci === gm)) { const t3 = s.l.slice(0, 3).map(l => l.uci); g = str(place(s.l, await go(p.fen, 4, AGAIN, [gm, ...t3]), [gm], 5)[0]); }
      row = [a, p.key, s.l.map(str).join(','), g, s.depth];
    }
    fs.appendFileSync(`${D}/stored-${SH}.jsonl`, JSON.stringify(row) + '\n'); n++;
  }
  console.log(`shard ${SH}: ${n} done`); e.kill(); process.exit();
})();
