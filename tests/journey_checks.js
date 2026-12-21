// tests/journey_checks.js (node; needs playwright): Import › Games opened while your new games are still being analysed
// (beta, the real engine, Lichess's real figures): its checks go first and finish; the analysis goes on meanwhile where
// it can, goes on once you leave, and ends with every game done.
const fs = require('fs'), path = require('path'); const { lichess, ROOT } = require('./lib/lichess_fake.js'), { start, check, at } = require('./lib/journey.js');
(async () => { const T = await start(+process.env.PORT || 8824), F = lichess(), D = await T.device('/beta/', F); at('checks first'); await D.importStudy('ynIzoTxW'); await D.importStudy('jrJsbfGa');
  const pgn = fs.readFileSync(path.join(ROOT, 'tests/lichess-sample.pgn'), 'utf8').split(/\n\n(?=\[Event )/).slice(0, 5).join('\n\n');
  await D.p.evaluate(t => { window.__n = { ana: 0 }; const b = bgEval; bgEval = (...a) => b(...a).then(r => { window.__n.ana++; return r; }); importPgnText(t, true, 'TestPlayer'); repGames = null; myBackground(); render(); }, pgn);
  await D.p.waitForFunction(() => window.__n.ana >= 3, null, { timeout: 60000 }); await D.toImport('games');
  const st = () => D.p.evaluate(() => ({ left: repChkLeft(), ana: window.__n.ana, done: myDone.size, games: myGames.length, state: sfState })); const s0 = await st(), t0 = Date.now(); check('games still being analysed, positions to check', s0.left > 0 && s0.done < s0.games, s0);
  await D.p.waitForFunction(() => repChkLeft() === 0, null, { timeout: 120000 }).catch(() => {}); const s1 = await st(); check('the checks done while the games are still being analysed', s1.left === 0 && s1.done < s1.games, [s0, s1]); console.log(`     ${s0.left} positions in ${Math.round((Date.now() - t0) / 1000)} s`);
  await D.tap('#repImBack'); await D.p.waitForFunction(n => window.__n.ana > n, s1.ana + 3, { timeout: 90000 }).catch(() => {}); const s2 = await st(); check('left: the analysis goes on', s2.ana > s1.ana + 3, [s1, s2]);
  await D.p.waitForFunction(() => myDone.size >= myGames.length && !myBgRunning, null, { timeout: 400000 }).catch(() => {}); const s3 = await st(); check('every game analysed, the engine well', s3.done === s3.games && s3.state === 'ready', s3); await D.audit('after');
  await T.stop(); })().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
