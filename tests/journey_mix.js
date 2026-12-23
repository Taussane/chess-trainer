// tests/journey_mix.js (node; needs playwright): whole journeys mixing openings and the owner's real studies, on a phone
// by taps, Lichess stood in at the network. After every step: your studies' moves all still drilled, the openings' lines at
// the depth shown all there, nothing left over once removed, the same on another device read from the study.
const { lichess } = require('./lib/lichess_fake.js'), { start, check, at, missing, extra } = require('./lib/journey.js');
const ONLY = process.argv[2];
const SCOTCH = 'w|e4 e5 Nf3 Nc6 d4', CARO = 'b|e4 c6', SLAV = 'b|d4 d5 c4 c6';
(async () => { const T = await start(+process.env.PORT || 8822);
  // the openings' own lines at the depth shown: each there, or gone on from by a longer line
  const depthMissing = D => D.p.evaluate(() => { const st = repLoad(), out = []; for (const [k, v] of Object.entries(st.sto || {})) { const [c] = k.split('|'), keys = repChunks(c).map(x => x.key + ' '); for (const l of repStarterLayer(repStarters[k], v.l)) if (!keys.some(x => x.startsWith(l.join(' ') + ' '))) out.push(k + ' · ' + l.join(' ')); } return out; });
  const wizard = async (D, picks) => { for (const x of picks) await (x ? D.tap(`[data-wz="${x}"]`) : D.tap('#wzSkip')); };
  const other = async (D, F, what) => { await D.settle(); const S = F.repertoire()[0], E = await T.device('/beta/', F, { storage: { 'cst.rep': JSON.stringify({ study: S.id }) } }); await E.open(); await E.settle(); const a = await D.asked(), b = await E.asked(), aa = await D.asked(true), bb = await E.asked(true);
    const df = ['w', 'b'].map(c => [a[c].filter(x => !bb[c].includes(x)), b[c].filter(x => !aa[c].includes(x))]); check(what + ': the study on Lichess asks the same moves', df.every(x => !x[0].length && !x[1].length), df); await E.cx.close(); };
  const depth = async (D, k, i) => { await D.toImport('open'); await D.tap(`[data-rep-depth="${k}|${i}"]`, 600); await D.settle(); };
  const remove = async (D, k) => { await D.toImport('open'); await D.tap(`[data-rep-drop="${k}"]`); await D.tap(`[data-rep-drop="${k}"]`, 600); await D.settle(); };
  // nothing asked past the depths: only what your studies and the openings at their depth ask
  const past = D => D.p.evaluate(() => { const st = repLoad(), ok = { w: new Set(), b: new Set() }, add = (c, l) => { const g = new Chess(); for (const m of l) { ok[c].add(repKey(g.fen()) + ' ' + m); if (!g.move(m)) break; } };
    for (const [k, v] of Object.entries(st.sto || {})) for (const l of repStarterLayer(repStarters[k], v.l)) add(k[0], l); const made = new Set(st.newCh.map(x => x.c + x.name)); for (const c of ['w', 'b']) for (const [nm, l] of repStudyPaths(c)) if (!made.has(c + nm)) add(c, l);
    return ['w', 'b'].flatMap(c => repChunks(c).filter(x => { const g = new Chess(); return !x.sans.every(m => { const p = repKey(g.fen()) + ' ' + m; g.move(m); return ok[c].has(p); }); }).map(x => x.ch + ' :: ' + x.key)); });
  const sound = async (D, what, ...studies) => { const x = await past(D); check(what + ': nothing past the depths', !x.length, x); const a = await D.asked(true); check(what + ': your studies\' moves all drilled', !missing(a, ...studies).length, missing(a, ...studies)); const m = await depthMissing(D); check(what + ': the openings\' lines at their depth', !m.length, m); await D.audit(what); };

  for (const order of ['openings first', 'studies first']) { if (ONLY && ONLY !== order) continue; at(order); const F = lichess(), D = await T.device('/beta/', F);
    const imported = new Set(), studies = async () => { const had = new Set(F.repertoire().flatMap(s => s.chapters.map(c => c.id))); for (const id of ['ynIzoTxW', 'jrJsbfGa', 'EE3XFPUE']) await D.importStudy(id); F.repertoire()[0].chapters.forEach(c => had.has(c.id) || c.body === '*' || imported.add(c.id)); };
    if (order === 'openings first') { await D.open(); await wizard(D, ['Scotch Game', 'Caro-Kann Defense', 'Slav Defense']); await D.tap('#wzBuild', 1500); await D.settle();
      await sound(D, 'the wizard'); check('no study on Lichess by itself', !F.repertoire().length, F.repertoire().length); await D.toRepertoire(); await D.tap('#repStudy', 1500); await D.settle(); await D.tap('#repBack', 500); const S = F.repertoire(); check('Create study: made, no empty chapter', S.length === 1 && !S[0].chapters.some(c => c.body === '*'), S.map(s => s.chapters.map(c => c.name))); await other(D, F, 'the wizard');
      const r = await D.p.evaluate(() => rep.view) === 'train' ? await D.drill() : null; check('straight to a drill, drilled to its end', r && r.done, r);
      await studies(); }
    else { await studies(); for (const [q, k] of [['Scotch Game', SCOTCH], ['Caro-Kann Defense', CARO], ['Slav Defense', SLAV]]) { await D.toImport('open'); await D.p.fill('#repOpQ', q); await D.p.waitForTimeout(300); await D.tap(`[data-add="${q}"]`, 700); await D.tap('#repAddLine', 400); await D.tap('#raCommon', 1200); await D.settle();
      await D.toImport("open"); if (await D.p.evaluate(() => rep.im.q)) { await D.p.fill("#repOpQ", ""); await D.p.waitForTimeout(300); } check(`${q}: in Your openings`, await D.p.evaluate(k => !!(repLoad().sto || {})[k], k), await D.text()); } }
    const mine = () => Object.fromEntries(F.repertoire()[0].chapters.filter(c => IDS.has(c.id)).map(c => [c.id, c.fen + c.body])), IDS = imported, M0 = mine();
    const untouched = what => { const m = mine(), bad = Object.keys(M0).filter(i => m[i] !== M0[i]); check(what + ': your chapters on Lichess, as you imported them', !bad.length, bad.map(i => [M0[i].slice(0, 200), (m[i] || 'GONE').slice(0, 200)])); };
    const N = ['scotch-game', 'caro-kann', 'slav-defense']; await sound(D, 'both in', ...N); await other(D, F, 'both in');
    for (const i of [2, 0, 1]) { for (const k of [SCOTCH, CARO, SLAV]) await depth(D, k, i); await sound(D, 'depth ' + ['Core', 'Solid', 'Advanced'][i], ...N); }
    untouched('depths changed'); await other(D, F, 'depths changed'); const L = await D.lines(); await D.reload(); await D.open(); await D.settle(); const L2 = await D.lines(); check('reloaded: the same lines', JSON.stringify(L) === JSON.stringify(L2), ['w', 'b'].map(c => [L[c].filter(x => !L2[c].includes(x)), L2[c].filter(x => !L[c].includes(x))]));
    for (const k of [CARO, SCOTCH, SLAV]) { await remove(D, k); await sound(D, 'without ' + k, ...N); }
    const a = await D.asked(); check('all removed: only your studies', !extra(a, ...N).length, extra(a, ...N)); await other(D, F, 'all removed'); untouched('all removed');
    check('their chapters gone from Lichess: your 13 left', F.repertoire()[0].chapters.length === 13, F.repertoire()[0].chapters.map(c => c.name));
    await D.toRepertoire(); await D.tap('#repReset'); await D.tap('#repReset', 1500); await D.settle(); const z = await D.lines(); check('Reset: nothing left here, one empty chapter on Lichess', !z.w.length && !z.b.length && F.repertoire()[0].chapters.length === 1, [z, F.repertoire()[0].chapters.map(c => c.name)]);
    await D.importStudy('jrJsbfGa'); const c = await D.asked(); check('after the Reset, a study imported: just it', !missing(c, 'caro-kann').length && !extra(c, 'caro-kann').length, [missing(c, 'caro-kann'), extra(c, 'caro-kann')]);
    check('and no empty chapter left on Lichess', F.repertoire()[0].chapters.length === 5, F.repertoire()[0].chapters.map(c => c.name)); await D.cx.close(); }

  // an opening inside another one: the wider one removed, the other kept whole; and the other way round
  if (!ONLY || ONLY === 'inside') for (const [out, kept] of [[SLAV, 'b|d4 d5 c4 c6 Nf3 Nf6 Nc3 e6'], ['b|d4 d5 c4 c6 Nf3 Nf6 Nc3 e6', SLAV]]) { at('Slav and Semi-Slav, without ' + out); const F = lichess(), D = await T.device('/beta/', F); await D.open(); await wizard(D, ['Scotch Game', null, 'Slav Defense']); await D.tap('#wzBuild', 1500); await D.settle(); await D.createStudy();
    await D.p.evaluate(() => repCommonAdd('b', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6'.split(' '), 1)); await D.settle(); await sound(D, 'both in'); await remove(D, out);
    check('the other one kept', await D.p.evaluate(k => { const s = Object.keys(repLoad().sto); return s.length === 2 && s.includes(k); }, kept)); await sound(D, 'one removed'); await other(D, F, 'one removed'); await D.cx.close(); }

  // Lichess unreachable while an opening is added, then back
  if (!ONLY || ONLY === 'down') { at('Lichess down'); const F = lichess(), D = await T.device('/beta/', F); await D.open(); await wizard(D, ['Scotch Game', null, null]); await D.tap('#wzBuild', 1500); await D.settle(); await D.createStudy();
    F.down = true; await D.toImport('open'); await D.p.evaluate(() => repCommonAdd('b', ['e4', 'c6'], 1)); await D.p.waitForTimeout(2500);
    const L = await D.lines(); check('the opening added here all the same', L.b.length > 5, L.b.length); await D.reload(); await D.open(); const L1 = await D.lines(); check('kept after a reload', JSON.stringify(L) === JSON.stringify(L1), [L.b.length, L1.b.length]);
    F.down = false; await D.p.evaluate(() => { repLoad().studyAt = 0; }); await D.reload(); await D.open(); await D.settle(); await D.p.waitForTimeout(4000); await D.settle(); await other(D, F, 'back up, the trainer opened again'); await D.cx.close(); }
  await T.stop(); })().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
