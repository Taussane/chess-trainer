// tests/repertoire_slide.js (node; needs playwright): the Opening trainer's pages slide as the site's others do: in from the right
// going a level deeper, from the left coming back (its arrow or the phone's Back); not between Import's tabs, nor while its
// search is typed, nor on desktop.
const { chromium, devices } = require('playwright'), path = require('path'), fs = require('fs'), { spawn } = require('child_process'), ROOT = path.join(__dirname, '..');
const server = spawn('python3', ['-m', 'http.server', '8957'], { cwd: ROOT, stdio: 'ignore' }), cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8'); let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ': ' + JSON.stringify(v))); };
(async () => {
  await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), errs = [];
  const open = async o => { const p = await (await b.newContext(o)).newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.goto('http://localhost:8957/'); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded); await p.evaluate(async () => { bgEval = () => new Promise(() => {}); await repStartersLoad(); repLoad(); const o = stbList().find(x => x.c === 'w'); repStarterNote(o.c, o.sans, o.name, 1); repAddLinesBulk(o.c, repStarterReady(o.c, o.sans, 1), true);
      window.__s = []; const a = document.getElementById('app'); let was = ''; new MutationObserver(() => { const c = (a.className.match(/page-(fwd|back)/) || [])[1] || ''; if (c && c !== was) __s.push(c); was = c; }).observe(a, { attributes: true, attributeFilter: ['class'] }); render(); }); await p.waitForTimeout(400); return p; };
  try {
    const p = await open(devices['Pixel 5']), did = async f => { await p.evaluate(() => { __s = []; }); await f(); await p.waitForTimeout(600); return (await p.evaluate(() => __s)).join(); };
    const step = async (n, want, f) => { const got = await did(f); check(n + ': ' + (want || 'no slide'), got === want, got); }, tap = s => () => p.tap(s), view = () => p.evaluate(() => [screen, rep && rep.view, rep && rep.im && rep.im.src].join('|'));
    await step('home to the Opening trainer', 'fwd', () => p.evaluate(() => { screen = 'repertoire'; render(); }));
    await step('to Repertoire', 'fwd', tap('#repReview')); await step('to a line', 'fwd', () => p.evaluate(() => document.querySelector('.rep-view').click())); check('(a line)', /see/.test(await view()), await view());
    await step('to the explorer from it', 'fwd', tap('#repSeeXp')); await step('back to the line, by the phone', 'back', () => p.goBack()); check('(the line again)', /see/.test(await view()), await view());
    await step('to Edit line', 'fwd', tap('#repSeeEdit')); await step('back from Edit', 'back', tap('#repLineBack')); await step('back to Repertoire', 'back', tap('#repSeeBack'));
    await step('to Import', 'fwd', tap('#repImport'));
    for (const src of ['open', 'games', 'study', 'open']) await step('Import\'s tab ' + src, '', () => p.evaluate(s => { rep.im.src = s; render(); }, src));
    await step('an opening opened', 'fwd', () => p.evaluate(() => document.querySelector('[data-go]').click()));
    await step('back up', 'back', tap('#repImBack'));
    if (await p.$('#repOpQ')) { await step('a search typed', '', () => p.type('#repOpQ', 'ital')); await step('cleared', '', () => p.evaluate(() => { const q = document.getElementById('repOpQ'); q.value = ''; q.oninput && q.oninput(); })); }
    await step('Import to Repertoire, by the phone', 'back', () => p.goBack()); await step('to the drills', 'back', tap('#repBack')); await step('home', 'back', tap('#homeBtn'));
    const d = await open({ viewport: { width: 1440, height: 900 } }); await d.evaluate(() => { __s = []; screen = 'repertoire'; render(); }); await d.click('#repReview'); await d.waitForTimeout(500); check('desktop: no slide', !(await d.evaluate(() => __s.length)), 0);
    check('no page error', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e.message.slice(0, 500)); } finally { await b.close(); server.kill(); }
  console.log(bad ? 'FAILED ' + bad : 'all passed'); process.exit(bad ? 1 : 0);
})();
