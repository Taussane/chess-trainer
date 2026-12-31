// The beta's celebrations: 100% (gold, a bounce, sparks, once), the position of the day's master move found (a banner under the
// board, or by the player's name), its share message; none of it on the live site.
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), PORT = 8984, cj = fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8'), OUT = process.env.SHOTS; let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ': ' + JSON.stringify(v))); };
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: R, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), errs = [];
  const px = (width, height) => ({ ...devices['Pixel 5'], viewport: { width, height }, deviceScaleFactor: 2 });
  const open = async (at, o) => { const p = await (await b.newContext(o)).newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.startsWith('https://chessstrategy.org/')) return r.fulfill({ path: R + new URL(u).pathname }).catch(() => r.abort()); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.addInitScript(() => { window.__sp = 0; new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => { if (n.className === 'spark') window.__sp++; }))).observe(document, { childList: true, subtree: true }); navigator.share = async d => { window.__share = d.text; }; });
    await p.goto(`http://localhost:${PORT}${at}`); await p.waitForFunction(() => typeof candEvals !== 'undefined' && candEvals && masterEvals && progressLoaded, null, { timeout: 30000 }); return p; };
  // today's position or yesterday's: odd days Candidate moves, even ones Move selection. how: 'full' (all right), 'miss' (the game move not found)
  const play = async (p, a, how) => { await p.evaluate(a => { const d = dayNo() + 1000; openDaily((d % 2 ? 'candidates' : 'final') === a ? d : d + 1); }, a); await p.waitForTimeout(700); if (a === 'final') await p.waitForFunction(() => Array.isArray(finalMoves(pos())));
    await p.evaluate(([a, how]) => { const q = pos(), s = st(a);
      if (a === 'candidates') { const t = candEvals[q.key][3].split(',').map(x => x.split(':')[0]); s.picks = (how === 'miss' ? [t[1], t[2], t[3]] : [t[0], t[1], t[2]]).map((u, i) => ({ id: 'c_' + u, san: sanForUci(q.fen, u), from: u.slice(0, 2), to: u.slice(2, 4), uci: u, slot: i })); }
      else { const m = finalMoves(q), ev = finalEval(q, m), v = x => moveOutcome(q.fen, x.uci, ev).moverCp; s.order = m.slice().sort((x, y) => v(y) - v(x)).map(x => x.id); if (how === 'miss') s.order.reverse(); s.swapped = true; }
      render(); const c = document.getElementById('check'); c.disabled = false; c.click(); }, [a, how]);
    await p.waitForFunction(a => a === 'final' ? st(a).revDone : st(a).countDone, a, { timeout: 30000 }); };
  const seen = p => p.evaluate(() => { const n = document.querySelector('.score-num.full'), f = [...document.querySelectorAll('.found')], e = f[0], r = e && e.getBoundingClientRect(), hit = q => { const x = document.querySelector(q); if (!x || !r) return false; const c = x.getBoundingClientRect(); return r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top; };
    return { acc: (document.querySelector('#candAcc, #finalAcc') || {}).textContent, full: !!n, sparks: window.__sp, n: f.length, ban: !!e && e.classList.contains('ban'), text: e && e.textContent, over: hit('#app .panel') || hit('#board'), out: !!r && (r.right > innerWidth || r.bottom > innerHeight || r.left < 0), who: pos().title.split(' – ')[pos().side === 'w' ? 0 : 1] }; });
  try {
    for (const [nm, o] of [['phone', px(412, 915)], ['small', px(360, 640)], ['sideways', px(873, 380)], ['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }]]) for (const a of ['candidates', 'final']) {
      const p = await open('/beta/', o); await play(p, a, 'full'); if (OUT) { await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/cel_${a}_${nm}.png` }); } const v = await seen(p);
      check(`${nm}, ${a}: 100% in gold, sparks once, the master's move said, on nothing else`, v.acc === '100%' && v.full && v.sparks === 22 && v.n === 1 && !v.over && !v.out && (v.ban ? v.text === `You found ${v.who}'s move!` : v.text === 'You found it!'), v);
      if (nm === 'phone') { check(a + ': a banner on his phone', v.ban, v); await p.evaluate(() => { render(); render(); }); await p.waitForTimeout(300); const w = await seen(p); check(a + ': redrawn, nothing twice', w.sparks === 22 && w.n === 1 && w.full, w);
        await p.evaluate(() => sharePosition()); const t = await p.evaluate(() => window.__share); check(a + ': the share message', t === `I found ${v.who}'s move in the position of the day. Can you?`, t);
        const all = await p.evaluate(() => ['fr', 'de', 'es', 'it'].map(l => { settings.lang = l; setLanguage(); render(); const e = document.querySelector('.found'); return l + ':' + e.classList.contains('ban') + ':' + e.textContent; })); console.log('     ' + all.join('\n     ')); check(a + ': the banner in every language', all.every(x => x.includes(':true:') && !x.includes('You found')), all); }
      await p.context().close(); }
    const m = await open('/beta/', px(412, 915)); for (const a of ['candidates', 'final']) { await play(m, a, 'miss'); const v = await seen(m); check(a + ', not found: nothing said, the score shared', v.n === 0 && !v.full && !v.sparks, v); await m.evaluate(() => sharePosition()); const t = await m.evaluate(() => window.__share); check(a + ': the usual message', /^I scored \d+% on the position of the day/.test(t), t); }
    const l = await open('/', px(412, 915)); await play(l, 'candidates', 'full'); const v = await seen(l); check('the live site as before', v.acc === '100%' && !v.full && !v.n && !v.sparks, v);
    check('no page error', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e); } finally { await b.close(); srv.kill(); }
  console.log(bad ? 'FAILED ' + bad : 'all passed'); process.exit(bad ? 1 : 0);
})();
