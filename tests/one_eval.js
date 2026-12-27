// One evaluation a position, the one that chose it, grades it. Master positions: from the shipped files; yours: from the game's
// analysis. No search, but for Candidate moves' picks outside the top 5: at best as good as its 3rd. The depth button says which.
// Move selection: Best and three other grades, two errors at most. The beta is the same.
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), PORT = 8967, cj = fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8'), OUT = process.env.SHOTS; let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ': ' + JSON.stringify(v))); };
(async () => {
  const s = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: R, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), errs = [];
  const open = async (at, lang) => { const p = await (await b.newContext({ ...devices['Pixel 5'], viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, locale: lang || 'en-US' })).newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.goto(`http://localhost:${PORT}${at}`); await p.waitForFunction(() => masterEvals && candEvals && Object.keys(masterEvals).length > 1000 && Object.keys(candEvals).length > 1000 && sfState === 'ready'); return p; };
  try {
    const p = await open('/');
    const all = await p.evaluate(() => { const o = { c: 0, f: 0, miss: [], cap: [], none: [], few: [], grades: [], search: 0 }; const real = poolEval; poolEval = (...a) => { o.search++; return null; };
      for (const x of POOLS.candidates) { const r = knownTop(x); o.c++;
        if (!r || !r.depth || r.lines.length !== 5) { o.miss.push(x.key); continue; }
        if (r.last !== winPercent(r.lines[2].cp, r.lines[2].mate)) o.cap.push(x.key); knownEval(x, r.lines.slice(2).map(l => ({ uci: l.uci })), r); }
      for (const x of POOLS.final) { o.f++; const mv = finalMoves(x), e = finalEval(x, mv); if (!e || !e.depth || e.lines.length !== mv.length || e.lines.some(l => l.mate == null && !Number.isFinite(l.cp))) o.none.push(x.key); else if (mv.length !== 4) o.few.push(x.key); else { const g = mv.map(m => moveOutcome(x.fen, m.uci, e).label), er = g.filter(y => ['Inaccuracy', 'Mistake', 'Blunder'].includes(y)).length; const v = mv.map(m => e.lines.find(l => l.uci === m.uci)).map(l => l.mate != null ? (l.mate > 0 ? 1e5 : -1e5) : l.cp).sort((a, b) => b - a); if (v.some((y, i) => i && v[i - 1] - y < 10) || new Set(g).size !== 4 || !g.includes('Best') || er > 2 || !mv.some(m => m.historical)) o.grades.push([x.key, g]); } }
      o.day = DAILY.final.length; o.dayC = DAILY.candidates.length; o.dayBad = ['final', 'candidates'].reduce((n, a) => n + DAILY[a].filter(d => { const q = POOLS[a].find(q => q.game === 'g' + d[0] && q.ply === d[1]); return !q || (a === 'final' ? masterEvals : candEvals)[q.key][3].split(':')[0] !== q.hist.uci; }).length, 0);
      poolEval = real; for (const k of ['miss', 'cap', 'none', 'few', 'grades']) o[k] = [o[k].length, o[k].slice(0, 2)]; return o; });
    check('master positions: graded from the files, no search; Move selection: Best and three other grades, two errors at most, 0.1 or more apart, the game move there', all.c > 1500 && all.f > 1000 && all.day > 700 && all.dayC > 806 && !all.dayBad && !all.search && !['miss', 'cap', 'none', 'few', 'grades'].some(k => all[k][0]), all);
    const play = async (pg, a) => { await pg.evaluate(a => openActivity(a), a); await pg.waitForTimeout(800);
      if (a === 'candidates') { const U = await pg.evaluate(() => knownTop(pos()).lines.map(l => l.uci)); for (const u of [U[0], U[2], U[4]]) { for (const q of [u.slice(0, 2), u.slice(2, 4)]) await pg.click(`#board .sq[data-sq="${q}"]`); await pg.waitForTimeout(150); if (await pg.$('.promo-piece')) await pg.click('.promo-piece'); } }
      await pg.waitForTimeout(2500); if (a === 'final') await pg.evaluate(() => { st('final').swapped = true; render(); }); await pg.click('#check'); await pg.waitForSelector('#depthBtn'); await pg.waitForTimeout(4500); await pg.click('#depthBtn'); await pg.waitForTimeout(300);
      const r = await pg.evaluate(a => ({ d: document.querySelector('#depthBtn').textContent, note: document.querySelector('.depth-note').textContent, want: a === 'candidates' ? candEvals[pos().key][5] : masterEvals[pos().key][5] }), a); if (OUT) await pg.screenshot({ path: `${OUT}/one_${a}_${pg.lang || 'en'}.png` }); return r; };
    for (const a of ['candidates', 'final']) { const r = await play(p, a); check(a + ': the button shows the stored depth, the note says so', r.d === String(r.want) && r.note.includes('analysis made in advance') && r.note.includes('depth ' + r.want), r); }
    const f = await open('/', 'fr-FR'); f.lang = 'fr'; const fr = await play(f, 'final'); check('in French', /Noté d'après une analyse faite à l'avance/.test(fr.note), fr);
    // your games
    const own = await p.evaluate(async () => { const san = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'.split(' '), g = { id: 'gt', white: 'A', black: 'B', me: 'w', sans: san, pass: { v: PASS_V, l: {}, pv: {} } }, c = new Chess(); for (let i = 0; i < 8; i++) c.move(san[i]);
      const T = 'd2d3:20,e1g1:18,b2b4:14,d1e2:12,d2d4:-40'; passStore(g, 8, { depth: 15, lines: T.split(',').map(x => ({ uci: x.split(':')[0], cp: +x.split(':')[1], mate: null })) }); myGames.push(g);
      const x = { key: 'own:gt:8', gameId: 'gt', ply: 8, fen: c.fen(), side: 'w', hist: { uci: 'd2d3' } }, ref = knownTop(x), far = ['b1a3', 'f3g5', 'h2h3'].map(uci => ({ uci })); let e;
      for (let i = 0; i < 200 && !(e = knownEval(x, far, ref)); i++) await new Promise(r => setTimeout(r, 100));
      const fm = finalEval(x, finalMoves(x)), html = depthBtnHtml(fm, x.fen), old = { ...fm, depth: null }, note = depthNoteHtml({ depthNote: true }, old, x.fen);
      return { d: ref.depth, k: ref.known, top: e.lines.slice(0, 3).map(l => l.uci + ':' + l.cp).join(), T: T.split(',').slice(0, 3).join(), n: e.lines.length, fd: fm.depth, fl: fm.lines.every(l => T.includes(l.uci + ':' + l.cp)), rule: [passFinalOk(passLines(g, 8), 'd2d3', null), passFinalOk(['a:50', 'b:40', 'c:10', 'd:-40', 'e:-200'].map(z => ({ uci: z[0], cp: +z.slice(2), mate: null })), 'e', null), passFinalOk(['a:50', 'b:-20', 'c:-70', 'd:-200', 'e:-400'].map(z => ({ uci: z[0], cp: +z.slice(2), mate: null })), 'a', null), passFinalOk(['a:50', 'b:50', 'c:-70', 'd:-200'].map(z => ({ uci: z[0], cp: +z.slice(2), mate: null })), 'a', null), passFinalOk(['a:50', 'b:40', 'c:-70', 'd:-200'].map(z => ({ uci: z[0], cp: +z.slice(2), mate: null })), 'a', null)].join(), tie: rankAccuracyPct(['b', 'a', 'c', 'd'], { a: 50, b: 50, c: -70, d: -200 }), btn: html, oldBtn: depthBtnHtml(old, x.fen), note }; });
    check('your games: graded by their analysis, a move outside its top 5 never above the 3rd', own.d === 15 && own.k === 'own' && own.top === own.T && own.n === 8 && own.fd === 15 && own.fl && own.rule === 'false,true,false,false,true' && own.tie === 100 && own.btn.includes('15') && own.oldBtn.includes('1 s') && own.note.includes("your game's analysis") && own.note.includes('1 s a position'), own);
    const cap = await p.evaluate(() => { const real = poolEval; poolEval = (f, u) => ({ lines: u.map(uci => ({ uci, cp: 90, mate: null })) });
      const L = [70, 60, 50, 10, 0].map((cp, i) => ({ uci: 'm' + i, cp, mate: null })), e = knownEval({ fen: '' }, [{ uci: 'mine' }], { lines: L, last: winPercent(50, null), depth: 17, known: 'master' }); poolEval = real; return e.lines.map(l => l.uci + ':' + l.cp).join(); });
    check('+0.7, +0.6, +0.5: a pick outside the top 5 found as good as the best is +0.5, just under the 3rd', cap === 'm0:70,m1:60,m2:50,mine:50,m3:10,m4:0', cap);
    const l = await open('/beta/'), lv = await l.evaluate(() => [POOLS.final.length, DAILY.final.length, DAILY.candidates.length]); check('the beta the same', lv.join() === [all.f, all.day, all.dayC].join(), lv);
    check('no page error', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e); } finally { await b.close(); s.kill(); }
  console.log(bad ? 'FAILED ' + bad : 'all passed'); process.exit(bad ? 1 : 0);
})();
