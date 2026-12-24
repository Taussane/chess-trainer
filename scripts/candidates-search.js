// Candidate moves' master positions (rule decided 23 December 2026: always three moves to find): 3 or 4 good moves (Best or
// Good: under 2.5 points of winning chances lost) among the engine's top 5, never all 5. The general rules as before
// (moves 5 to 40, 4+ legal moves, not right after a capture that can simply be taken back, not in a mate already under way),
// 12 half-moves apart, 3 a game at most. The app's own engine, 1 s a position, depth 20 at most (a 0.2 s look first
// leaves out the positions far from the rule).
// Usage: node scripts/candidates-search.js SHARD/N MAX_MIN   (run one per core; it goes on where it stopped)
// Writes finder/.cache/cand/<game>.json: [{ ply, key, fen, top: "e2e4:25,…", good }], one file per game.
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), R = path.join(__dirname, '..');
const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8') + ';if(typeof Chess!=="undefined")module.exports={Chess}')(m, m.exports); const { Chess } = m.exports;
const [SH, N] = (process.argv[2] || '0/1').split('/').map(Number), END = Date.now() + 60000 * (+process.argv[3] || 1e6), OUT = R + '/finder/.cache/cand'; fs.mkdirSync(OUT, { recursive: true });
const GOOD = 2.5, SPACE = 12, PER_GAME = 3, win = l => l.mate != null ? (l.mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.00368208 * l.cp));
const e = spawn('node', [R + '/vendor/stockfish/stockfish-19-lite-single.js']); let buf = '', cb = () => {};
e.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { cb(buf.slice(0, i)); buf = buf.slice(i + 1); } });
const go = (fen, ms) => new Promise(r => { const L = {}; cb = l => { const x = l.match(/ multipv (\d+) score (cp|mate) (-?\d+).* pv (\S+)/); if (x) L[x[1]] = { uci: x[4], cp: x[2] === 'cp' ? +x[3] : null, mate: x[2] === 'mate' ? +x[3] : null }; if (l.startsWith('bestmove')) r(Object.values(L).sort((a, b) => win(b) - win(a))); }; e.stdin.write(`position fen ${fen}\ngo movetime ${ms} depth 20\n`); });
(async () => {
  e.stdin.write('uci\nsetoption name MultiPV value 5\nisready\n'); await new Promise(r => cb = l => l.startsWith('readyok') && r());
  const games = JSON.parse(fs.readFileSync(R + '/data/stats.json')).games, pass = JSON.parse(fs.readFileSync(R + '/master-pass.json')), seen = new Set(); let hits = 0, n = 0, done = 0;
  // (the games in a fixed shuffled order, so a run stopped early still covers every period)
  let s = 20261223; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, order = games.map((g, i) => [rnd(), g]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  for (let gi = SH; gi < order.length; gi += N) {
    const g = order[gi], f = `${OUT}/${g.id}.json`; if (fs.existsSync(f)) { done++; continue; } if (Date.now() > END) break;
    const c = new Chess(), P = (pass[g.id] || '').split(' '), list = []; let prev = null;
    for (let k = 0; k < g.sans.length; k++) {
      const fen = c.fen(), no = (k >> 1) + 1, mv = c.moves({ verbose: true });
      if (no >= 5 && no <= 40 && mv.length >= 4 && !(prev && prev.captured && mv.some(x => x.to === prev.to && x.captured)) && P[k] && !/:m/.test(P[k])) list.push({ ply: k, fen });
      prev = c.move(g.sans[k]); if (!prev) break;
    }
    const kept = []; let i = list.length ? Math.floor(Math.random() * Math.min(12, list.length)) : 0;
    for (; i < list.length && kept.length < PER_GAME; i++) {
      const x = list[i], key = x.fen.split(' ').slice(0, 4).join(' '); if (seen.has(key) || kept.length && x.ply - kept[kept.length - 1].ply < SPACE) continue;
      const q = await go(x.fen, 200), d = q.map(l => win(q[0]) - win(l)); n++; if (q.length < 5 || d[2] > 4 || d[4] < 1.5) continue;
      const t = await go(x.fen, 1000); if (t.length < 5 || t[0].mate != null) continue; const good = t.filter(l => win(t[0]) - win(l) < GOOD).length;
      if (good < 3 || good > 4) continue;
      seen.add(key); kept.push({ ply: x.ply, key, fen: x.fen, top: t.map(l => l.uci + ':' + (l.mate != null ? 'm' + l.mate : l.cp)).join(','), good }); hits++;
    }
    fs.writeFileSync(f, JSON.stringify(kept)); done++;
  }
  console.log(`shard ${SH}: ${done} games done, this run ${n} positions looked at, ${hits} kept`); e.kill(); process.exit();
})();
