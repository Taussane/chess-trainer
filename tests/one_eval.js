// The beta: one evaluation a position, the one that chose it (ONE_EVAL). Master positions: every legal move of Candidate moves
// and Move selection's four moves graded from the shipped files, no search, on any device; yours: from the game's analysis, only
// moves outside its top 5 searched, never above its 3rd. The depth button says which. The live site as before.
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), PORT = 8967, cj = fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8'), OUT = process.env.SHOTS; let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ': ' + JSON.stringify(v))); };
(async () => {
  const s = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: R, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), errs = [];
  const open = async (at, lang) => { const p = await (await b.newContext({ ...devices['Pixel 5'], viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, locale: lang || 'en-US' })).newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.goto(`http://localhost:${PORT}${at}`); await p.waitForFunction(() => masterEvals && candEvals && Object.keys(masterEvals).length > 1000 && Object.keys(candEvals).length > 1000 && sfState === 'ready'); return p; };
  try {
    const p = await open('/beta/');
    const all = await p.evaluate(() => { const o = { c: 0, f: 0, miss: [], above: [], none: [], few: [], search: 0 }; const real = poolEval; poolEval = (...a) => { o.search++; return null; };
      for (const x of POOLS.candidates) { const r = knownTop(x), U = new Chess(x.fen).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')); o.c++;
        if (!r || !r.depth || !U.every(u => r.lines.some(l => l.uci === u))) { o.miss.push(x.key); continue; }
        const t5 = candEvals[x.key][3].split(',').map(y => y.split(':')[0]); if (r.lines.slice(0, 3).some(l => !t5.includes(l.uci))) o.above.push(x.key); knownEval(x, U.slice(0, 3).map(uci => ({ uci })), r); }
      for (const x of POOLS.final) { o.f++; const mv = finalMoves(x), e = finalEval(x, mv); if (!e || !e.depth || e.lines.length !== mv.length) o.none.push(x.key); else if (mv.length !== 4) o.few.push(x.key); }
      poolEval = real; for (const k of ['miss', 'above', 'none', 'few']) o[k] = [o[k].length, o[k].slice(0, 2)]; return o; });
    check('master positions: every move graded from the files, none above the 3rd, no search', all.c > 1500 && all.f > 3000 && !all.search && !['miss', 'above', 'none', 'few'].some(k => all[k][0]), all);
    const play = async (pg, a) => { await pg.evaluate(a => openActivity(a), a); await pg.waitForTimeout(800);
      if (a === 'candidates') { const U = await pg.evaluate(() => knownTop(pos()).lines.map(l => l.uci)); for (const u of [U[0], U[2], U[8] || U[4]]) { for (const q of [u.slice(0, 2), u.slice(2, 4)]) await pg.click(`#board .sq[data-sq="${q}"]`); await pg.waitForTimeout(150); if (await pg.$('.promo-piece')) await pg.click('.promo-piece'); } }
      await pg.waitForTimeout(2500); if (a === 'final') await pg.evaluate(() => { st('final').swapped = true; render(); }); await pg.click('#check'); await pg.waitForSelector('#depthBtn'); await pg.waitForTimeout(4500); await pg.click('#depthBtn'); await pg.waitForTimeout(300);
      const r = await pg.evaluate(a => ({ d: document.querySelector('#depthBtn').textContent, note: document.querySelector('.depth-note').textContent, want: a === 'candidates' ? candEvals[pos().key][5] : masterEvals[pos().key][5] }), a); if (OUT) await pg.screenshot({ path: `${OUT}/one_${a}_${pg.lang || 'en'}.png` }); return r; };
    for (const a of ['candidates', 'final']) { const r = await play(p, a); check(a + ': the button shows the stored depth, the note says so', r.d === String(r.want) && r.note.includes('analysis made in advance') && r.note.includes('depth ' + r.want), r); }
    const f = await open('/beta/', 'fr-FR'); f.lang = 'fr'; const fr = await play(f, 'final'); check('in French', /Noté d'après une analyse faite à l'avance/.test(fr.note), fr);
    // your games
    const own = await p.evaluate(async () => { const san = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'.split(' '), g = { id: 'gt', white: 'A', black: 'B', me: 'w', sans: san, pass: { v: PASS_V, l: {}, pv: {} } }, c = new Chess(); for (let i = 0; i < 8; i++) c.move(san[i]);
      const T = 'd2d3:20,e1g1:18,b2b4:14,d1e2:12,d2d4:-40'; passStore(g, 8, { depth: 15, lines: T.split(',').map(x => ({ uci: x.split(':')[0], cp: +x.split(':')[1], mate: null })) }); myGames.push(g);
      const x = { key: 'own:gt:8', gameId: 'gt', ply: 8, fen: c.fen(), side: 'w', hist: { uci: 'd2d3' } }, ref = knownTop(x), far = ['b1a3', 'f3g5', 'h2h3'].map(uci => ({ uci })); let e;
      for (let i = 0; i < 200 && !(e = knownEval(x, far, ref)); i++) await new Promise(r => setTimeout(r, 100));
      const fm = finalEval(x, finalMoves(x)), html = depthBtnHtml(fm, x.fen), old = { ...fm, depth: null }, note = depthNoteHtml({ depthNote: true }, old, x.fen);
      return { d: ref.depth, k: ref.known, top: e.lines.slice(0, 3).map(l => l.uci + ':' + l.cp).join(), T: T.split(',').slice(0, 3).join(), n: e.lines.length, fd: fm.depth, fl: fm.lines.every(l => T.includes(l.uci + ':' + l.cp)), btn: html, oldBtn: depthBtnHtml(old, x.fen), note }; });
    check('your games: graded by their analysis, a move outside its top 5 never above the 3rd', own.d === 15 && own.k === 'own' && own.top === own.T && own.n === 8 && own.fd === 15 && own.fl && own.btn.includes('15') && own.oldBtn.includes('1 s') && own.note.includes("your game's analysis") && own.note.includes('1 s a position'), own);
    const l = await open('/'), lv = await l.evaluate(() => ({ rest: Object.values(candEvals).some(m => m[6]), d: Object.values(masterEvals).some(m => m[5]), one: ONE_EVAL, f: (x => finalEval(x, finalMoves(x)))(POOLS.final[5]) })); check('the live site as before', !lv.rest && !lv.d && !lv.one && lv.f === null, lv);
    check('no page error', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e); } finally { await b.close(); s.kill(); }
  console.log(bad ? 'FAILED ' + bad : 'all passed'); process.exit(bad ? 1 : 0);
})();
