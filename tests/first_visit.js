// tests/first_visit.js (node; needs playwright): a first visit (nothing played, not logged in, no link) opens on the
// home screen, the Position of the day first (no more jump into Move selection); its card opens today's position; a
// search engine's crawler keeps the home screen too.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8901'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
const cj = fs.readFileSync(path.join(__dirname, '../vendor/chess.js/chess.js'), 'utf8');
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.addInitScript(() => { try { localStorage.setItem('cst.testFirstVisit', '1'); } catch (e) {} });
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto('http://localhost:8901/');
  await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 }); await p.waitForTimeout(2500);
  const home = await p.evaluate(() => ({ screen, first: firstVisit, cards: [...document.querySelectorAll('.card[data-daily], .card[data-go]')].map(c => c.hasAttribute('data-daily') ? 'daily' : c.dataset.go) }));
  check('a first visit stays on the home screen', home.screen === 'home' && !home.first, home);
  check('the home: Position of the day, Candidate moves, Move selection', JSON.stringify(home.cards) === '["daily","candidates","final"]', home.cards);
  await p.click('.card[data-daily]'); await p.waitForTimeout(1500);
  const d = await p.evaluate(() => ({ screen, daily: !!dailyNow(), title: document.querySelector('.title-row h1').textContent }));
  check("its card opens today's position", d.daily && /^Position of the day/.test(d.title), d);
  const bot = await b.newPage({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' });
  await bot.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await bot.goto('http://localhost:8901/'); await bot.waitForTimeout(5000);
  check('Googlebot keeps the home screen', await bot.evaluate(() => screen === 'home' && !firstVisit), await bot.evaluate(() => [screen, firstVisit]));
  await b.close(); server.kill();
  console.log(fail.length ? 'FAILED: ' + fail.join('; ') : 'ok'); process.exit(fail.length ? 1 : 0);
})();
