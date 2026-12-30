// tests/beta_home.js (node; needs playwright): the beta's simpler app around the Position of the day.
// - No first visit: the beta opens on its home (the live site still jumps into Move selection: tests/first_visit.js).
// - Your games: Candidate moves and Move selection only where you were to move; one already played keeps its exercise.
// - The profile: the last 7 positions of the day (exercise, score or ·), the two exercises only, no Rush.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const PORT = 8772, ROOT = path.join(__dirname, '..');
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8');
const fail = [], check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ' — got ' + JSON.stringify(got))); if (!ok) fail.push(name); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 412, height: 915 } }), p = await ctx.newPage();
  p.on('pageerror', e => fail.push('page error ' + e.message));
  await p.addInitScript(() => { try { localStorage.setItem('cst.testFirstVisit', '1'); } catch (e) {} });   // (as a first visit would)
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto(`http://localhost:${PORT}/beta/`);
  await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  await p.waitForTimeout(2500);
  check('a first visit stays on the beta home', await p.evaluate(() => screen === 'home' && !firstVisit), await p.evaluate(() => [screen, firstVisit]));
  // your side only (you were Black): the opponent's positions lose Candidate moves and Move selection, unless played
  const own = await p.evaluate(() => {
    const g = { me: 'b', positions: [
      { key: 'own:t:11', side: 'w', extra: true, acts: ['final'] },
      { key: 'own:t:13', side: 'w', extra: true, acts: ['imbalances', 'candidates'] },
      { key: 'own:t:14', side: 'b', extra: true, acts: ['candidates', 'final'] },
      { key: 'own:t:16', side: 'b', mistake: true, acts: ['candidates'] },
      { key: 'own:t:21', side: 'w', extra: true, acts: ['final', 'candidates'] } ] };
    return ownPositionsOf(g, new Set(['final|own:t:21'])).map(x => x.key + ' ' + x.acts.join(','));
  });
  check('your games: your side only, played ones kept', JSON.stringify(own) === JSON.stringify(['own:t:13 imbalances', 'own:t:14 candidates,final', 'own:t:16 candidates', 'own:t:21 final']), own);
  // the top row with a long name: the logo smaller, then the name, "…" only after that; the cards never move
  const top = await p.evaluate(() => ['Taussane', 'GrandmasterWannabe99', 'a.very.long.google.address.name'].map(t => { const n = document.querySelector('.home-top .acct-name'), h = document.querySelector('.home-top h1'); n.textContent = t; fitHomeTop();
    const r = document.createRange(); r.selectNodeContents(n); return { logo: parseFloat(getComputedStyle(h).fontSize), cut: r.getBoundingClientRect().width > n.getBoundingClientRect().width + .1, y: document.querySelector('.pv-cards').getBoundingClientRect().top, over: document.documentElement.scrollWidth > innerWidth }; }));
  check('a long name: 20 letters whole at 412 px, the cards in place', !top[0].cut && !top[1].cut && top[2].cut && top[1].logo < top[0].logo && top[1].logo >= 23 && top.every(x => x.y === top[0].y && !x.over), top);
  const dl = await p.evaluate(() => { const t = dailyToday(); lineCache = {}; const v = candidatesFor(t.a, 'masters'); return { core: v.core.some(x => x.key === t.p.key), replay: v.replay.some(x => x.key === t.p.key), n: v.core.length }; });
  check("today's position of the day is not a regular exercise", !dl.core && !dl.replay && dl.n > 100, dl);
  // the profile
  const pf = await p.evaluate(() => { const t = dailyToday(); results.push({ a: t.a, key: t.p.key, acc: 63, ts: Date.now(), src: 'masters' }); sideGo('account');
    const rows = [...document.querySelectorAll('.pd-table tr')].map(r => [...r.children].map(c => c.textContent.trim()).join(' '));
    return { rows, tabs: [...document.querySelectorAll('.seg-btn[data-tab]')].map(x => x.dataset.tab), heads: [...document.querySelectorAll('h2.pf-h')].map(h => h.textContent) }; });
  check('profile: 7 positions of the day, today scored', pf.rows.length === 7 && /^Today .* 63%$/.test(pf.rows[0]) && pf.rows.slice(1).every(r => / ·$/.test(r)), pf.rows);
  check('profile: the two exercises only', JSON.stringify(pf.tabs) === '["candidates","final"]', pf.tabs);
  check('profile: no routine, no Rush', !pf.heads.some(h => /routine|Rush/i.test(h)) && pf.heads.includes('Position of the day'), pf.heads);
  const cl = await p.evaluate(() => { const shown = !!document.getElementById('pfClassic'); setClassicHome(true); screen = 'home'; render(); const old = !!document.getElementById('rushToggle') && !document.querySelector('[data-daily]');
    setClassicHome(false); render(); return { shown, old, back: !!document.querySelector('[data-daily]') }; });
  check('Profile › Beta: the owner\'s only; the classic home and back', !cl.shown && cl.old && cl.back, cl);
  await b.close(); server.kill();
  if (fail.length) { console.log('\n' + fail.map(f => 'FAIL ' + f).join('\n')); process.exit(1); }
  console.log('\nok');
})();
