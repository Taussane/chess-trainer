// tests/repertoire_rules.js (node; needs playwright): how an opening's common lines are worked out (repStarterLinesX,
// agreed 21 December 2026), one check per rule, on a made-up opening tree (every position: 8 replies, their shares
// falling; the engine's best the 8th, seldom played), and on the shipped file and Import together.
const { lichess } = require('./lib/lichess_fake.js'), { start, check, at } = require('./lib/journey.js');
(async () => { const T = await start(8909), D = await T.device('/beta/', lichess(), { signedIn: false }), p = D.p; at('');
  const r = await p.evaluate(async () => { const real = repEngineTop, calls = { n: 0 };
    const share = [30, 22, 16, 12, 8, 6, 4, 0.2], big = async fen => { calls.n++; return new Chess(fen).moves().sort().slice(0, 8).map((m, i) => [m, Math.round(share[i] * 1e6)]); };
    repEngineTop = async (fen, n) => { const m = new Chess(fen).moves().sort(); return fen.split(' ')[1] === 'w' ? m.slice(0, n) : [m[Math.min(7, m.length - 1)]]; };
    const pg = [], base = 'e4 e5 Nf3 Nc6 d4'.split(' '), o = await repStarterLinesX('w', base, (i, f) => pg.push(f), null, big), dep = [o.lv[0], o.lv[1], o.l.map(l => l[0])];
    const few = await repStarterLinesX('w', base, null, null, async fen => (await big(fen)).map(([m, n]) => [m, fen.split(' ')[5] > 4 ? 10 : n]));
    // Import, beside another move of yours there: the same lines
    const own = o.l[0][0].split(' '), g = new Chess(); own.slice(0, 6).forEach(m => g.move(m)); const other = g.moves().find(m => m !== own[6]);
    repLoad(); repAddLinesBulk('w', [own.slice(0, 6).concat(other)]); lichessAuth = { username: 'me', token: 't' }; const mix = repXMoves; repXMoves = big;
    const imp = await repStarterLines('w', base, null, 2); repXMoves = mix;
    // Lichess not reached: the engine's moves, the same rules
    repXMoves = async () => null; repXDown = 0; repEngMoves = async fen => Object.assign((await big(fen)).slice(0, 5), { eng: true }); const off = await repStarterLinesX('w', base, null, null, repMixMoves); let strict = ''; try { await repStarterLinesX('w', base); } catch (e) { strict = e.message; } repXMoves = mix; lichessAuth = null;
    // the London, two ways
    const lon = await repStarterLinesX('w', repStarterBases('w', 'd4 d5 Bf4'.split(' ')), null, null, big); repEngineTop = real;
    const list = openingCatalog().best.get('London System');
    return { pg, dep, w: o.l.map(l => l[1]), few: few.l.map(l => l[0]), same: imp.map(l => l.join(' ')).sort().join('|') === dep[2].slice().sort().join('|'), kept: repChunks('w').some(x => x.sans[6] === other), off: [off.lv[0].length, off.lv[1].length, off.l.length], strict, lon: lon.l.map(l => l[0]), wb: repWizBase('w', list).join(' '), other: repWizBase('w', ['e4', 'e5', 'Nf3']).join(' ') }; });
  const n = r.dep.map(d => d.length), rep1 = L => new Set(L.map(l => l.split(' ')[5]));
  check('size: 30 lines at most, Core a third, Solid two thirds', n[2] <= 30 && Math.abs(n[0] - n[2] / 3) <= 1 && Math.abs(n[1] - n[2] * 2 / 3) <= 1, n);
  check('each depth goes on from the one before', [[0, 1], [1, 2]].every(([a, b]) => r.dep[a].every(x => r.dep[b].some(y => (y + ' ').startsWith(x + ' ')))), n);
  check('the progress: never back, near the end when done', r.pg.length > 20 && r.pg.every((x, i) => !i || x >= r.pg[i - 1]) && r.pg[0] < 0.1 && r.pg[r.pg.length - 1] > 0.9, [r.pg[0], r.pg[r.pg.length - 1]]);
  const first = [...rep1(r.dep[0])]; check('theirs: the most often met first; the engine\'s best too, though seldom played', first.length >= 5, first);
  const all = r.dep[2].map(l => l.split(' ')), by = {}; all.forEach(l => { (by[l.slice(0, 5).join(' ')] = by[l.slice(0, 5).join(' ')] || []).push(l); }); const bestLine = all.filter(l => l.length === 7);
  check('the engine\'s best seldom played: its line ends on your answer', bestLine.length >= 1, all.map(l => l.length));
  check('every line ends on your move, one move of yours a position', all.every(l => l.length % 2 === 1) && await p.evaluate(L => { const m = new Map(); return L.every(l => { const g = new Chess(); return l.every(x => { const k = repKey(g.fen()); if (g.turn() === 'w') { if (m.has(k) && m.get(k) !== x) return false; m.set(k, x); } return g.move(x); }); }); }, all), null);
  check('length: the main line to move 8, the others to move 6 (or an exchange finished)', all.filter(l => l.length > 13).length <= 6 && Math.max(...all.map(l => l.length)) <= 25, all.map(l => l.length));
  check('under 200 games: the line ends', r.few.every(l => l.split(' ').length <= 11), r.few);
  check('Import and the wizard\'s builder: the same lines, whatever you play already (your own line kept)', r.same && r.kept, [r.same, r.kept]);
  check('Lichess not reached: Import takes the engine\'s moves, the same limits; the owner\'s builder stops and says so', r.off[0] <= 10 && r.off[1] <= 20 && r.off[2] <= 30 && r.off[2] > 5 && /not reached/.test(r.strict), [r.off, r.strict]);
  check('the London: after 1… d5 and 1… Nf6', r.lon.some(l => l.startsWith('d4 d5 Bf4')) && r.lon.some(l => l.startsWith('d4 Nf6 Bf4')) && r.lon.length <= 30, r.lon.slice(0, 4));
  check('Import\'s London: the wizard\'s common lines; another line: its own', r.wb === 'd4 d5 Bf4' && r.other === 'e4 e5 Nf3', [r.wb, r.other]);
  await T.stop(); })().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
