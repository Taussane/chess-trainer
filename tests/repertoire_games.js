// tests/repertoire_games.js (node; needs playwright): Import › Games (beta, phone, by taps): your games' proposals as a
// repertoire of their own, by colour, opening card and variation, games counted there, one badge per line:
//  - Off your line: a move of yours leaving your repertoire (2.Bc4, 2 games); your very first move too (1.d4);
//  - Weak answer: a reply met and answered Inaccuracy or worse (1…g5 2.Ke2);
//  - Worth preparing: the engine's best or most played reply, met and answered well (1…c5), never answered (3…Nf6) or not met (2…Nf6);
//  - not proposed: met and answered well, neither best nor most played (1…e6); your study's moves to avoid (2…f6);
//  - each opening's lines as a tree, as Repertoire's (shared moves once);
//  - no list of the openings you play; a line's screen titled as its badge, its flip button (no explorer button: the line for your other side), Skip and Unskip, back to the list;
//  - the checking: its count on the Games tab follows it (gone when done, nothing else redrawing); stopped with positions
//    left (the engine held up), it starts again by itself; a check goes first while this tab is shown, and gives way at once to any other search elsewhere.
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8787'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
const cj = fs.readFileSync(path.join(__dirname, '../vendor/chess.js/chess.js'), 'utf8');
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
const setup = () => {
  const pk = f => f.split(' ').slice(0, 4).join(' '), at = sans => { const g = new Chess(); sans.forEach(m => g.move(m)); return g.fen(); };
  const A = at(['e4']), B = at(['e4', 'e5', 'Nf3']), C = at(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']);
  const K = f => repKey(f), m = (san, flag) => [san, flag, -1, 0];
  repLoad();
  REPERTOIRE.w = { n: { [K(at([]))]: [m('e4', 1)], [K(A)]: [m('e5', 0)], [K(at(['e4', 'e5']))]: [m('Nf3', 1)], [K(B)]: [m('Nc6', 0), m('f6', 2)], [K(at(['e4', 'e5', 'Nf3', 'Nc6']))]: [m('Bb5', 1)], [K(C)]: [m('a6', 0)], [K(at(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6']))]: [m('Ba4', 1)] }, ch: ['Ruy Lopez'], c: [], mk: {}, study: 'Mine' };
  REPERTOIRE.b = { n: {}, c: [], ch: [], mk: {} }; repDataVer++; for (const c of ['w', 'b']) { delete repIdx[c]; delete repChunkIdx[c]; }
  lichessAuth = { username: 'me', token: 't' };
  myGames.length = 0; const G = (id, s) => ({ id, me: 'w', sans: s.split(' '), evals: [] });
  myGames.push(G('1', 'e4 e6 d4 d5'), G('2', 'e4 g5 Ke2 d5'), G('3', 'e4 c5 Nf3 d6'), G('4', 'e4 e5 Nf3 Nc6 Bb5 Nf6'), G('5', 'e4 e5 Bc4 Nf6'), G('6', 'e4 e5 Bc4 Bc5'), G('7', 'd4 d5 c4 e6'), G('8', 'e4 e5 Nf3 Nc6 Bb5 a6 Bc4 Nf6'), G('9', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6'));
  repGames = null; repPopMemo = null;
  const pop = (f, pct) => popCache.set(pk(f), { t: Date.now(), total: 1000, pct, top: Object.keys(pct).sort((a, b) => pct[b] - pct[a]) });
  pop(A, { c5: 30, e5: 28, e6: 12, g5: 0.5 }); pop(B, { Nc6: 60, Nf6: 20, d6: 12, f6: 1 }); pop(C, { a6: 50, Nf6: 30 }); popSave();
  const st = repLoad(); st.engV = 2; st.eng = { ['w|' + K(A)]: [['c5', 'Best']], ['w|' + K(B)]: [['Nf6', 'Best']], ['w|' + K(C)]: [['Nf6', 'Best']] }; st.chk = {}; st.skip = [];
  st.vg = st.vg || {}; st.vg['w|' + K(B) + '|f6'] = { label: 'Mistake', info: { cp: -150 }, v: REP_VG_V }; repSave();
  screen = 'repertoire'; rep = { c: 'w', view: 'review' }; render();
};
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['Pixel 5'] }), p = await ctx.newPage();
  p.on('pageerror', e => fail.push('page error: ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto('http://localhost:8787/beta/');
  await p.waitForFunction(() => typeof repPopGaps === 'function' && typeof repGamesInImport !== 'undefined', null, { timeout: 60000 });
  await p.evaluate(setup);
  await p.evaluate(() => repOffers());
  await p.waitForFunction(() => !repChkLeft() && !repChkRun, null, { timeout: 300000 });
  await p.evaluate(() => { rep = { c: 'w', view: 'review' }; render(); });
  await p.tap('#repImport'); await p.tap('[data-src="games"]'); await p.waitForTimeout(300);
  const v = await p.evaluate(() => {
    const R = document.querySelector('.rep-import'), cards = [...R.querySelectorAll('.card.rep-op')];
    return { h2: [...R.querySelectorAll('h2.rep-hc')].map(e => e.textContent),
      cards: cards.map(c => ({ h: c.querySelector('h3').textContent, chs: [...c.querySelectorAll('h4.rep-hch')].map(e => e.textContent),
        pre: [...c.querySelectorAll('.rep-gl-pre')].map(r => r.textContent + ' | ' + r.parentNode.style.getPropertyValue('--d')),
        rows: [...c.querySelectorAll('button.rep-gl')].map(r => r.querySelector('.rep-op-mv').textContent + ' | ' + r.querySelector('.rep-cause').textContent + ' | ' + r.querySelectorAll('.rep-badge').length + ' | ' + r.parentNode.style.getPropertyValue('--d')) })),
      text: R.innerText };
  });
  const rows = v.cards.flatMap(c => c.rows), has = (mv, badge, d = 0) => rows.some(r => r === mv + ' | ' + badge + ' | 1 | ' + d);
  check('As White, opening cards', v.h2.join() === 'White' && v.cards.length >= 3, v);
  check('Off your line: 2.Bc4, under its opening with its 2 games; your first move 1.d4 too', has('1. e4 e5 2. Bc4', 'Off your line') && v.cards.some(c => /· 2 games$/.test(c.h) && c.rows.some(r => r.startsWith('1. e4 e5 2. Bc4 |'))) && has('1. d4', 'Off your line'), v.cards);
  check('Weak answer: 1…g5 answered badly', has('1. e4 g5', 'Weak answer'), rows);
  check('Worth preparing: 1…c5 met and answered well (best and most played), 3…Nf6 never answered, 2…Nf6 not met', has('1. e4 c5', 'Worth preparing') && has('3… Nf6', 'Worth preparing', 1) && has('1. e4 e5 2. Nf3 Nf6', 'Worth preparing'), rows);
  check('not proposed: 1…e6 answered well; your study\'s 2…f6; nothing else', !rows.some(r => /^1\. e4 e6 \||^1\. e4 e5 2\. Nf3 f6 \|/.test(r)) && rows.length === 8, rows);
  const ruy = v.cards.find(c => /^Ruy Lopez/.test(c.h)) || {};
  check('a tree per opening, as Repertoire: the shared moves once, each line from where it leaves them',
    (ruy.pre || []).join() === '1. e4 e5 2. Nf3 Nc6 3. Bb5 | 0,3… a6 | 1' && has('3… Nf6', 'Worth preparing', 1) && has('4. Bc4', 'Off your line', 2) && has('4. Bxc6', 'Off your line', 2) && !(ruy.chs || []).length && ruy.h === 'Ruy Lopez · 3 games', ruy);
  check('no games count on lines; no "not in your repertoire", no openings list', !rows.some(r => /game/.test(r)) && !/not in your repertoire|Openings you play|To examine/i.test(v.text), v.text);
  // a line's screen: titled as its badge; back to the list
  const t = [];
  for (const [mv, badge] of [['1. e4 e5 2. Bc4', 'Off your line'], ['1. e4 g5', 'Weak answer'], ['1. e4 c5', 'Worth preparing']]) {
    const i = await p.evaluate(mv => [...document.querySelectorAll('button.rep-gl')].findIndex(r => r.querySelector('.rep-op-mv').textContent === mv), mv);
    await p.locator('button.rep-gl').nth(i).tap(); await p.waitForTimeout(200);
    const h = await p.evaluate(() => document.querySelector('.title-row h1').textContent);
    const f0 = await p.evaluate(() => ({ flip: !!document.getElementById('repEdFlip'), xp: !!document.getElementById('repLineXp'), b: boardFlipped() }));
    if (f0.flip) await p.tap('#repEdFlip'); await p.waitForTimeout(150);
    const f1 = await p.evaluate(() => boardFlipped()), nl = await p.evaluate(() => [document.querySelector('.title-row h1').textContent, document.querySelector('.pos-title').innerText.split('\n')[1] || '', rep.lv.op && rep.lv.op.c]);
    if (f0.flip) await p.tap('#repLineFlip'); await p.waitForTimeout(150);
    const h2 = await p.evaluate(() => document.querySelector('.title-row h1').textContent);
    await p.tap('#repLineBack'); await p.waitForTimeout(200);
    t.push({ mv, badge, h, nl, h2, flip: f0.flip && !f0.xp && f1 !== f0.b && nl[0] === 'New line' && /^Into /.test(nl[1]) && nl[2] === 'b' && h2 === badge, back: await p.evaluate(() => rep.view === 'import' && !!document.querySelector('.rep-gl')) });
  }
  check('each line\'s screen titled as its badge, back to the list', t.every(x => x.h === x.badge && x.back), t);
  check('a line\'s screen: the flip button in place of the explorer\'s: a new line for your other side, its destination there; flipped again, back', t.every(x => x.flip), t);
  // Skip from a line's screen (opened from the list): Unskip there, the line under Skipped, back on Unskip
  { const i = await p.evaluate(() => [...document.querySelectorAll('button.rep-gl')].findIndex(r => r.querySelector('.rep-op-mv').textContent === '1. e4 g5'));
    await p.locator('button.rep-gl').nth(i).tap(); await p.waitForTimeout(200);
    const had = await p.evaluate(() => !!document.getElementById('repSkipLine'));
    if (had) await p.tap('#repSkipLine'); await p.waitForTimeout(150);
    const lab = await p.evaluate(() => (document.getElementById('repSkipLine') || {}).textContent || '');
    await p.tap('#repLineBack'); await p.waitForTimeout(200);
    const after = await p.evaluate(() => ({ fold: (document.querySelector('[data-fold="w"]') || {}).textContent || '', listed: [...document.querySelectorAll('button.rep-gl .rep-op-mv')].some(e => e.textContent === '1. e4 g5') }));
    check('Skip on a line from your games: Unskip then, the line under Skipped', had && lab === 'Unskip' && after.fold === 'Skipped1' && !after.listed, { had, lab, after });
    await p.tap('[data-fold="w"]'); await p.waitForTimeout(150);
    const j = await p.evaluate(() => [...document.querySelectorAll('button.rep-gl')].findIndex(r => r.querySelector('.rep-op-mv').textContent === '1. e4 g5'));
    await p.locator('button.rep-gl').nth(j).tap(); await p.waitForTimeout(200);
    const un = await p.evaluate(() => (document.getElementById('repSkipLine') || {}).textContent || '');
    if (un) await p.tap('#repSkipLine'); await p.tap('#repLineBack'); await p.waitForTimeout(200);
    const back = await p.evaluate(() => ({ fold: !!document.querySelector('[data-fold="w"]'), n: [...document.querySelectorAll('button.rep-gl .rep-op-mv')].filter(e => e.textContent === '1. e4 g5').length }));
    check('a skipped line: Unskip, back in the list', un === 'Unskip' && !back.fold && back.n === 1, { un, back }); }
  // flipped and added: in your Black repertoire, back to the list
  { const i = await p.evaluate(() => [...document.querySelectorAll('button.rep-gl')].findIndex(r => r.querySelector('.rep-op-mv').textContent === '1. e4 c5'));
    await p.locator('button.rep-gl').nth(i).tap(); await p.waitForTimeout(200); await p.tap('#repEdFlip'); await p.waitForTimeout(150);
    await p.tap('#repAddLine'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => ({ b: repHasLine('b', ['e4', 'c5']), w: repHasLine('w', ['e4', 'c5']), view: rep.view, modal: !!document.getElementById('raModal') }));
    check('flipped, Add: the line in your Black repertoire (not White\'s), back to the list', r.b && !r.w && r.view === 'import' && !r.modal, r); }
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/rep-games.png', fullPage: true });
  // the count follows the checks, on the Games tab, nothing else redrawing it
  await p.evaluate(() => { const st = repLoad(); st.chk = {}; repSave(); repPopMemo = null; render(); });
  await p.waitForFunction(() => !repChkLeft(), null, { timeout: 300000 }); await p.waitForTimeout(800);
  const note = await p.evaluate(() => (document.querySelector('.rep-checking') || {}).textContent || '');
  check('the checking count follows the checks: gone once done', note === '', note);
  // stopped with positions left (the engine's search held up): started again by itself
  const stalled = await p.evaluate(() => { const real = repEval; let held = 0;
    window.repEval = (fen, o) => { if (o.bg && o.multipv === 1 && !o.searchmoves && !held++) return new Promise(() => {}); return real(fen, o); };
    const st = repLoad(); const k = Object.keys(st.eng)[0]; delete st.eng[k]; repSave(); repPopMemo = null; render(); return { k, left: repChkLeft() }; });
  await p.waitForFunction(() => !repChkLeft(), null, { timeout: 90000 }).catch(() => {});
  const again = await p.evaluate(k => ({ left: repChkLeft(), eng: !!repLoad().eng[k], note: (document.querySelector('.rep-checking') || {}).textContent || '' }), stalled.k);
  check('a check held up past its wait: started again by itself, the count gone', stalled.left === 1 && again.left === 0 && again.eng && again.note === '', { stalled, again });
  // on this tab a check goes first (what you wait for here); anywhere else it gives way to any other search
  const giveWay = view => p.evaluate(async view => { rep.view = view; render(); await new Promise(r => { const t = () => sfState === 'ready' ? r() : setTimeout(t, 200); t(); });
    const f1 = new Chess().fen(), g = new Chess(); g.move('e4'); const f2 = g.fen();
    let bgDone = null; const bg = repEval(f1, { multipv: 1, movetime: 3000, depth: 30, bg: true }).then(r => { bgDone = r; });
    await new Promise(r => setTimeout(r, 300)); const t0 = performance.now();
    const fg = await repEval(f2, { multipv: 1, movetime: 500, depth: 30 }); const ms = performance.now() - t0; await bg;
    return { ms: Math.round(ms), fg: !evalFailed(fg), bgStopped: evalFailed(bgDone) }; }, view);
  const here = await giveWay('import'), gw = await giveWay('review');
  check('on Import › Games a check finishes, the other search after it', here.fg && !here.bgStopped, here);
  check('elsewhere a check gives way at once to another search', gw.fg && gw.bgStopped && gw.ms < 1800, gw);

  await b.close(); server.kill();
  if (fail.length) { console.log('\nFAILED:', fail.join('; ')); process.exit(1); }
  console.log('\nall passed');
})();
