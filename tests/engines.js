// tests/engines.js (node; needs playwright): the games' analysis with several engines on the real engine: every position
// analysed once, by more than one engine; the helpers wait while a board is open and stop at the end; the screen lock is held
// only meanwhile, for everyone; one on an iPhone or with little memory; the owner's speed test and switch, on a phone.
const { chromium, devices } = require('playwright'), path = require('path'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8953'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ': ' + JSON.stringify(v))); };
const PGN = '[Event "x"]\n[Site "https://lichess.org/abcdefgh"]\n[White "TestPlayer"]\n[Black "Other"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 Nxe4 8. O-O Bxc3 9. d5 Bf6 10. Re1 Ne7 11. Rxe4 d6 12. Bg5 1-0';
(async () => {
  await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), errs = [];
  const open = async at => { const p = await (await b.newContext({ ...devices['Pixel 5'], viewport: { width: 412, height: 915 } })).newPage(); p.on('pageerror', e => errs.push(at + e.message));
    await p.route('**/*', r => r.request().url().startsWith('http://localhost') ? r.continue() : r.abort());
    await p.addInitScript(() => { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
      window.__w = []; window.__lock = []; const W = Worker; window.Worker = class extends W { constructor(...a) { super(...a); this.n = 0; __w.push(this); } postMessage(m) { if (/^go/.test(m)) { this.n++; this.last = m; } super.postMessage(m); } terminate() { this.off = true; super.terminate(); } };
      Object.defineProperty(navigator, 'wakeLock', { get: () => ({ request: () => new Promise(r => setTimeout(() => { const l = { on: true, addEventListener() {}, release: async () => { l.on = false; } }; __lock.push(l); r(l); }, 300)) }) }); });
    await p.goto('http://localhost:8953/' + at); await p.waitForFunction(() => sfState === 'ready' && progressLoaded, null, { timeout: 60000 }); return p; };
  const start = p => p.evaluate(t => { importPgnText(t, true, 'TestPlayer'); }, PGN);
  const done = p => p.waitForFunction(() => !myBgRunning && myGames.length && myGames[0].pass && myGames[0].rv && myGames[0].rv.full, null, { timeout: 90000 });
  const state = p => p.evaluate(() => ({ w: __w.map(x => [x.n, !!x.off, x.last || '']), n: Object.keys(myGames[0].pass.l).length, plies: myGames[0].sans.length, empty: Object.values(myGames[0].pass.l).filter(x => x.split(',').length < 5).length, evals: myGames[0].evals.filter(Boolean).length, locks: __lock.map(l => l.on), helpers: passHelpers.length, twice: __w.reduce((t, x) => t + x.n, 0) }));
  try {
    for (const k of [2, 3]) { const p = await open('beta/'); await p.evaluate(k => localStorage.setItem('cst.engines', k), k); await start(p); await done(p); await p.waitForTimeout(500); const s = await state(p);
      check(k + ' engines: each position analysed, by all of them, five moves each', s.n === s.plies && s.evals === s.plies && !s.empty && s.w.length === k && s.w.every(x => x[0] > 2), s);
      check(k + ' engines: 300,000 positions a search, the helpers stopped at the end', s.w.slice(1).every(x => x[1] && /nodes 300000 movetime 1000/.test(x[2])) && !s.helpers, s);
      const eta = await p.evaluate(() => { const g = i => ({ ...myGames[0], id: 'q' + i, pass: null, status: 'queued' }), keep = myGames, pace = myPace.ms / myPace.n; myGames = Array.from({ length: 200 }, (_, i) => g(i)); myEta = etaShown = null;
        updateMyEta(); const early = myEta; myPace.ms = pace * 60; myPace.n = 60; updateMyEta(); const later = myEta; myGames = keep; myEta = etaShown = null; return { pace, early, later }; });
      check(k + ' engines: the time left counts the real pace, not the first wait, and shows once there is enough', eta.pace < 1500 && eta.early === null && /^(\d+ min|1 h)/.test(eta.later || ''), eta);
      check(k + ' engines: the screen may sleep once done', s.locks.length > 0 && s.locks.every(x => !x), s.locks); await p.context().close(); }
    { const p = await open('beta/'); await start(p); await p.waitForFunction(() => __w.length === 2 && __w[1].n > 1); check('the screen stays on meanwhile, for everyone', await p.evaluate(() => __lock.some(l => l.on)), 0);
      await p.evaluate(() => { screen = 'explorer'; }); await p.waitForTimeout(1500); const n = await p.evaluate(() => __w[1].n); await p.waitForTimeout(2000); check('the helper waits while a board is open', await p.evaluate(() => __w[1].n) === n, n);
      await p.evaluate(() => { __w[1].dispatchEvent(new Event('error')); screen = 'home'; }); await done(p); const s = await state(p); check('a helper that fails: the game is still complete', s.n === s.plies && !s.empty, s); await p.context().close(); }
    { const p = await open(''); await start(p); await done(p); await p.waitForTimeout(500); const s = await state(p); check('the live site: two engines, the screen lock released', s.w.length === 2 && s.w[1][0] > 2 && s.n === s.plies && !s.empty && s.locks.length > 0 && s.locks.every(x => !x), s);
      const one = await p.evaluate(() => { const as = o => { for (const k in o) Object.defineProperty(navigator, k, { get: () => o[k], configurable: true }); const n = enginesFor(); for (const k in o) delete navigator[k]; return n; };
        return [as({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }), as({ platform: 'MacIntel', maxTouchPoints: 5 }), as({ deviceMemory: 2 }), enginesFor()].join(); });
      check('one engine on an iPhone, an iPad or with little memory', one === '1,1,1,2', one); await p.context().close(); }
    { const p = await open('beta/'); await p.evaluate(() => { lichessAuth = { username: 'Taussane' }; screen = 'account'; render(); }); await p.waitForSelector('#pfSpeed');
      await p.tap('[data-engines="3"]'); check('the switch keeps the choice', await p.evaluate(() => enginesFor() === 3 && document.querySelector('[data-engines="3"]').classList.contains('active')), 0);
      await p.tap('#pfSpeed'); await p.waitForFunction(() => speedT && !speedT.now, null, { timeout: 120000 }); const r = await p.evaluate(() => ({ rows: [...document.querySelectorAll('#pfSpeedT tr')].map(x => x.textContent), off: __w.slice(1).every(x => x.off), wide: document.documentElement.scrollWidth }));
      check('the speed test: four times, its engines stopped, fits the phone', r.rows.length === 4 && r.off && r.wide <= 412, r); console.log(r.rows.join(' | ')); if (process.env.SHOTS) { await (await p.$('#pfSpeed')).scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.SHOTS + '/speed.png' }); } }
    { const p = await open('beta/'); check('a search stopped mid-depth: no move lost', await p.evaluate(() => { const l = (uci, d, cp) => ({ uci, d, cp, mate: null, pv: [uci] });   // (seen on the real engine: c7c6 and b8c6 twice)
        const d12 = { 1: l('e7e5', 12, -28), 2: l('b8c6', 12, -38), 3: l('e7e6', 12, -40), 4: l('c7c6', 12, -41), 5: l('d7d5', 12, -45) }, d13 = { 1: l('e7e5', 13, -29), 2: l('e7e6', 13, -40), 3: l('b8c6', 13, -40), 4: l('c7c6', 13, -41), 5: l('b8c6', 13, -40) }, d14 = { 1: l('e7e5', 14, -29), 2: l('c7c6', 14, -41) };
        return rankedLines({ ...d13, ...d14 }, { 12: d12, 13: d13, 14: d14 }).map(x => x.uci).join(); }) === 'e7e5,b8c6,e7e6,c7c6,d7d5', 0); await p.context().close(); }
    { const p = await open('beta/'); const r = await p.evaluate(() => {   // 200 games of 55 searches at 0.7 s, every fifth 2.5 times slower, 20 games at half speed in the middle: the time shown after each game
        let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, now = Date.now; let clock = 1e12; Date.now = () => clock; myGames = Array.from({ length: 200 }, (_, i) => ({ id: 'e' + i, sans: ['e4'], positions: [] })); myDone.clear();
        myGames.forEach(g => { myPassPlies[g.id] = Array.from({ length: 55 }, (_, i) => i + 1); }); Object.assign(myPace, { ms: 0, n: 0, last: 0, spent: 0 }); etaShown = myEta = null; const seen = [], t0 = clock;
        for (let i = 0; i < 200; i++) { const v = 700 * (i % 5 ? 1 : 2.5) * (i > 80 && i < 100 ? 2 : 1) * (0.8 + 0.4 * rnd()); for (let k = 0; k < 55; k++) { clock += v; countSearch(); } myDone.add('e' + i); updateMyEta(); if (etaShown && i > 1 && i < 199) seen.push([etaShown.ms / 60000, (clock - t0) / 60000]); }
        const total = (clock - t0) / 60000; Date.now = now; myGames = []; myDone.clear(); let up = 0; seen.forEach((x, i) => { if (i) up = Math.max(up, x[0] - seen[i - 1][0]); });
        return { total, up, off: Math.max(...seen.filter((x, i) => i > 10).map(x => Math.abs(x[0] - (total - x[1])))), end: seen.at(-1)[0] }; });
      check('the time left: up by 5 minutes at most at a time, within a quarter of the truth, down to nothing', r.up <= 5 && r.off <= r.total / 4 && r.end < 3, r); console.log(JSON.stringify(r)); await p.context().close(); }
    check('no page error', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e.message); } finally { await b.close(); server.kill(); }
  console.log(bad ? 'FAILED ' + bad : 'all passed'); process.exit(bad ? 1 : 0);
})();
