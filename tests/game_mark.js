// The game move's mark (a bookmark) in both reviews: Candidate moves in each list that has it, Move selection in its tag;
// in place of the row's number, the moves still aligned; long moves and grades still on one line, in five languages; "Your move" in your games; the help says what it is.
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), PORT = 8979, cj = fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8'), OUT = process.env.SHOTS; let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ': ' + JSON.stringify(v))); };
(async () => {
  const s = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: R, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), errs = [];
  const px = (w, h) => ({ ...devices['Pixel 5'], viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  try {
    for (const [nm, o] of [['phone', px(412, 915)], ['small', px(360, 780)], ['sideways', px(873, 380)], ['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }]]) {
      const p = await (await b.newContext(o)).newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
      await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => typeof candEvals !== 'undefined' && candEvals && progressLoaded, null, { timeout: 30000 });
      await p.evaluate(() => sideGo('candidates')); await p.waitForTimeout(1200);
      const review = at => p.evaluate(at => { const q = pos(), t = candEvals[q.key][3].split(',').map(x => x.split(':')[0]), S = st('candidates'); q.hist = { ...q.hist, uci: t[at], san: sanForUci(q.fen, t[at]) };
        S.checked = false; S.picks = [t[0], t[3], t[4]].map((u, i) => ({ id: 'c_' + u, san: sanForUci(q.fen, u), from: u.slice(0, 2), to: u.slice(2, 4), uci: u, slot: i })); render(); document.getElementById('check').click(); }, at);
      const marks = () => p.evaluate(() => [...document.querySelectorAll('#app .layer:not(.ghost) .review-col')].map(c => c.querySelectorAll('.mini-game').length).join());
      if (nm === 'phone') { await review(0); const w = await p.evaluate(async () => { let early = 0, first = null; for (let i = 0; i < 600 && !first; i++) { const m = document.querySelector('#app .layer:not(.ghost) .mini-game'), b = document.querySelector('#app .layer:not(.ghost) .best-row'); if (m && !b) early++; if (m && b) first = { mark: getComputedStyle(m).animationName, best: getComputedStyle(b).animationName }; await new Promise(requestAnimationFrame); } return { early, first }; });
        check('it fades in with the highlight of the best move, not before', !w.early && w.first && w.first.mark === 'rowIn' && w.first.best === 'bestIn', w); await p.waitForFunction(() => st('candidates').countDone); }
      if (nm === 'phone') for (const [at, want] of [[1, '0,1'], [3, '1,0'], [0, '1,1']]) { await review(at); await p.waitForFunction(() => st('candidates').countDone, null, { timeout: 30000 }); check('marked where the game move is: ' + want, await marks() === want, await marks()); }
      else { await review(0); await p.waitForFunction(() => st('candidates').countDone, null, { timeout: 30000 }); }
      await p.waitForTimeout(700); if (OUT) await p.screenshot({ path: `${OUT}/cand_${nm}.png` });
      // the longest move and grade, in each language: nothing cut or on top of anything
      const fit = await p.evaluate(async () => { const out = []; for (const l of ['en', 'fr', 'de', 'es', 'it']) { settings.lang = l; setLanguage(); render(); await new Promise(r => setTimeout(r, 250));
          const host = document.querySelector('#app .layer:not(.ghost) .review-col'), u = pos().hist.uci;
          for (const [san, label, cp] of [['Qxd8+', 'Inaccuracy', -160], ['Nbxd7', 'Best', 40], ['Nf3', 'Blunder', -1250], ['Qxd8', 'Best', 50], ['Nxe4', 'Good', 30]]) {
            const old = host.querySelector('.mini-row'), d = document.createElement('div'); d.innerHTML = miniRowHtml({ uci: u, from: 'a1', to: 'a2', san, num: '1', color: '#888', outcome: { label, cp, mate: null } }, true); const r = d.firstElementChild; old.before(r); old.style.display = 'none'; await new Promise(q => setTimeout(q, 60));
            const box = (e, txt) => { if (txt) { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); } return e.getBoundingClientRect(); }, m = box(r.querySelector('.game-mark')), hit = b => b.left < m.right + 1 && b.right > m.left - 1 && b.top + 2 < m.bottom && b.bottom - 2 > m.top;
            out.push({ l, san, grade: r.querySelector('.mini-label').textContent, bad: hit(box(r.querySelector('.move-chip'))) || !!r.querySelector('.num') || Math.abs(box(r.querySelector('.move-chip')).left - box(host.querySelectorAll('.mini-row:not(.game) .move-chip')[0]).left) > 1.5 || hit(box(r.querySelector('.mini-label'), 1)) || hit(box(r.querySelector('.move-eval'), 1)), h: box(r).height, name: r.querySelector('.mini-game').getAttribute('aria-label') }); if (window.__keep !== san + l) { r.remove(); old.style.display = ''; } } }
        settings.lang = 'en'; setLanguage(); render(); return out; });
      check(nm + ': a long move and grade fit with the mark', fit.every(x => !x.bad && x.h <= 34.5), fit.filter(x => x.bad || x.h > 34.5));
      if (nm === 'phone') check('its name is translated', fit.filter(x => x.san === 'Nf3').map(x => x.name).join() === 'Game move,Coup joué,Partiezug,Jugada de la partida,Mossa della partita', fit.map(x => x.name));
      if (nm === 'phone') { const y = await p.evaluate(() => { const q = pos(), was = q.gameId; myGames.push({ id: 'gx', me: q.side }); q.gameId = 'gx'; const n = gameMoveName(); q.gameId = was; myGames.pop(); return n; }); check('your own game: Your move', y === 'Your move', y);
        const h = await p.evaluate(() => ['candidates', 'final'].map(a => JSON.stringify(HELP[a].review).split('game-mark').length - 1).join()); check('both helps show it', h === '1,1', h);
        await p.click('#helpBtn, .help-btn').catch(() => {}); await p.waitForTimeout(500); if (OUT) await p.screenshot({ path: `${OUT}/help_${nm}.png` }); await p.keyboard.press('Escape'); }
      await p.evaluate(() => { sideGo('home'); sideGo('final'); }); await p.waitForTimeout(2500);
      await p.evaluate(() => { const c = document.getElementById('check'); c.disabled = false; c.click(); }); await p.waitForFunction(() => st('final').revDone, null, { timeout: 30000 }); await p.waitForTimeout(500);
      const f = await p.evaluate(() => { const t = document.querySelectorAll('#reviewRows .badge'); return { n: t.length, mark: !!t[0].querySelector('.game-mark'), cut: t[0].scrollWidth > t[0].clientWidth + 1, h: t[0].closest('.review-row').getBoundingClientRect().height }; });
      /* (a narrow phone: the tag gives way to a long move and grade) */ check(nm + ': Move selection, the mark in the tag', f.n === 1 && f.mark && (!f.cut || nm === 'small') && f.h <= 34.5, f); if (OUT) await p.screenshot({ path: `${OUT}/final_${nm}.png` });
    }
    check('no page error', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e); } finally { await b.close(); s.kill(); }
  console.log(bad ? 'FAILED ' + bad : 'all passed'); process.exit(bad ? 1 : 0);
})();
