// tests/repertoire_rules.js (node; needs playwright): how an opening's common lines are worked out (repStarterLinesX,
// agreed 21-22 December 2026), one check per rule, on a made-up opening tree (every position: 8 replies, their shares
// falling; the engine's best the 8th, seldom played), and on the shipped file and Import together.
const { lichess } = require('./lib/lichess_fake.js'), { start, check, at } = require('./lib/journey.js');
(async () => { const T = await start(8909), D = await T.device('/beta/', lichess(), { signedIn: false }), p = D.p; at('');
  const r = await p.evaluate(async () => { const real = repEngineTop, realE = repEngMoves, calls = { n: 0 };
    const share = [30, 22, 16, 12, 8, 6, 4, 0.2], big = async fen => { calls.n++; return new Chess(fen).moves().sort().slice(0, 8).map((m, i) => [m, Math.round(share[i] * 1e6)]); };
    repEngineTop = async (fen, n) => { const m = new Chess(fen).moves().sort(); return fen.split(' ')[1] === 'w' ? m.slice(0, n) : [m[Math.min(7, m.length - 1)]]; };
    // (theirs, by the engine: the 2nd, 3rd and 4th most played good, the 8th its best; the most played one bad, the 5th to 7th too)
    repEngMoves = async fen => { const m = new Chess(fen).moves().sort(); return Object.assign([[7, 4e5], [1, 2e5], [2, 2e5], [3, 2e5]].filter(x => m[x[0]]).map(x => [m[x[0]], x[1]]), { eng: true }); };
    const pg = [], base = 'e4 e5 Nf3 Nc6 d4'.split(' '), o = await repStarterLinesX('w', base, (i, f) => pg.push(f), null, big), dep = [o.lv[0], o.lv[1], o.l.map(l => l[0])];
    const few = await repStarterLinesX('w', base, null, null, async fen => (await big(fen)).map(([m, n]) => [m, fen.split(' ')[5] > 4 ? 10 : n]));
    const none = await repStarterLinesX('w', base, null, null, async () => []), at5 = (() => { const g = new Chess(); base.forEach(m => g.move(m)); return g.moves().sort(); })();
    const eq = n => async fen => Object.assign(new Chess(fen).moves().sort().slice(0, n).map((m, i) => [m, Math.round(1e6 / (i + 1))]), { eng: true }), keepE = repEngMoves, sizes = [];
    for (const n of [2, 5]) { repEngMoves = eq(n); sizes.push((await repStarterLinesX('w', base, null, null, async () => [])).l.length); } repEngMoves = keepE;
    // Import, beside another move of yours there: the same lines
    const own = o.l[0][0].split(' '), g = new Chess(); own.slice(0, 6).forEach(m => g.move(m)); const other = g.moves().find(m => m !== own[6]);
    repLoad(); repAddLinesBulk('w', [own.slice(0, 6).concat(other)]); lichessAuth = { username: 'me', token: 't' }; const mix = repXMoves; repXMoves = big;
    const imp = await repStarterLines('w', base, null, 2); repXMoves = mix;
    // Lichess not reached: the engine's moves, the same rules
    repXMoves = async () => null; repXDown = 0; const off = await repStarterLinesX('w', base, null, null, repMixMoves); let strict = ''; try { await repStarterLinesX('w', base); } catch (e) { strict = e.message; } repXMoves = mix; lichessAuth = null;
    // the London, two ways
    const lon = await repStarterLinesX('w', repStarterBases('w', 'd4 d5 Bf4'.split(' ')), null, null, big); repEngineTop = real; repEngMoves = realE;
    const list = openingCatalog().best.get('London System');
    return { pg, dep, w: o.l.map(l => l[1]), few: few.l.map(l => l[0]), none: none.l.map(l => l[0]), at5, sizes, same: imp.map(l => l.join(' ')).sort().join('|') === dep[2].slice().sort().join('|'), kept: repChunks('w').some(x => x.sans[6] === other), off: [off.lv[0].length, off.lv[1].length, off.l.length], strict, lon: lon.l.map(l => l[0]), wb: repWizBase('w', list).join(' '), other: repWizBase('w', ['e4', 'e5', 'Nf3']).join(' ') }; });
  const n = r.dep.map(d => d.length), rep1 = L => new Set(L.map(l => l.split(' ')[5]));
  check('size: 30 lines at most, Core a third, Solid two thirds', n[2] <= 30 && Math.abs(n[0] - n[2] / 3) <= 1 && Math.abs(n[1] - n[2] * 2 / 3) <= 1, n);
  check('balanced: few good replies or many, about as many lines', r.sizes.every(x => x >= 15 && x <= 27), r.sizes);
  check('each depth goes on from the one before', [[0, 1], [1, 2]].every(([a, b]) => r.dep[a].every(x => r.dep[b].some(y => (y + ' ').startsWith(x + ' ')))), n);
  check('the progress: never back, near the end when done', r.pg.length > 20 && r.pg.every((x, i) => !i || x >= r.pg[i - 1]) && r.pg[0] < 0.1 && r.pg[r.pg.length - 1] > 0.9, [r.pg[0], r.pg[r.pg.length - 1]]);
  const first = [...rep1(r.dep[2])], ix = first.map(m => r.at5.indexOf(m)).sort();
  check('theirs: the most played one though bad, the engine\'s good ones; no other, however played', ix.join() === '0,1,2,3,7', ix);
  const all = r.dep[2].map(l => l.split(' ')), by = {}; all.forEach(l => { (by[l.slice(0, 5).join(' ')] = by[l.slice(0, 5).join(' ')] || []).push(l); });
  check('every line ends on your move, one move of yours a position', all.every(l => l.length % 2 === 1) && await p.evaluate(L => { const m = new Map(); return L.every(l => { const g = new Chess(); return l.every(x => { const k = repKey(g.fen()); if (g.turn() === 'w') { if (m.has(k) && m.get(k) !== x) return false; m.set(k, x); } return g.move(x); }); }); }, all), null);
  check('length: the main line to move 8, the others to move 6 (or an exchange finished)', all.filter(l => l.length > 13).length <= 6 && Math.max(...all.map(l => l.length)) <= 25, all.map(l => l.length));
const len = L => L.reduce((a, l) => a + l.split(' ').length, 0) / L.length, n0 = r.none.map(l => l.split(' ').length);
  check('few games, or none at all: lines as long, as many depths', Math.abs(len(r.few) - len(r.dep[2])) < 1.5 && Math.abs(len(r.none) - len(r.dep[2])) < 1.5 && r.none.length > 5, [len(r.dep[2]), len(r.few), len(r.none), r.none.length]);
  check('Import and the wizard\'s builder: the same lines, whatever you play already (your own line kept)', r.same && r.kept, [r.same, r.kept]);
  check('Lichess not reached: Import takes the engine\'s moves, the same limits; the owner\'s builder stops and says so', r.off[0] <= 10 && r.off[1] <= 20 && r.off[2] <= 30 && r.off[2] > 5 && /not reached/.test(r.strict), [r.off, r.strict]);
  check('the London: after 1… d5 and 1… Nf6', r.lon.some(l => l.startsWith('d4 d5 Bf4')) && r.lon.some(l => l.startsWith('d4 Nf6 Bf4')) && r.lon.length <= 30, r.lon.slice(0, 4));
  check('Import\'s London: the wizard\'s common lines; another line: its own', r.wb === 'd4 d5 Bf4' && r.other === 'e4 e5 Nf3', [r.wb, r.other]);
  // (the owner's builder, left alone for the night)
  const nb = await p.evaluate(async () => { const real = repStarterLinesX; lichessAuth = { username: 'me', token: 't' }; stbPause = 20; const all = stbList();
    localStorage.setItem('cst.stbuild', JSON.stringify(Object.fromEntries(all.map(o => [o.key, { l: [['e4', 1]], lv: [[], []] }])))); localStorage.setItem('cst.stbuildV', REP_TREE_V - 1); stb = null; const old = Object.keys(stbLoad().lines).length;
    let n = 0; repStarterLinesX = async (c, b) => { if (++n >= 3 && n <= 7) throw new Error('Lichess not reached'); return { l: [[b[0].join(' '), 1]], lv: [[], []] }; };
    await stbRun(); const done = Object.keys(stb.lines).length, err = stb.err; stb = null; const kept = Object.keys(stbLoad().lines).length; repStarterLinesX = real; return { old, done, err, kept, all: all.length, n }; });
  check('Build: lines from older rules not kept; Lichess away for a while: it goes on by itself, to the last opening', nb.old === 0 && nb.done === nb.all && !nb.err && nb.kept === nb.all && nb.n === nb.all + 5, nb);
  // (a good reply people play, though not among the engine's 5 best (the Ruy Lopez's 3… d6), is in; a bad one, or one hardly played, isn't)
  const played = await p.evaluate(async () => { const keep = [repEngMoves, repEngineTop, repEval], asked = [], base = 'e4 e5 Nf3 Nc6 Bb5'.split(' '), at = (() => { const g = new Chess(); base.forEach(m => g.move(m)); return repKey(g.fen()); })();
    const cp = { d6: -40, f5: -140, Nge7: -30 }; repEngineTop = async () => [];
    repEngMoves = async fen => repKey(fen) === at ? Object.assign([['Nf6', 4e5], ['a6', 3e5], ['Bc5', 2e5]], { eng: true, best: 0, sum: 2 }) : Object.assign([], { eng: true });
    repEval = async (fen, o) => { const g = new Chess(fen), san = u => { const m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4) }); g.undo(); return m.san; }; return { lines: o.searchmoves.split(' ').map(u => { asked.push(san(u)); return { uci: u, cp: cp[san(u)] }; }) }; };
    const o = await repStarterLinesX('w', base, null, null, async fen => repKey(fen) === at ? [['a6', 500], ['d6', 220], ['f5', 150], ['Nf6', 100], ['Nge7', 60], ['g5', 1]] : []);
    [repEngMoves, repEngineTop, repEval] = keep; return { asked, got: o.l.map(l => l[0].split(' ')[5]).sort() }; });
  check('a good reply played often, not among the engine\'s best: in; a bad one: out', played.asked.join() === 'd6,f5,Nge7' && played.got.includes('d6') && played.got.includes('Nge7') && !played.got.includes('f5') && !played.got.includes('g5'), played);
  // (worked out while you wait: Lichess slow, or asking for a pause, never holds it up)
  const hold = await p.evaluate(async () => { const real = repXMoves, r = []; const fen = i => `8/8/8/8/8/8/8/${i} w - - 0 1`; repXPatience = 50; repXDown = repXLate = repXPause = 0; let asked = 0;
    const T = async i => { const t = performance.now(), m = await repMixMoves(fen(i)); return [m.length, !!m.eng, performance.now() - t < 400]; };
    repXMoves = () => { asked++; repXPause = Date.now() + 61000; return new Promise(() => {}); }; r.push(await T('k7'), await T('1k6')); const inPause = asked;
    repXPause = 0; repXMoves = () => { asked++; return new Promise(() => {}); }; r.push(await T('2k5'), await T('3k4'), await T('4k3')); const late = asked - inPause;
    repXDown = 0; repXMoves = async () => [['Kb1', 5]]; r.push(await T('5k2')); repXMoves = real; repXPatience = 4000; return { r, inPause, late }; });
  check('Lichess pausing or not answering: no wait, the engine goes on; then its games again', JSON.stringify(hold.r) === JSON.stringify([[0, false, true], [0, false, true], [0, false, true], [0, true, true], [0, true, true], [1, false, true]]) && hold.inPause === 1 && hold.late === 2, hold);
  // (Rebuild all, tapped in the middle of a build: Confirm, then all from nothing, the first build stopped)
  const again = await p.evaluate(async () => { const real = repStarterLinesX, wait = ms => new Promise(r => setTimeout(r, ms)), tap = () => document.getElementById('stbRedo').click(); let tag = 'old', went = 0;
    await repStartersLoad(); screen = 'repertoire'; repLoad(); rep = { c: 'w', drill: null, view: 'stbuild' }; stbLoad().lines = {}; stbLoad().run = false;
    repStarterLinesX = async (c, b, step) => { const mine = tag; for (let i = 0; i < 4; i++) { await wait(5); step(i, 0.1); } went++; return { l: [[b[0].join(' '), 1]], lv: [[], []], mine }; };
    const first = stbRun(); await wait(150); const some = Object.keys(stb.lines).length; tap(); const label = document.getElementById('stbRedo').textContent, kept = Object.keys(stb.lines).length >= some; tag = 'new'; tap();
    await first; while (stb.run) await wait(20); await wait(60); repStarterLinesX = real;
    const v = Object.values(stb.lines); return { some, label, kept, n: v.length, all: stbList().length, old: v.filter(x => x.mine === 'old').length, timed: v.every(x => x.t && x.t.length === 3 && x.t[1] === 3) && /lines · \d+:\d\d/.test(document.getElementById('app').textContent), twice: went - some }; });
  check('Rebuild all during a build: Confirm first, then every opening again, one build at a time', again.some > 0 && again.label === 'Confirm' && again.kept && again.n === again.all && !again.old && again.timed && again.twice <= again.all + 1, again);
  await T.stop(); })().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
