// The explorer's graph with the real engine, as on a busy phone: your games' analysis and searches prepared ahead waiting
// too. The game on screen goes first, stepping through its moves neither stalls it nor leaves a search cut short, and a
// failed search doesn't leave its percentage stuck. (Prints how long the graph took.)
const { chromium, devices } = require('playwright'); const { spawn } = require('child_process'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PORT = 8974, cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8');
const G = '[White "Morphy"]\n[Black "Allies"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';
(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(); let bad = 0; const check = (n, ok, x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, ok ? '' : JSON.stringify(x)); };
  try {
    const p = await (await b.newContext({ ...devices['Pixel 5'] })).newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.goto(`http://localhost:${PORT}/beta/`); await p.waitForFunction(() => typeof sfState !== 'undefined' && sfState === 'ready' && progressLoaded, null, { timeout: 60000 });
    await p.evaluate(() => { screen = 'explorer'; render(); window.__own = 0;
      const F = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
      (async () => { while (!window.__stop) { const r = await bgEval(F, { multipv: 5, movetime: 1000, depth: 60 }); window.__own++; if (evalFailed(r) || r.ms < 800) window.__cut = (window.__cut || 0) + 1; } })();   // (your games' pass)
      for (let i = 0; i < 4; i++) { const g = new Chess(); g.move(g.moves()[i]); withPrep('low', () => engineEval(g.fen())); } });   // (prepared from the home page)
    await p.tap('#xpLoad'); await p.tap('[data-gp="pgn"]'); await p.fill('#gpPgn', G); await p.waitForFunction(() => explorer.game, null, { timeout: 5000 });
    const t0 = Date.now(), prog = () => p.evaluate(() => (document.querySelector('.xpg-prog') || {}).textContent || 'done');
    await p.waitForTimeout(3000); for (let i = 0; i < 6; i++) { await p.tap('#xpFwd'); await p.waitForTimeout(250); }
    let s; while ((s = await prog()) !== 'done' && Date.now() - t0 < 90000) await p.waitForTimeout(500);
    const t = Math.round((Date.now() - t0) / 1000); console.log('the graph (34 positions):', t + ' s, at', s);
    check('complete, in 35 s at most', s === 'done' && t <= 35, [s, t]);
    const e = await p.evaluate(() => ({ miss: explorer.game.fens.filter((f, i) => !explorer.game.E[i] || explorer.game.E[i].best === undefined).length, own: window.__own, cut: window.__cut || 0 }));
    check('every position evaluated, none given up', !e.miss, e); await p.waitForTimeout(3000);
    const own = await p.evaluate(() => window.__own); check('then your games\' analysis goes on, its searches never cut short', own > e.own && !e.cut, [own, e]);
    // the engine lost half-way: the percentage doesn't stay on screen as if it was still going
    await p.evaluate(() => { window.__stop = true; sfQueue.length = 0; REVIEW_SEEN.clear(); let n = 0; const f = bgEval; bgEval = (...a) => ++n > 5 ? Promise.resolve(FAILED) : f(...a); });
    await p.tap('#xpLoad'); await p.tap('[data-gp="pgn"]'); await p.fill('#gpPgn', G.replace(/ 16\..*/, ' *')); await p.waitForTimeout(12000); s = await prog(); check('a failed search doesn\'t leave the percentage stuck', s === 'done', s);
    check('no page error', !errs.length, errs);
  } catch (e) { bad++; console.log('FAIL', e.message); } finally { await b.close(); server.kill(); }
  console.log(bad ? bad + ' failed' : 'ok'); process.exit(bad ? 1 : 0);
})();
