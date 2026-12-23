// tests/sideways_bars.js (node; needs playwright): a phone held sideways in the browser, its bars hidden (Chrome's: the
// page is taller than with them, 100svh stays the height with them): the board as big as with the same room in the
// installed app. Playwright has no bars: 100svh is replaced by the height it would be (his Pixel 6: 271 of 383 px).
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const s = spawn('python3', ['-m', 'http.server', '8941'], { cwd: R, stdio: 'ignore' }), cj = fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8');
(async () => { await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), out = {}; let fail = 0;
  for (const bars of [false, true]) { const p = await (await b.newContext({ viewport: { width: 816, height: 383 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
    await p.route('**/*', async r => { const u = r.request().url(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); if (!u.startsWith('http://localhost')) return r.abort();
      if (bars && u.endsWith(':8941/')) return r.fulfill({ body: fs.readFileSync(R + '/index.html', 'utf8').replace(/100svh/g, '271px'), contentType: 'text/html' }); return r.continue(); });
    await p.goto('http://localhost:8941/'); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
    for (const scr of ['candidates', 'final', 'explorer', 'settings', 'repertoire']) { await p.evaluate(s => { firstVisit = null; routine = false; if (s === 'candidates' || s === 'final') openActivity(s); else if (s === 'explorer') { exploreFrom(curPos); } else { screen = s; if (s === 'repertoire') { rep = null; } render(); } }, scr); await p.waitForTimeout(700);
      const m = await p.evaluate(() => { const q = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }; return { board: q('.board-outer'), app: q('#app'), panel: q('#app > .panel, #app > .panel-stack') }; });
      (out[scr] = out[scr] || []).push(m); if (process.env.SHOT && bars) await p.screenshot({ path: process.env.SHOT + scr + '.png' }); } }
  for (const [k, [a, z]] of Object.entries(out)) { const ok = JSON.stringify(a) === JSON.stringify(z); if (!ok) fail = 1; console.log((ok ? 'ok   ' : 'FAIL ') + k + ': board ' + JSON.stringify(a.board) + (ok ? '' : ', with the bars hidden ' + JSON.stringify(z) + ' instead of ' + JSON.stringify(a))); }
  await b.close(); s.kill(); process.exit(fail); })().catch(e => { console.log('FAIL', e); s.kill(); process.exit(1); });
