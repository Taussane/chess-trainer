// The effects (beta only): the position of the day's border until it's played, Check's pulse and shine as it unlocks,
// Continue's and Next line's shine, the rows' ticks and settling while ranking, the press. Nothing of it on the live page.
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const R = path.join(__dirname, '..'), PORT = 8985, OUT = process.env.SHOTS; let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ': ' + JSON.stringify(v))); };
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: R, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), errs = [];
  const phone = { ...devices['Pixel 5'], viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 }, shot = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/fx_${n}.png` }); };
  const open = async (at, o) => { const p = await (await b.newContext(o)).newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.route('**/*', r => r.request().url().startsWith('http://localhost') ? r.continue() : r.abort());
    await p.addInitScript(() => { window.__fx = []; new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('shine') && !n.classList.contains('glow')) __fx.push(n.parentElement.id || 'day'); }))).observe(document, { childList: true, subtree: true });
      const a = Element.prototype.animate; Element.prototype.animate = function (k, o) { if (k[0] && k[0].boxShadow) __fx.push('pulse ' + this.id); return a.call(this, k, o); }; });
    await p.goto(`http://localhost:${PORT}${at}`); await p.waitForFunction(() => typeof candEvals !== 'undefined' && candEvals && masterEvals && progressLoaded, null, { timeout: 30000 }); return p; };
  const fx = p => p.evaluate(() => __fx.splice(0)), day = (p, a) => p.evaluate(a => { const d = dayNo() + 1000; openDaily((d % 2 ? 'candidates' : 'final') === a ? d : d + 1); }, a);
  const drag = async (p, from, rows) => { const r = p.locator('#ranked .rate-row'), x = await r.nth(from).boundingBox(), X = x.x + 80, Y = x.y + x.height / 2; await p.mouse.move(X, Y); await p.mouse.down(); await p.mouse.move(X, Y + rows * x.height, { steps: 12 }); };
  try {
    for (const [nm, o] of [['phone', phone], ['desktop', { viewport: { width: 1440, height: 900 } }]]) {
      const p = await open('/beta/', o); await p.waitForSelector('#app .card[data-daily] .shine', { state: 'attached', timeout: 5000 }); await p.waitForTimeout(800); await shot(p, 'day_' + nm);
      check(nm + ': the day\'s border shines', (await fx(p)).includes('day')); await p.waitForTimeout(1200); check(nm + ': then nothing left on the card', await p.evaluate(() => !document.querySelector('.shine')));
      await day(p, 'candidates'); await p.waitForTimeout(1200); await fx(p);
      const pick = n => p.evaluate(n => { const q = pos(), s = st('candidates'), t = candEvals[q.key][3].split(',').map(x => x.split(':')[0]); s.picks = t.slice(0, n).map((u, i) => ({ id: 'c_' + u, san: sanForUci(q.fen, u), from: u.slice(0, 2), to: u.slice(2, 4), uci: u, slot: i })); render(); }, n);
      await pick(2); await p.waitForTimeout(200); check(nm + ': two picks, nothing', !(await fx(p)).length); await pick(3); await p.waitForTimeout(150); await shot(p, 'check_' + nm); const v = await fx(p);
      check(nm + ': the third, Check pulses and shines', v.join() === 'check,pulse check' || v.join() === 'pulse check,check', v); await p.evaluate(() => render()); check(nm + ': redrawn, the shine goes on', await p.evaluate(() => !!document.querySelector('#check .shine')));
      await p.waitForTimeout(900); await p.evaluate(() => { render(); __fx.length = 0; fxShine(); }); check(nm + ': again from time to time, no pulse', (await fx(p)).join() === 'check');
      await p.click('#check'); await p.waitForFunction(() => st('candidates').countDone, null, { timeout: 30000 }); await fx(p); await p.waitForTimeout(700); await shot(p, 'next_' + nm); check(nm + ': Continue shines as soon as it has faded in', (await fx(p)).join() === 'nextPos');
      await day(p, 'final'); await p.waitForFunction(() => document.querySelectorAll('#ranked .rate-row').length === 4); await p.waitForTimeout(2500);
      await p.evaluate(() => { window.__k = []; const f = explorerSound; explorerSound = (c, a, r) => { __k.push(r); f(c, a, r); }; __fx.length = 0; }); const was = await p.evaluate(() => st('final').order.slice());
      await drag(p, 1, .3); await p.mouse.up(); await p.waitForTimeout(450); check(nm + ': put back where it was, the sound too', await p.evaluate(() => __k.splice(0).join()) === '1.25'); await fx(p);
      await drag(p, 0, 2); await p.waitForTimeout(60); await shot(p, 'drag_' + nm); check(nm + ': a tick for each row passed', await p.evaluate(() => __k.join()) === '1.7,1.7', await p.evaluate(() => __k)); await p.mouse.up(); await p.waitForTimeout(450);
      const now = await p.evaluate(() => [st('final').order.slice(), [...document.querySelectorAll('#ranked .rate-row')].map(r => r.dataset.id), document.querySelectorAll('#ranked .dragging').length]), want = [was[1], was[2], was[0], was[3]].join();
      check(nm + ': let go, in its place', now[0].join() === want && now[1].join() === want && !now[2], now); const w = await fx(p); check(nm + ': the order changed, Check pulses and shines', w.includes('check') && w.includes('pulse check'), w);
      { await drag(p, 3, -3); await p.mouse.up(); await p.evaluate(() => document.getElementById('check').click()); await p.waitForTimeout(500); const z = await p.evaluate(() => [st('final').checked, st('final').order[0]]); check(nm + ': Check tapped at once: the last move counts', z[0] && z[1] === was[3], z); }
      await p.waitForFunction(() => st('final').revDone, null, { timeout: 30000 }); const h = await p.locator('#nextPos').boundingBox(); await p.mouse.move(h.x + 9, h.y + 9); await p.mouse.down(); await p.waitForTimeout(150); check(nm + ': pressed, it dips', Math.abs(await p.evaluate(() => +getComputedStyle(document.getElementById('nextPos')).scale) - .97) < .001); await p.mouse.move(2, 2); await p.mouse.up();
      await p.evaluate(() => { openDaily(dayNo()); }); await p.waitForTimeout(600); await p.evaluate(() => { recordResult(st(screen), screen, 80); }); await p.evaluate(() => { screen = 'home'; render(); }); await p.waitForTimeout(300); await fx(p); await p.waitForTimeout(1900);
            check(nm + ': played, its border is still', await p.evaluate(() => !!document.querySelector('[data-daily] .pv-done')) && !(await fx(p)).length); await p.context().close(); }
    { const p = await open('/beta/', phone); await p.evaluate(() => { for (let i = 0; i < 40; i++) results.push({ a: 'final', acc: 50, ts: Date.now() - 9e8 - i, key: 'x' + i }); }); await day(p, 'final'); await p.waitForFunction(() => document.querySelectorAll('#ranked .rate-row').length === 4); await p.waitForTimeout(2500);
      const en = await p.evaluate(() => !document.getElementById('check').disabled); await fx(p); await drag(p, 0, 1); await p.mouse.up(); await p.waitForTimeout(450); const v = await fx(p); check('Check never disabled: it shines, no pulse', en && v.join() === 'check', [en, v]);
await p.context().close(); }
    // (a phone marks what a held finger is on as hovered: the mouse over it stands for that here, on a screen without hover)
    { const p = await open('/beta/', phone), q = '#app [data-go="candidates"]'; await p.waitForTimeout(800); const x = await p.locator(q).boundingBox(), look = () => p.evaluate(q => { const s = getComputedStyle(document.querySelector(q)); return [s.borderColor, s.backgroundColor, s.transform, s.filter].join('|'); }, q), a = await look();
      await p.mouse.move(x.x + 200, x.y + 80); await p.mouse.down(); await p.waitForTimeout(600); const v = await look(), dip = await p.evaluate(q => +getComputedStyle(document.querySelector(q)).scale, q); check('a finger held on a card: only the dip', v === a && dip === .97, [a, v, dip]); await p.context().close(); }
    const q = await open('/', phone); await q.waitForTimeout(2200); check('live: nothing', !(await fx(q)).length && !await q.evaluate(() => BETA));
    const c = await open('/beta/', { ...phone, reducedMotion: 'reduce' }); await c.waitForTimeout(2200); check('reduced motion: nothing', !(await fx(c)).length);
    const rp = await open('/beta/', phone); await rp.evaluate(() => localStorage.setItem('cst.repBuiltin', '1')); await rp.reload(); await rp.waitForTimeout(2500); await rp.evaluate(() => { screen = 'repertoire'; render(); }); await rp.waitForTimeout(2000); await fx(rp); await rp.evaluate(() => { rep.drill.done = true; render(); }); await rp.waitForTimeout(800); check('Next line shines', (await fx(rp)).includes('repNext'));
    check('no page error', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e); } finally { await b.close(); srv.kill(); }
  console.log(bad ? 'FAILED ' + bad : 'all passed'); process.exit(bad ? 1 : 0);
})();
