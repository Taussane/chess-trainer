// Candidate moves' master positions, checked a second time (3 s, against 1 s in candidates-search.js; both by the app's own
// engine, depth 20 at most): kept only when 3 or 4 of the top 5 are still good, so sharp positions where the engine keeps
// changing its mind go. The longer search's top 5 is what the app ships and grades with (candidates-pool.js).
// Usage: node scripts/candidates-verify.js SHARD/N MAX_MIN   (it goes on where it stopped; finder/.cache/verify-SHARD.jsonl)
//        node scripts/candidates-verify.js write             (then writes data/candidates-3.json again, with the kept ones)
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), R = path.join(__dirname, '..'), D = R + '/finder/.cache', SRC = R + '/data/candidates-3.json';
const win = l => l.mate != null ? (l.mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.00368208 * l.cp)), rows = JSON.parse(fs.readFileSync(SRC));
const read = () => { const o = {}; for (const f of fs.readdirSync(D)) if (/^verify-\d+\.jsonl$/.test(f)) for (const l of fs.readFileSync(D + '/' + f, 'utf8').split('\n')) if (l) { const x = JSON.parse(l); o[x[0] + ':' + x[1]] = x; } return o; };
if (process.argv[2] === 'write') {
  const V = read(), done = rows.filter(r => V[r[0] + ':' + r[1]]), out = done.map(r => V[r[0] + ':' + r[1]]).filter(x => x[2] === 3 || x[2] === 4);
  fs.writeFileSync(SRC, '[\n' + out.map(r => JSON.stringify(r)).join(',\n') + '\n]\n'); console.log(`${done.length} of ${rows.length} checked, ${out.length} kept`); process.exit();
}
const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8') + ';if(typeof Chess!=="undefined")module.exports={Chess}')(m, m.exports); const { Chess } = m.exports;
const [SH, N] = process.argv[2].split('/').map(Number), END = Date.now() + 60000 * (+process.argv[3] || 1e6), sans = Object.fromEntries(JSON.parse(fs.readFileSync(R + '/data/stats.json')).games.map(g => [g.id, g.sans]));
const e = spawn('node', [R + '/vendor/stockfish/stockfish-19-lite-single.js']); let buf = '', cb = () => {};
e.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { cb(buf.slice(0, i)); buf = buf.slice(i + 1); } });
(async () => {
  e.stdin.write('uci\nsetoption name MultiPV value 5\nisready\n'); await new Promise(r => cb = l => l.startsWith('readyok') && r());
  const V = read(); let s = 77; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, order = rows.map(r => [rnd(), r]).sort((a, b) => a[0] - b[0]).map(x => x[1]); let n = 0, k = 0;
  for (let i = SH; i < order.length && Date.now() < END; i += N) {
    const r = order[i]; if (V[r[0] + ':' + r[1]]) continue; const c = new Chess(), S = sans['g' + r[0]]; for (let j = 0; j < r[1]; j++) c.move(S[j]);
    const L = {}; let depth = 0; await new Promise(res => { cb = l => { const x = l.match(/ depth (\d+) .*multipv (\d+) score (cp|mate) (-?\d+).* pv (\S+)/); if (x) { depth = +x[1]; L[x[2]] = { uci: x[5], cp: x[3] === 'cp' ? +x[4] : null, mate: x[3] === 'mate' ? +x[4] : null }; } if (l.startsWith('bestmove')) res(); }; e.stdin.write(`position fen ${c.fen()}\ngo movetime 3000 depth 20\n`); });
    const t = Object.values(L).sort((a, b) => win(b) - win(a)), good = t.filter(l => win(t[0]) - win(l) < 2.5).length; n++; if (good === 3 || good === 4) k++;
    fs.appendFileSync(`${D}/verify-${SH}.jsonl`, JSON.stringify([r[0], r[1], good, t.map(l => l.uci + ':' + (l.mate != null ? 'm' + l.mate : l.cp)).join(','), depth]) + '\n');
  }
  console.log(`shard ${SH}: ${n} checked, ${k} kept`); e.kill(); process.exit();
})();
