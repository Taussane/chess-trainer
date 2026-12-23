// tests/repertoire_setup.js (node; needs playwright): an opening's first moves (the ones picked: 1. e4 e5 2. Nf3 Nc6 3. Nc3
// Nf6 4. Bb5) are a drill line of their own, its other lines played from the reply to them, whatever the chapter they're
// in; Repertoire shows each line once, under its variation, those first moves in grey. The 24 ready-made openings at each
// depth, then one split in chapters on Lichess (past 10 lines) and its depth changed back and forth.
const { lichess } = require('./lib/lichess_fake.js'), { start, check, at } = require('./lib/journey.js');
const B = 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 ', core = ['Bd6 d3 O-O Ba4 Re8 Bg5', 'Nd4 Nxd4 exd4 Nd5 Nxd5 exd5', 'a6 Bxc6 dxc6 Nxe5 Qd4 Nf3', 'a6 Bxc6 dxc6 Nxe5 Nxe4 Nxe4', 'Bc5 Bxc6 dxc6 d3 Qe7 h3', 'Bc5 Bxc6 dxc6 d3 O-O Qe2 Bg4 h3 Bxf3 Qxf3', 'Bb4 Bxc6 dxc6 Nxe5 Bxc3 bxc3'].map(x => B + x);
const solid = core.concat(['Bc5 Bxc6 dxc6 d3 Bg4 h3', 'Bc5 Bxc6 dxc6 d3 O-O Qe2 Re8 Be3', 'Bc5 Bxc6 bxc6 Nxe5 O-O d4', 'Bb4 Bxc6 Bxc3 Bxd7+ Bxd7 dxc3', 'Bb4 Bxc6 dxc6 Nxe5 Qe7 Nd3', 'Bb4 Bxc6 bxc6 O-O Qe7 d4'].map(x => B + x));
(async () => { const T = await start(9440), F = lichess(), D = await T.device('/beta/', F, { signedIn: true }), p = D.p, errs = []; p.on('pageerror', e => errs.push(e.message)); await D.open();
  at('the 24 openings, each depth');
  const bad = await p.evaluate(async () => { await repStartersLoad(); rep.wz = null; const out = [], clear = () => { repStore.lines = []; repStore.sto = {}; repStore.newCh = []; for (const c of ['w', 'b']) { REPERTOIRE[c].ch = []; delete repIdx[c]; delete repChunkIdx[c]; } repDataVer++; repSave(); };
    for (const o of stbList()) for (const lay of [0, 1, 2]) { clear(); repStarterNote(o.c, o.sans, o.name, lay); repAddLinesBulk(o.c, repStarterReady(o.c, o.sans, lay), true); rep.c = 'both'; rep.view = 'review'; render();
      const ch = repChunks(o.c), dr = repDrillChunks(o.c), n = o.sans.length, leaves = repViewLines.filter(v => v.leaf).map(v => v.p), su = dr.filter(x => x.setup);
      if (!su.length || su[0].key.split(' ').slice(0, n).join(' ') !== o.sans.join(' ') || su.some(x => x.start > 1)) out.push([o.name, lay, 'first moves', su.map(x => [x.key, x.start])]);
      if (ch.some(x => !leaves.includes(x.key)) || new Set(leaves).size !== leaves.length) out.push([o.name, lay, 'lines missing or twice']);
      if (dr.length !== ch.length + su.length || dr.some(x => !x.setup && x.start < 2) || dr.some(x => !x.pos.length)) out.push([o.name, lay, 'drills', dr.filter(x => !x.setup && x.start < 2).map(x => x.key)]); }
    clear(); return out; });
  check('first moves a drill of their own, every other line from the reply to them; each line shown once', !bad.length, bad.slice(0, 6));
  at('the Four Knights, split on Lichess, its depth changed');
  await p.evaluate(async ([core, solid, B]) => { const k = window.K = 'w|' + B.trim(); repStarters[k] = { l: solid.map(x => [x, .05]), lv: [core, solid], v: REP_TREE_V }; repStarterN.clear(); repQueueBuild('w', B.trim().split(' '), 'Four Knights Game', 1); }, [core, solid, B]); await p.waitForTimeout(500);
  await p.evaluate(() => repCreateStudy()); await D.settle(90000);
  const see = () => p.evaluate(() => { rep.c = 'w'; rep.view = 'review'; render(); const dr = repDrillChunks('w'); return { heads: [...document.querySelectorAll('.rep-hch')].map(x => x.innerText + ' ' + (x.parentNode.querySelectorAll('.rep-view').length)), asks: dr.map(x => x.pos.length).sort().join(''), starts: [...new Set(dr.filter(x => !x.setup).map(x => x.start))], white: [...document.querySelectorAll('.rep-view')].map(x => [...x.querySelectorAll('b')].filter(b => getComputedStyle(b).fontWeight === '400').length), ch: repChunks('w').filter(x => { const v = (openingOf(x.sans).split('Spanish Variation, ')[1] || ''); return /Classical|Double|Ranken/.test(v) && REPERTOIRE.w.ch.some(n => n.endsWith(v)) && !x.ch.endsWith(v); }).map(x => x.key) }; });
  const a = await see(); for (const d of [0, 1, 0, 1]) { await p.evaluate(d => repSetDepth(K, d), d); await D.settle(90000); await p.waitForTimeout(1200); await D.settle(90000); } const z = await see();
  check('split in chapters or not: the same page, the same drills (4 moves for the first, 3 to 5 for the others)', JSON.stringify([a.heads, a.asks]) === JSON.stringify([z.heads, z.asks]) && z.asks === '33333333333445'.slice(0) && z.starts.join() === '8', [a, z]);
  check('Lichess: 4 chapters, each line in its variation\'s', F.repertoire()[0].chapters.length === 4 && !z.ch.length, [F.repertoire()[0].chapters.map(c => c.name), z.ch]);
  await p.evaluate(() => { for (const x of repStore.lines) if (/Bb4 Bxc6 (Bxc3|bxc6)/.test(x.line.join(' '))) x.ch = 'Four Knights Game: Spanish Variation'; delete repIdx.w; delete repChunkIdx.w; repDataVer++; repSave(); repRefile(); }); await D.settle(90000);
  const m = await see(); check('lines filed in the wrong chapter before: moved to their variation\'s', !m.ch.length && JSON.stringify(m.heads) === JSON.stringify(z.heads), m);
  at('the first moves drilled'); const dr = await p.evaluate(() => { const o = repPickChunk, go = f => { const c = repDrillChunks('w').find(f); repPickChunk = () => c; rep.view = 'train'; repStart(); render(); repPickChunk = o; return rep.drill.sans.join(' ') + ' > ' + rep.drill.end; }; return [go(x => x.setup), go(x => /Bb4 Bxc6 dxc6 Nxe5 Bxc3/.test(x.key))]; });
  check('its first moves from the start; the Double Spanish with 4… Bb4 on the board', dr[0] === ' > 7' && dr[1] === B + 'Bb4 > 13', dr); check('no error', !errs.length, errs);
  await T.stop(); })().catch(e => { console.log('CRASH', e.stack.slice(0, 700)); process.exit(2); });
