// tests/puzzles.js (node; needs playwright): the puzzles test (beta, owner only), by taps on a phone: every puzzle of
// puzzles-test.json legal, its grades complete; only the owner sees it; a wrong move (its grade, Try again), Show move,
// a whole line with their replies, the score kept, the next one; the same boxes as the Opening trainer's drill; Explore
// and back; the phone's back button; sideways and desktop.
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), PORT = 8981, cj = fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8'), OUT = process.env.SHOTS; let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ': ' + JSON.stringify(v))); };
(async () => {
  const s = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: R, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), errs = [];
  const px = (w, h) => ({ ...devices['Pixel 5'], viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const open = async (o, owner, url = '/beta/') => { const p = await (await b.newContext(o)).newPage(); await p.addInitScript(() => localStorage.setItem('cst.repBuiltin', '1')); p.on('pageerror', e => errs.push(String(e)));
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.goto(`http://localhost:${PORT}${url}`); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
    await p.evaluate(owner => { if (owner) lichessAuth = { username: 'Taussane' }; screen = 'account'; render(); }, owner); await p.waitForTimeout(400); return p; };
  const box = p => p.evaluate(() => ['h1', '.pos-title', '#board', '.layer:not(.ghost)', '#repMv', '.rep-prompt', '.actions-row'].map(q => { const r = document.querySelector('#app ' + q).getBoundingClientRect(); return [q, Math.round(r.top), q === '#board' ? Math.round(r.width) : Math.round(r.left)]; }));
  const txt = p => p.evaluate(() => document.querySelector('#app .rep-prompt').textContent);
  try {
    for (const [nm, a] of [['a visitor on the beta', [px(412, 915), false]], ['the owner on the live site', [px(412, 915), true, '/']]]) { const p = await open(...a); check(nm + ": no puzzles", !await p.$('#pfPuzzles')); await p.context().close(); }
    for (const [nm, o] of [['phone', px(412, 915)], ['small', px(360, 780)], ['sideways', px(873, 380)], ['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }]]) {
      const p = await open(o, true), tap = async q => { await p.waitForSelector(q); nm === 'desktop' ? await p.click(q) : await p.tap(q); }, sq = async q => tap(`#board .sq[data-sq="${q}"]`), shot = async k => { if (OUT) { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/pz_${nm}_${k}.png` }); } };
      await p.evaluate(() => { screen = 'repertoire'; rep = null; render(); }); await p.waitForTimeout(700); const drill = await box(p);
      await p.evaluate(() => { screen = 'account'; render(); }); await tap('#pfPuzzles'); await p.waitForSelector('#repMv'); await p.waitForTimeout(1000); await shot(1);
      check(nm + ": laid out as the Opening trainer's drill", JSON.stringify(await box(p)) === JSON.stringify(drill), [await box(p), drill]);
      if (nm === 'phone') { const v = await p.evaluate(() => { const out = []; pzList.forEach(([game, ply, line], i) => { const g = new Chess(); GAME_MOVES[game].split(' ').slice(0, ply).forEach(s => g.move(s)); line.forEach(([u, gr, rp], k) => { const l = g.moves({ verbose: true }).map(pzUci).sort();
          if (l.length !== gr.length || l[gr.indexOf('*')] !== u || !(k ? /^[imb*]+$/ : /^[mb*]+$/).test(gr) || !g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }) || (k < line.length - 1) !== !!rp || rp && !g.move({ from: rp.slice(0, 2), to: rp.slice(2, 4), promotion: rp[4] })) out.push([i + 1, k]); }); }); return [pzList.length, out]; });
        check(`the ${v[0]} puzzles: legal, graded, one good move`, v[0] >= 10 && !v[1].length, v[1]); }
      // the longest line, from the board: first a wrong move
      await p.evaluate(() => { let k = 0; pzList.forEach((x, i) => { if (x[2].length > pzList[k][2].length) k = i; }); pz = { i: k - 1 }; const o = pzDone(); delete o[pzCode(pzList[k])]; pzStart(); }); await p.waitForTimeout(900);
      const u = await p.evaluate(() => pz.line.map(x => x[0])), w = await p.evaluate(() => { const g = new Chess(pzPos().fen); return g.moves({ verbose: true }).filter(m => pzUci(m) !== pz.line[0][0] && !m.promotion).map(pzUci)[0]; });
      await sq(w.slice(0, 2)); await sq(w.slice(2, 4)); await p.waitForTimeout(500); await shot(2);
      check(nm + ': a wrong move, its grade and its badge', /is an? (Inaccuracy|Mistake|Blunder)\./.test(await txt(p)) && !!await p.$('.xpg-badge'), await txt(p));
      await tap('#pzRetry'); await p.waitForTimeout(400); check(nm + ': Try again, back to the question', await txt(p) === 'Only one move is good. Find it.', await txt(p));
      for (let k = 0; k < u.length; k++) { if (k === 1) { await tap('#repShow'); await p.waitForTimeout(200); await shot(3); }
        await sq(u[k].slice(0, 2)); await sq(u[k].slice(2, 4)); if (u[k][4]) await tap(`.promo-piece[data-p="${u[k][4]}"]`); await p.waitForTimeout(1300);
        if (k === 1 && u.length > 2) { await tap('#pzPrev'); const a = await p.evaluate(() => pz.at); await tap('#pzFwd'); check(nm + ': ◀ ▶ over the moves played', a === 3 && await p.evaluate(() => pz.at) === null, a); } }
      check(nm + ': solved, the first and the shown move not counted', await txt(p) === (u.length > 1 ? `Solved: ${u.length - 2} of ${u.length} moves found first time.` : 'Solved.'), await txt(p)); await shot(4);
      check(nm + ': kept', await p.evaluate(() => pzDone()[pzCode(pzList[pz.i])]) === Math.round(100 * (u.length - 2) / u.length));
      const over = await p.evaluate(() => { const l = document.querySelector('#app .rep-prompt'), r = document.querySelector('#app .actions-row').getBoundingClientRect(); return [document.documentElement.scrollWidth > innerWidth, l.getBoundingClientRect().bottom > r.top]; }); check(nm + ': nothing over or outside', !over[0] && !over[1], over);
      await tap('#pzXp'); await p.waitForTimeout(700); check(nm + ': Explore opens the line', await p.evaluate(() => screen === 'explorer' && explorer.sans.length === explorer.at && explorer.at > 10)); await p.evaluate(() => exploreReturn()); await p.waitForTimeout(500);
      check(nm + ': back to the puzzle, as it was', (await txt(p)).startsWith('Solved'), await p.evaluate(() => screen));
      const i0 = await p.evaluate(() => pz.i); await tap('#repNext'); await p.waitForTimeout(600); check(nm + ': Next puzzle', await p.evaluate(() => pz.i) !== i0);
      if (nm === 'phone') { // one without a mistake
        await p.evaluate(() => { const k = pzList.findIndex(x => x[2].length === 1 && !x[2][0][0][4]); pz = { i: k - 1 }; localStorage.removeItem(PZ_KEY); pzStart(); }); await p.waitForTimeout(800); const q = await p.evaluate(() => pz.line[0][0]); await sq(q.slice(0, 2)); await sq(q.slice(2, 4)); await p.waitForTimeout(600); await shot(5);
        check('no mistake: a tick', await txt(p) === 'Solved, no mistakes.' && !!await p.$('.line-tick'), await txt(p)); await p.goBack(); await p.waitForTimeout(500); check("the phone's back button: the profile", await p.evaluate(() => screen) === 'account', await p.evaluate(() => screen)); await shot(6); }
      await p.context().close(); }
  } catch (e) { bad++; console.log('FAIL ' + e.stack); }
  check('no page error', !errs.length, errs); await b.close(); s.kill(); process.exit(bad ? 1 : 0);
})();
