// The shared links with a picture : the review's Share gives the server's link for the position of the day and for
// a position, in the page's language; its page shows that position's picture and goes on to the site; nothing is sent before Share is tapped; without the
// server, or when it's slow, the plain links. The live site, and once the beta.
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), PORT = 8986, API = 8987, LOCAL = 'http://localhost:' + API, cj = fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8'), OUT = process.env.SHOTS; let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ': ' + JSON.stringify(v))); };
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: R, stdio: 'ignore' }), { makeEnv, serve } = await import(R + '/worker/test/local.mjs');
  const env = makeEnv(); env.ALLOWED_ORIGINS = `http://localhost:${PORT}`; serve(env, API); await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), errs = [];
  let slow = 0; const open = async (at, api = true, o = devices['Pixel 5']) => { const p = await (await b.newContext(o)).newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.route('**/*', async r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue();
      if (/^https:..chess-trainer-api\.[^/]*workers\.dev/.test(u)) { if (!api) return r.abort(); if (slow && u.includes('/api/share')) await new Promise(k => setTimeout(k, slow)); const q = r.request(), x = await fetch(u.replace(/^https:..[^/]*/, LOCAL), { method: q.method(), headers: { ...q.headers(), host: '' }, body: q.postData() || undefined }); return r.fulfill({ status: x.status, headers: Object.fromEntries(x.headers), body: Buffer.from(await x.arrayBuffer()) }); }
      if (u.startsWith('https://chessstrategy.org/')) return r.fulfill({ path: R + new URL(u).pathname }).catch(() => r.abort()); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.addInitScript(() => { navigator.share = async d => { window.__share = d; }; });
    await p.goto(`http://localhost:${PORT}${at}`); await p.waitForFunction(() => typeof candEvals !== 'undefined' && candEvals && masterEvals && progressLoaded, null, { timeout: 30000 }); return p; };
  const review = async (p, a, daily) => { await p.evaluate(([a, daily]) => { if (daily) { const d = dayNo() + 1000; openDaily((d % 2 ? 'candidates' : 'final') === a ? d : d + 1); } else { screen = 'home'; dailyOpen = null; openActivity(a); } }, [a, daily]); await p.waitForTimeout(600);
    if (a === 'final') await p.waitForFunction(() => Array.isArray(finalMoves(pos())));
    await p.evaluate(a => { const q = pos(), s = st(a); if (a === 'candidates') s.picks = candEvals[q.key][3].split(',').slice(1, 4).map(x => x.split(':')[0]).map((u, i) => ({ id: 'c_' + u, san: sanForUci(q.fen, u), from: u.slice(0, 2), to: u.slice(2, 4), uci: u, slot: i })); else s.swapped = true;
      render(); const c = document.getElementById('check'); c.disabled = false; c.click(); }, a);
    await p.waitForFunction(a => a === 'final' ? st(a).revDone : st(a).countDone, a, { timeout: 30000 }); await p.waitForTimeout(500); };
  const share = async p => { await p.evaluate(() => { window.__share = null; }); await p.click('[data-share]'); await p.waitForFunction(() => window.__share, null, { timeout: 3000 }); return p.evaluate(() => ({ ...window.__share, fen: pos().fen, arrows: screen === 'final' ? finalMoves(pos()).map(m => m.from + m.to).join() : '', title: pos().title })); };
  try {
    for (const [a, daily] of [['candidates', true], ['final', true], ['candidates', false], ['final', false]]) {
      const n = a + (daily ? ', of the day' : ''), p = await open(a === 'final' && !daily ? '/beta/' : '/'); if (daily && a === 'final') await p.evaluate(() => { settings.lang = 'fr'; setLanguage(); });
      await review(p, a, daily); if (OUT) await p.screenshot({ path: `${OUT}/share_${a}_${daily ? 'day' : 'pos'}.png` }); check(n + ': nothing sent before Share', !env.DB.raw.prepare('SELECT COUNT(*) n FROM shares').get().n, 0); const s = await share(p), id = (s.url.match(/^https:\/\/go\.chessstrategy\.org\/(\w{7})$/) || [])[1]; check(n + ': the server\'s link', !!id, s.url); if (!id) continue;
      const pic = JSON.parse(env.DB.raw.prepare('SELECT pic FROM cards WHERE id = ?').get(id).pic), html = await (await fetch(`${LOCAL}/${id}`)).text(), img = await fetch(`${LOCAL}/${id}.png`);
      check(n + ': its picture shows that position', pic.k === (daily ? 'daily' : a) && s.fen.startsWith(pic.f) && pic.m.join() === s.arrows && pic.t === s.title && /\d{4}$/.test(pic.w) && pic.g === (daily && a === 'final' ? 'fr' : 'en'), [pic, s]);
      check(n + ': its page', html.includes('og:image" content="' + LOCAL + '/' + id + '.png"') && html.includes(daily ? 'chessstrategy.org/?daily"' : 'chessstrategy.org/?s=' + id) && (pic.g !== 'fr' || html.includes('Position du jour')), html);
      const buf = Buffer.from(await img.arrayBuffer()); check(n + ': the picture', img.status === 200 && buf.length > 20000, buf.length); if (OUT) fs.writeFileSync(`${OUT}/pic_${a}_${daily ? 'day' : 'pos'}.png`, buf);
      if (!daily) { const q = await open('/?s=' + id); await q.waitForFunction(() => replayMode, null, { timeout: 15000 }); const f = await q.evaluate(() => [screen, pos().fen]); check(n + ': the friend gets that position, on the live site', f[0] === a && f[1].startsWith(pic.f), f); await q.context().close(); }
      env.DB.raw.exec('DELETE FROM shares'); await p.context().close(); }
    const off = await open('/', false); await review(off, 'candidates', true); check('no server: the plain link', (await share(off)).url === `http://localhost:${PORT}/?daily`, 0);
    slow = 4000; const lag = await open('/'); await review(lag, 'candidates', true); await lag.click('[data-share]'); await lag.waitForFunction(() => window.__share, null, { timeout: 2500 }); check('a slow server: the plain link, within 2.5 s', (await lag.evaluate(() => window.__share.url)).endsWith('/?daily'), 0);
    check('no page error', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e); } finally { await b.close(); srv.kill(); }
  console.log(bad ? 'FAILED ' + bad : 'all passed'); process.exit(bad ? 1 : 0);
})();
