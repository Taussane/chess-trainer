// tests/journey_studies.js (node; needs playwright): whole journeys with the owner's real studies (Scotch, Alternatives
// after e4, Caro-Kann, Slav), live and beta, on a phone by taps, Lichess stood in at the network. What the drills ask is
// compared with an independent reading of the studies (tests/data/studies-expected.json).
const { lichess } = require('./lib/lichess_fake.js'), { start, check, at, missing, extra } = require('./lib/journey.js');
const ONLY = process.argv[2], SITE = process.argv[3];
(async () => { const T = await start(+process.env.PORT || 8821);
  for (const site of ['/', '/beta/'].filter(s => !SITE || s === SITE)) { const nm = site === '/' ? 'live' : 'beta';
    // 1. the four studies imported one after the other; reloaded; another device; a line drilled
    if (!ONLY || ONLY === '1') { at(nm + ' four studies'); const F = lichess(), D = await T.device(site, F);
      for (const [id, n] of [['ynIzoTxW', 5], ['t3nIs6NV', 7], ['jrJsbfGa', 5], ['EE3XFPUE', 3]]) { const note = await D.importStudy(id); check(`${id}: "${n} chapters imported to your Lichess study."`, note === `${n} chapters imported to your Lichess study.`, note); }
      const N = ['scotch-game', 'alternatives-after-e4', 'caro-kann', 'slav-defense'], a = await D.asked();
      check('every move the studies ask is drilled', !missing(a, ...N).length, missing(a, ...N)); check('nothing the studies don\'t ask', !extra(a, ...N).length, extra(a, ...N));
      await D.audit('imported'); const c = await D.countShown(); check('Repertoire\'s count: the lines there', c[0] === c[1] && c[1] > 0, c);
      const S = F.repertoire(); check('one repertoire study on Lichess, 20 chapters, no empty one', S.length === 1 && S[0].chapters.length === 20 && !S[0].chapters.some(x => x.body === '*'), S.map(s => s.chapters.map(x => x.name)));
      const L = await D.lines(); await D.reload(); await D.open(); await D.settle(); const L2 = await D.lines(); check('reloaded: the same lines', JSON.stringify(L) === JSON.stringify(L2), [L, L2]);
      const r = await D.drill({ wrong: true }); check('a line drilled to its end by taps, after a wrong move and Try again', r.done && r.key === r.of, r);
      const st = await D.p.evaluate(() => repCounts(['w', 'b'])); check('1 checked today, one of them due again', st.today === 1, st);
      await D.tap('#repNext', 900); const r2 = await D.drill(); check('Next line: another one, drilled', r2.done && r2.of !== r.of, [r.of, r2.of]);
      const E = await T.device(site, F, { storage: { 'cst.rep': JSON.stringify({ study: S[0].id }) } }); await E.open(); await E.settle();
      // (a side move of the study graded Good is a line too, once each device's engine has graded it, in the background)
      let LD, L3; for (let i = 0; i < 60; i++) { LD = await D.lines(); L3 = await E.lines(); if (JSON.stringify(LD) === JSON.stringify(L3)) break; await E.p.waitForTimeout(1000); }
      check('another device, from the study: the same lines', JSON.stringify(LD) === JSON.stringify(L3), ['w', 'b'].map(c => [LD[c].filter(x => !L3[c].includes(x)), L3[c].filter(x => !LD[c].includes(x))]));
      await D.cx.close(); await E.cx.close(); }
    // 2. chapters that start from a position, imported without the chapter leading there
    if (!ONLY || ONLY === '2') for (const [id, ch, n, key] of [['jrJsbfGa', 'Two Knights Attack', 'caro-kann', 'b'], ['ynIzoTxW', 'Classical Variation', 'scotch-game', 'w']]) { at(`${nm} ${ch} alone`); const F = lichess(), D = await T.device(site, F);
      const note = await D.importStudy(id, [ch]), a = await D.asked(), miss = missing(a, n).filter(x => x.includes(` · ${ch}:`));
      check('its lines are drilled', !miss.length && a[key].length > 0, { note, asked: a[key].length, miss }); await D.audit('imported'); await D.cx.close(); }
    // 3. the variations' chapters first, the setup later (either order the same)
    if (!ONLY || ONLY === '3') { at(nm + ' setup imported last'); const F = lichess(), D = await T.device(site, F);
      await D.importStudy('jrJsbfGa', ['Advanced', 'Classical', 'Exchange', 'Two Knights Attack']); await D.importStudy('jrJsbfGa', ['Setup']); const a = await D.asked();
      check('every move of the study drilled', !missing(a, 'caro-kann').length, missing(a, 'caro-kann')); await D.audit('imported'); await D.cx.close(); }
  }
  await T.stop(); })().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
