// tests/play_app.js (node; needs playwright): inside the Google Play app (?app=android, or Chrome's android-app referrer)
// nothing leads to a donation, on phone, sideways and desktop, also after a login's round trip; the website keeps it.
const { chromium } = require('playwright');
const path = require('path'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8937'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
const U = 'http://localhost:8937/';
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const open = async (vp, url, referer) => {
    const c = await b.newContext({ viewport: vp }), p = await c.newPage();
    await p.route('**/*', r => r.request().url().startsWith('http://localhost') ? r.continue() : r.abort());
    if (referer) await p.addInitScript(r => Object.defineProperty(document, 'referrer', { get: () => r }), referer);
    await ready(p, url); return p;
  };
  const ready = async (p, url) => { await p.goto(url); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 }); await p.waitForTimeout(1200); };
  const see = p => p.evaluate(() => { const v = s => [...document.querySelectorAll(s)].filter(x => x.getClientRects().length); const f = v('.feedback-badge')[0];
    return { give: v('.donate-badge, .kofi-btn').length, feedback: f ? Math.round(f.getBoundingClientRect().right) : null }; });
  for (const [name, vp] of [['phone', { width: 412, height: 915 }], ['sideways', { width: 873, height: 380 }], ['desktop', { width: 1440, height: 900 }]]) {
    const w = await open(vp, U), a = await open(vp, U + '?app=android'), web = await see(w), app = await see(a);
    check(name + ': the website shows Support me', web.give > 0, web);
    check(name + ': the app does not', app.give === 0, app);
    if (name !== 'desktop') check(name + ': Feedback stays in place', Math.abs(web.feedback - app.feedback) <= 1, [web.feedback, app.feedback]);
    const pull = p => p.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY);
    check(name + ': dragging down reloads the website only', await pull(w) === 'auto' && await pull(a) === 'contain', [await pull(w), await pull(a)]);
    if (name === 'desktop') { const t = await w.evaluate(() => document.querySelector('[data-side=account] .side-name').textContent); check('the menu says Log in when signed out', t === 'Log in', t); }
    if (name === 'phone') {
      await a.goto('about:blank'); await ready(a, U);   // (a login leaves and comes back without ?app)
      check('still the app after leaving and coming back', (await see(a)).give === 0, await see(a));
      check('the Support page leads home', await a.evaluate(() => { screen = 'support'; supportRebuild = true; render(); return screen === 'home' && !document.querySelector('.kofi-btn'); }), true);
    }
    await w.context().close(); await a.context().close();
  }
  for (const width of [360, 412]) {   // (fitHomeMore: the home's two buttons within the cards' width, in every language)
    const p = await open({ width, height: 915 }, U), over = [];
    for (const l of ['en', 'fr', 'de', 'es', 'it']) { await p.evaluate(l => { settings.lang = l; setLanguage(); render(); }, l); await p.waitForTimeout(300);
      if (await p.evaluate(() => { const m = document.querySelector('.pv-more'); return m.lastElementChild.getBoundingClientRect().right > m.getBoundingClientRect().right + 1; })) over.push(l); }
    check(width + ' px: Opening trainer and Strategy explorer fit the row', !over.length, over);
  }
  const link = await open({ width: 412, height: 915 }, U + '?daily', 'android-app://org.chessstrategy.app/');
  check('a link opened by the app counts as the app', await link.evaluate(() => IN_PLAY), true);
  const other = await open({ width: 412, height: 915 }, U, 'android-app://com.google.android.gm/');
  check('a link opened from another app does not', await other.evaluate(() => !IN_PLAY), true);
  await b.close(); server.kill();
  console.log(fail.length ? 'FAILED: ' + fail.join('; ') : 'ok'); process.exit(fail.length ? 1 : 0);
})();
