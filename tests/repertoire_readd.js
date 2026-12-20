// tests/repertoire_readd.js (node; needs playwright): a line from your games added, removed and added again (beta, phone,
// by taps, a stand-in Lichess study answering slowly): Scotch as White, a game with 3.Bb5 (Off your line), added into a
// new chapter (Ruy Lopez); Edit › Skip › Remove › Confirm; added again from Games while Lichess is still deleting the
// emptied chapter: shown in Repertoire, its chapter kept, made again on Lichess. And a move added whose chapter is gone
// (as such a re-add left it before: shown in the chapter of the move before it, a Scotch one): its chapter made
// again on load, the line back in it.
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8790'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
const cj = fs.readFileSync(path.join(__dirname, '../vendor/chess.js/chess.js'), 'utf8');
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 5'] })).newPage();
  p.on('pageerror', e => fail.push('page error: ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto('http://localhost:8790/beta/');
  await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  await p.evaluate(async () => {
    const fake = window.__fake = [{ id: 'c0xxxxxx', name: 'Scotch Game', o: 'white', body: '1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Nf6 5. Nxc6 *' }]; let n = 1; const id = () => ('c' + (n++)).padEnd(8, 'x'), body = t => t.replace(/^(\[[A-Za-z]+ "[^"]*"\]\s*\n)+/, '').trim();
    const exp = () => fake.map(ch => `[Event "R: ${ch.name}"]\n[ChapterName "${ch.name}"]\n[ChapterURL "https://lichess.org/study/abcdefgh/${ch.id}"]\n[Orientation "${ch.o}"]\n\n${ch.body}`).join('\n\n\n');
    const of = window.fetch.bind(window), wait = ms => window.__slow ? new Promise(r => setTimeout(r, ms)) : null; window.__del = 0;
    window.fetch = async (u, o) => { u = String(u); if (!/lichess\.org/.test(u)) return of(u, o); const q = o && typeof o.body === 'string' ? Object.fromEntries(new URLSearchParams(o.body)) : o && o.body instanceof URLSearchParams ? Object.fromEntries(o.body) : null;
      if (/\/api\/study\/abcdefgh\.pgn/.test(u)) { await wait(800); return { ok: true, status: 200, text: async () => exp() }; }
      if (/import-pgn/.test(u)) { await wait(800); fake.push({ id: id(), name: q.name, o: q.orientation, body: body(q.pgn) }); return { ok: true, status: 200, text: async () => '{}' }; }
      if (o && o.method === 'DELETE') { window.__del = 1; await wait(6000); const d = u.match(/abcdefgh\/(\w{8})$/), i = fake.findIndex(x => d && x.id === d[1]); if (i >= 0) fake.splice(i, 1); window.__del = 2; return { ok: i >= 0, status: i >= 0 ? 204 : 404, text: async () => '' }; }
      const m = u.match(/abcdefgh\/(\w{8})\/moves/); if (m) { await wait(800); const ch = fake.find(x => x.id === m[1]); if (!ch) return { ok: false, status: 404, text: async () => '' }; ch.body = body(q.pgn); return { ok: true, status: 200, text: async () => '{}' }; }
      return { ok: true, status: 200, text: async () => '{}' }; };
    lichessAuth = { username: 'me', token: 't', studyToken: 's' }; const st = repLoad(); st.study = 'abcdefgh'; st.studyAt = 0; st.chk = {}; st.skip = []; repSave(); await repSyncStudy(true);
    myGames.length = 0; ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O'].forEach((g, i) => myGames.push({ id: 'g' + i, me: 'w', sans: g.split(' '), evals: [] })); repGames = null; repPopMemo = null;
    screen = 'repertoire'; rep = { c: 'w', view: 'review' }; render(); repOffers();
  });
  await p.waitForFunction(() => !repChkLeft() && !repChkRun, null, { timeout: 300000 });
  const RUY = ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'];
  const shown = () => p.evaluate(RUY => ({ has: repHasLine('w', RUY), shown: repChunks('w').filter(c => c.sans.join(' ') === RUY.join(' ')).map(c => c.ch), lichess: window.__fake.map(f => f.name), ch: REPERTOIRE.w.ch.slice() }), RUY);
  const add = async () => { await p.evaluate(() => { rep = { c: 'w', view: 'review' }; render(); }); await p.tap('#repImport'); await p.tap('[data-src="games"]'); await p.waitForTimeout(300);
    const i = await p.evaluate(() => [...document.querySelectorAll('button.rep-gl')].findIndex(r => /3\. Bb5$/.test(r.querySelector('.rep-op-mv').textContent)));
    await p.locator('button.rep-gl').nth(i).tap(); await p.waitForTimeout(200); await p.tap('#repAddLine'); await p.waitForTimeout(400); };
  await add(); await p.waitForTimeout(3000);
  const a1 = await shown(); check('added from Games: in a new chapter (Ruy Lopez), on Lichess too', a1.has && a1.shown.length === 1 && /^Ruy Lopez/.test(a1.shown[0]) && a1.lichess.some(n => /^Ruy Lopez/.test(n)), a1);
  // removed (Edit › Skip › Remove › Confirm), Lichess slow: added again while it deletes the emptied chapter
  await p.evaluate(() => { window.__slow = true; rep = { c: 'w', view: 'review' }; render(); }); await p.waitForTimeout(300);
  const vi = await p.evaluate(() => [...document.querySelectorAll('#app .rep-view')].findIndex(e => /Bb5/.test(e.textContent)));
  await p.locator('#app .rep-view').nth(vi).tap(); await p.waitForTimeout(200); await p.tap('#repSeeEdit'); await p.waitForTimeout(200);
  await p.tap('#repSkipLine'); await p.waitForTimeout(150); await p.tap('#repRmLine'); await p.waitForTimeout(100); await p.tap('#repRmLine'); await p.waitForTimeout(300);
  await p.waitForFunction(() => window.__del === 1, null, { timeout: 30000 });
  await add();
  await p.waitForFunction(() => window.__del === 2, null, { timeout: 30000 }); await p.waitForTimeout(8000);
  const a2 = await shown(); check('added again while Lichess deleted its chapter: shown in Repertoire, its chapter kept, made again on Lichess', a2.has && a2.shown.length === 1 && /^Ruy Lopez/.test(a2.shown[0]) && a2.lichess.some(n => /^Ruy Lopez/.test(n)), a2);
  // a move added whose chapter is gone (as that re-add left it before): its chapter made again on load
  const h = await p.evaluate(RUY => { window.__slow = false; const st = repLoad(), a = st.add.find(x => x.c === 'w' && x.san === 'Bb5'); const nm = REPERTOIRE.w.ch[a.ch];
    REPERTOIRE.w.ch = REPERTOIRE.w.ch.filter(n => n !== nm); if (REPERTOIRE.w.n[a.k]) REPERTOIRE.w.n[a.k] = REPERTOIRE.w.n[a.k].filter(m => m[0] !== 'Bb5');   // (in what you added only, not yet in your study)
    st.newCh = st.newCh.filter(x => x.name !== nm); a.ch = 9; repSave(); repDataVer++; delete repIdx.w; delete repChunkIdx.w;
    const before = repChunks('w').filter(c => c.sans.join(' ') === RUY.join(' ')).map(c => c.ch); repNewChapters();
    return { before, after: repChunks('w').filter(c => c.sans.join(' ') === RUY.join(' ')).map(c => c.ch), ch: REPERTOIRE.w.ch[a.ch] }; }, RUY);
  check('a move whose chapter was gone (shown in a Scotch chapter): its chapter made again, the line back in it', !h.before.some(n => /Ruy/.test(n)) && h.after.length === 1 && /^Ruy Lopez/.test(h.after[0]), h);
  await b.close(); server.kill();
  if (fail.length) { console.log('\nFAILED:', fail.join('; ')); process.exit(1); }
  console.log('\nall passed');
})();
