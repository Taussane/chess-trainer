// Move selection's master positions: the evaluation that chooses their four moves and grades them (the beta): the top 5,
// and the game move when it's outside. The same search as Candidate moves' positions (depth 20 at most).
// A number of positions looked at instead of a time (1 million: 3 s on the workspace), and a cleared memory before each
// position: the same result on any run, however busy the machine.
// Usage: node scripts/final-evals.js SHARD/N MAX_MIN   (it goes on where it stopped; finder/.cache/final-SHARD.jsonl)
//        node scripts/final-evals.js write             (then final-evals.json, and app/data/FINAL_NEW.txt: which positions
//        fit the beta's rule, by the app's own code (pickDistinct), and the beta's positions of the day, both exercises: the
//        game move the engine's best, whatever the evaluation, shuffled once)
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), R = path.join(__dirname, '..'), D = R + '/finder/.cache'; fs.mkdirSync(D, { recursive: true });
const FULL = 1000000, AGAIN = 800000, K = 0.00368208, win = l => l.mate != null ? (l.mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-K * l.cp));
const str = l => l.uci + ':' + (l.mate != null ? 'm' + l.mate : l.cp);
const read = () => { const o = {}; for (const f of fs.readdirSync(D)) if (/^final-\d+\.jsonl$/.test(f)) for (const l of fs.readFileSync(D + '/' + f, 'utf8').split('\n')) if (l) { const x = JSON.parse(l); o[x[0]] = x; } return o; };
const P = JSON.parse(fs.readFileSync(R + '/data/pools.json')).pools, sans = Object.fromEntries(JSON.parse(fs.readFileSync(R + '/data/stats.json')).games.map(g => [g.id, g.sans]));
const jobs = P.final;
const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8') + ';if(typeof Chess!=="undefined")module.exports={Chess}')(m, m.exports); const { Chess } = m.exports;
if (process.argv[2] === 'write') {
  const V = read(), f = {}; let miss = 0;
  for (const e of jobs) { const x = V[e.key]; if (!x) { miss++; continue; } f[e.key] = [x[1], x[2] && x[2].split(':')[1], x[3]]; }   // (the game move's value alone, as master-evals.json)
  fs.writeFileSync(R + '/final-evals.json', JSON.stringify(f));
  // the app's own rule, read from its source
  const app = fs.readFileSync(R + '/app/index.html', 'utf8'), fn = n => { const i = app.indexOf('\nfunction ' + n + '('); return app.slice(i, app.indexOf('\n}\n', i) + 3); }, line = n => app.match(new RegExp('^const ' + n + ' =.*$', 'm'))[0];
  const { pickDistinct } = new Function(line('GRADE_LINES') + line('BAD_GRADES') + ['winPercent', 'labelFromWinDrop', 'lineGrade', 'pickDistinct'].map(fn).join('') + 'return { pickDistinct };')();
  const parse = s => s.split(',').map(x => { const [uci, v] = x.split(':'); return v[0] === 'm' ? { uci, cp: null, mate: +v.slice(1) } : { uci, cp: +v, mate: null }; }), day = [];
  const refs = JSON.parse(fs.readFileSync(R + '/app/data/POOLS.txt', 'utf8')).final, at = Object.fromEntries(jobs.map(e => [e.game.slice(1) + ':' + e.ply, e]));
  const fit = refs.map(r => { const e = at[r.join(':')], x = e && f[e.key]; if (!x) return '0'; const l = parse(x[0]), mv = new Chess(e.fen).move(sans[e.game][e.ply]), gm = mv.from + mv.to + (mv.promotion || ''); if (x[1]) l.push(parse(gm + ':' + x[1])[0]);
    const four = pickDistinct(gm, l); if (!four.length) return '0'; if (four[0] === gm) day.push(r); return '1'; }).join('');
  let seed = 20261225; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const C = JSON.parse(fs.readFileSync(R + '/candidates-evals.json')), dayC = P.candidates.filter(e => { const mv = new Chess(e.fen).move(sans[e.game][e.ply]); return parse(C[e.key][3])[0].uci === mv.from + mv.to + (mv.promotion || ''); }).map(e => [+e.game.slice(1), e.ply]);
  for (const a of [day, dayC]) for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  fs.writeFileSync(R + '/app/data/FINAL_NEW.txt', JSON.stringify({ fit, day, dayC }));
  console.log(Object.keys(f).length, 'Move selection,', miss, 'missing;', fit.split('1').length - 1, 'fit,', day.length, 'for the position of the day, and', dayC.length, 'of Candidate moves'); process.exit();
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
