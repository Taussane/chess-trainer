// Candidate moves, always three moves to find: its pool, its hints, Check only at three, the review scored by the real
// engine, your games' positions by the same rule; the beta the same.
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), PORT = 8961, cj = fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8'), OUT = process.env.SHOTS; let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ': ' + JSON.stringify(v))); };
(async () => {
  const s = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: R, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), errs = [];
  const open = async (at, o) => { const p = await (await b.newContext(o)).newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.startsWith('https://chessstrategy.org/')) return r.fulfill({ path: R + new URL(u).pathname }).catch(() => r.abort()); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.goto(`http://localhost:${PORT}${at}`); await p.waitForTimeout(2500); return p; };
  const phone = { ...devices['Pixel 5'], viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 }, desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
  try {
    const p = await open('/', phone);
    const o = await p.evaluate(() => ({ n: POOLS.candidates.length, st: STARTERS.candidates.length, d: DAILY.candidates.every(e => !!masterPosAt('g' + e[0], e[1])), day: DAILY.candidates.length, ev: null }));
    check('the new pool, its easier ones, its positions of the day', o.n > 1500 && o.st > 500 && o.d && o.day > 500, o);
    if (OUT) await p.screenshot({ path: OUT + '/beta_home_phone.png' });
    await p.evaluate(() => { const c = document.querySelector('[data-go="candidates"]'); c.click(); }); await p.waitForTimeout(1200);
    const st = () => p.evaluate(() => ({ hint: document.getElementById('candHint').textContent, off: document.getElementById('check').disabled, left: document.getElementById('pickLeft').textContent }));
    const seen = [await st()]; if (OUT) await p.screenshot({ path: OUT + '/beta_find_phone.png' });
    const three = await p.evaluate(() => { const e = candEvals && candEvals[pos().key]; return e && e[3].split(',').slice(0, 5).map(x => x.split(':')[0]); });
    check('the position has its shipped top 5', !!three, three);
    let shot = 0;
    for (const u of [three[0], three[2], three[4]]) { for (const q of [u.slice(0, 2), u.slice(2, 4)]) await p.click(`#board .sq[data-sq="${q}"]`); await p.waitForTimeout(150); if (await p.$('.promo-piece')) await p.click('.promo-piece'); seen.push(await st()); if (OUT && !shot++) await p.screenshot({ path: OUT + '/beta_one_phone.png' }); }
    check('three moves asked for, Check only at the third', /^Find three good moves for (White|Black)\.$/.test(seen[0].hint) && seen[1].hint === seen[0].hint && seen[2].hint === seen[0].hint && seen.map(x => x.left).join() === '3 left,2 left,1 left,' && seen.map(x => x.off).join() === 'true,true,true,false', seen);
    if (OUT) await p.screenshot({ path: OUT + '/beta_picked_phone.png' });
    const t0 = Date.now(); await p.click('#check'); await p.waitForFunction(() => /^\d+%$/.test((document.getElementById('candAcc') || {}).textContent) && !document.querySelector('.actions-row.pending') && st('candidates').countDone, null, { timeout: 30000 });
    console.log('     (review ready after ' + (Date.now() - t0) + ' ms, moves all known)');
    const acc = await p.evaluate(() => parseInt(document.getElementById('candAcc').textContent)); check('best, a good one, the 5th: a score between', acc >= 40 && acc <= 100, acc);
    await p.waitForTimeout(700); if (OUT) await p.screenshot({ path: OUT + '/beta_review_phone.png' });
    // the top 3 of the review is the rule's, whatever moves are picked and however short the search (reported 23 Dec 2026:
    // Kasimdzhanov – Topalov, an Ok and an Inaccuracy in the top 3 on a phone)
    const tops = await p.evaluate(async () => { const out = []; const list = [POOLS.candidates.find(x => x.game === 'g1154' && x.ply === 51), ...POOLS.candidates.filter((x, i) => i % 300 === 7)].filter(Boolean);
      for (const q of list) { const ref = knownTop(q); if (!ref) { out.push('no ref'); continue; } const c = new Chess(q.fen), U = c.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')), far = U.filter(u => !ref.lines.some(l => l.uci === u)).slice(0, 3).map(uci => ({ uci }));
        let e; for (let i = 0; i < 600 && !(e = knownEval(q, far, ref)); i++) await new Promise(r => setTimeout(r, 100));
        out.push(e ? { top: e.lines.slice(0, 3).map(l => moveOutcome(q.fen, l.uci, e).label).join(), all: far.every(f => e.lines.some(l => l.uci === f.uci)), acc: pickAccuracyPct(ref.lines.slice(0, 3), e) } : 'no eval'); }
      return out; });
    check('the top 3 always Best or Good, moves outside the top 5 graded too', tops.length >= 6 && tops.every(t => /^Best,(Good|Best),(Good|Best)$/.test(t.top) && t.all && t.acc >= 90), tops);
    // the score: always out of three, the grades' limits
    const sc = await p.evaluate(() => { const L = (...c) => ({ lines: c.map((cp, i) => ({ uci: 'm' + i, cp, mate: null })) }), P = (...i) => i.map(x => ({ uci: 'm' + x })), ev = L(20, 15, 10, -5, -20, -200);
      return { all: pickAccuracyPct(P(0, 1, 2), ev), ok: pickAccuracyPct(P(0, 1, 4), ev), bad: pickAccuracyPct(P(0, 1, 5), ev), one: pickAccuracyPct(P(0, 1, 2), L(300, -300, -400, -500, -600)) }; });
    check('the top 3 is 100%, an Ok move earns a little, a bad one nothing; only one good move: still 100%', sc.all === 100 && sc.ok < 100 && sc.ok > sc.bad && sc.bad >= 60 && sc.bad <= 72 && sc.one === 100, sc);
    // your games: the same rule, from the kept top 5
    const own = async pg => pg.evaluate(() => { const san = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6 Nbd2 Re8 Nf1 Be6'.split(' '), g = { id: 'gt', white: 'A', black: 'B', me: 'w', year: '2026', speed: 'rapid', site: 'lichess', result: '*', sans: san, evals: san.map(() => ({ cp: 20 })), evalBy: 'lichess', status: 'evaluated', positions: [], pass: { v: PASS_V, l: {}, pv: {} } };
      const c = new Chess(), T = { 10: [20, 15, 10, -40, -60], 14: [20, 15, 14, 13, 12], 18: [20, -40, -50, -60, -70] };
      for (let k = 0; k <= san.length; k++) { const mv = c.moves({ verbose: true }), v = T[k] || [20, 19, 18, 17, 16]; g.pass.l[k] = mv.slice(0, 5).map((m, i) => m.from + m.to + ':' + v[i]).join(','); if (k < san.length) c.move(san[k]); }
      extractOwnPositions0(g); return g.positions.filter(x => x.acts.includes('candidates')).map(x => x.ply); });
    const o1 = await own(p); check('your games: 3 good of 5 kept, all 5 or only 1 left out', o1.join() === '10', o1);
    const q = await open('/beta/', phone), l = await q.evaluate(() => ({ n: POOLS.candidates.length, h: [0, 3].map(pickHint) })); check('the beta: the same exercise', l.n === o.n && /^Find three good moves for (White|Black)\.$/.test(l.h[0]) && /^Check when/.test(l.h[1]), l);
    // the beta's score, on every position: the two best and any other good one 100%; an Ok move never; a worse pick never scores more
    await q.waitForFunction(() => candEvals); const rule = await q.evaluate(() => { let n = 0; const bad = []; POOLS.candidates.forEach(x => { const ev = knownTop(x); if (!ev) return; n++; const L = ev.lines.map((l, i) => lineGrade(ev.lines[0], l, i === 0).label), P = (...i) => pickAccuracyPct(i.map(k => ev.lines[k]), ev);
      for (let k = 2; k < 5; k++) if (/^(Best|Good)$/.test(L[k]) && P(0, 1, k) !== 100) bad.push([x.key, k, L.join(), P(0, 1, k)]);
      for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) for (let k = j + 1; k < 4; k++) if (P(i, j, k + 1) > P(i, j, k)) bad.push([x.key, i, j, k]); }); return { n, bad: bad.length, ex: bad.slice(0, 3) }; });
    check('the beta: the two best and any other good move make 100%', rule.n > 1500 && !rule.bad, rule);
    if (OUT) { const d = await open('/', desk); await d.screenshot({ path: OUT + '/beta_home_desktop.png' }); await d.evaluate(() => document.querySelector('[data-go="candidates"]').click()); await d.waitForTimeout(1200); await d.screenshot({ path: OUT + '/beta_find_desktop.png' }); await p.evaluate(() => {}); }
    check('no page error', !errs.length, errs.slice(0, 3));
  } catch (e) { bad++; console.log('FAIL', e); } finally { await b.close(); s.kill(); }
  console.log(bad ? 'FAILED ' + bad : 'all passed'); process.exit(bad ? 1 : 0);
})();
