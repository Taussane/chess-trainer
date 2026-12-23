// tests/repertoire_popular.js (node; needs playwright): which replies the Opening trainer proposes (beta), one case
// each, on a small White repertoire (1.e4 e5 2.Nf3 Nc6 3.Bb5 a6) with Lichess's numbers and the engine's best move
// given (no network, no long searches):
//  - not met in your games, the engine's best or the most played: proposed (1…c5; 2…Nf6), with why;
//  - met and answered well each time: not proposed (1…e6 2.d4), whatever the reply;
//  - met and answered badly: proposed (1…g5 2.Ke2), a move to punish;
//  - met, never answered (a game ending there): proposed only if the engine's best or the most played (3…Nf6 yes, 2…d6 no);
//  - skipped: out of Repertoire, in Import › Games ("30%", in a Skipped section, folded at first); added: gone; a reload: the same at once;
//  - the live site: the same proposals.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8786'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
const cj = fs.readFileSync(path.join(__dirname, '../vendor/chess.js/chess.js'), 'utf8');
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
const setup = (beta) => () => {
  const pk = f => f.split(' ').slice(0, 4).join(' '), at = sans => { const g = new Chess(); sans.forEach(m => g.move(m)); return g.fen(); };
  const A = at(['e4']), B = at(['e4', 'e5', 'Nf3']), C = at(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']);
  const K = f => repKey(f), m = (san, flag) => [san, flag, -1, 0];
  repLoad();
  REPERTOIRE.w = { n: { [K(at([]))]: [m('e4', 1)], [K(A)]: [m('e5', 0)], [K(at(['e4', 'e5']))]: [m('Nf3', 1)], [K(B)]: [m('Nc6', 0)], [K(at(['e4', 'e5', 'Nf3', 'Nc6']))]: [m('Bb5', 1)], [K(C)]: [m('a6', 0)], [K(at(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6']))]: [m('Ba4', 1)] }, ch: ['Ruy Lopez'], c: [], mk: {} };
  REPERTOIRE.b = null; repDataVer++; for (const c of ['w', 'b']) { delete repIdx[c]; delete repChunkIdx[c]; }
  lichessAuth = { username: 'me', token: 't' };
  myGames.length = 0; const G = (id, s) => ({ id, me: 'w', sans: s.split(' '), evals: [] });
  myGames.push(G('1', 'e4 e6 d4 d5'), G('2', 'e4 g5 Ke2 d5'), G('3', 'e4 e5 Nf3 d6'), G('4', 'e4 e5 Nf3 Nc6 Bb5 Nf6'));
  repGames = null; repPopMemo = null;
  const pop = (f, pct) => popCache.set(pk(f), { t: Date.now(), total: 1000, pct, top: Object.keys(pct).sort((a, b) => pct[b] - pct[a]) });
  pop(A, { c5: 30, e5: 28, e6: 12, g5: 0.5 }); pop(B, { Nc6: 60, Nf6: 20, d6: 12 }); pop(C, { a6: 50, Nf6: 30 }); popSave();
  const st = repLoad(); st.engV = 2; st.eng = { ['w|' + K(A)]: [['c5', 'Best']], ['w|' + K(B)]: [['Nf6', 'Best']], ['w|' + K(C)]: [['Nf6', 'Best']] }; st.chk = {}; st.skip = []; repSave();
  screen = 'repertoire'; rep = { c: 'w', view: 'review' }; render();
};
const state = () => {
  const st = repLoad(), cands = repCandidates().filter(x => x.c === 'w').map(x => x.sans.join(' '));
  const offers = repOffers().filter(x => !x.skipped).map(x => x.sans.join(' ') + (x.why ? ' [' + x.why + ']' : ''));
  return { left: repChkLeft(), cands, offers, rows: [...document.querySelectorAll('.layer:not(.ghost) [data-rline], .rep-review [data-rline]')].map(e => e.dataset.rline).filter((v, i, a) => a.indexOf(v) === i).length };
};
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), ctx = await b.newContext(), p = await ctx.newPage();
  p.on('pageerror', e => fail.push('page error: ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto('http://localhost:8786/beta/');
  await p.waitForFunction(() => typeof repGamesInImport !== 'undefined', null, { timeout: 60000 }).catch(() => {}); await p.evaluate(() => { repGamesInImport = false; });   // (your games' proposals in Repertoire, as on the site)
  await p.waitForFunction(() => typeof repPopGaps === 'function', null, { timeout: 60000 });
  await p.evaluate(setup(true));
  await p.evaluate(() => repOffers());
  await p.waitForFunction(() => !repChkLeft() && !repChkRun, null, { timeout: 300000 });
  const s1 = await p.evaluate(state);
  const want = ['e4 c5 [both]', 'e4 e5 Nf3 Nf6 [best]', 'e4 g5', 'e4 e5 Nf3 Nc6 Bb5 Nf6'];
  check('proposed: 1…c5 (unmet, best and most played), 2…Nf6 (unmet, best), 1…g5 (answered badly), 3…Nf6 (never answered, best)', want.every(w => s1.offers.includes(w)) && s1.offers.length === 4, s1);
  check('not proposed: 1…e6 (answered well), 2…d6 (never answered, neither best nor most played)', !s1.offers.some(o => /^e4 e6|^e4 e5 Nf3 d6/.test(o)), s1.offers);
  // why, on the line screen
  const why = await p.evaluate(async () => { const x = repOffers().find(x => x.sans.join(' ') === 'e4 e5 Nf3 Nf6'); rep = { c: 'w', view: 'line', lv: { id: x.id, ply: x.sans.length } }; render(); await new Promise(r => setTimeout(r, 300));
    const t = document.querySelector('.rep-rows') ? document.querySelector('.rep-rows').textContent : ''; rep = { c: 'w', view: 'review' }; render(); return t; });
  check('the line screen says why: not met yet, the engine\'s best', /Not met in your games yet/.test(why) && /The engine's best move here \(20%\)/.test(why), why);
  const why2 = await p.evaluate(async () => { const x = repOffers().find(x => x.sans.join(' ') === 'e4 e5 Nf3 Nc6 Bb5 Nf6'); rep = { c: 'w', view: 'line', lv: { id: x.id, ply: x.sans.length } }; render(); await new Promise(r => setTimeout(r, 300));
    const t = document.querySelector('.rep-rows') ? document.querySelector('.rep-rows').textContent : ''; rep = { c: 'w', view: 'review' }; render(); return t; });
  check('never answered: says why too (the engine\'s best)', /Not answered in your games/.test(why2) && /The engine's best move here \(30%\)/.test(why2), why2);
  // skip: out of Repertoire, in Import › Games
  const sk = await p.evaluate(async () => { const x = repOffers().find(x => x.sans.join(' ') === 'e4 c5'); const st = repLoad(); st.skip.push({ id: x.id, n: x.n }); repSave();
    rep = { c: 'w', view: 'review' }; render(); const inRep = !!document.querySelector(`[data-rline="${x.id}"]:not(.rep-skipped)`);
    rep = { c: 'w', view: 'import', im: { src: 'games' } }; render(); await new Promise(r => setTimeout(r, 300));
    const folded = !document.querySelector('[data-gskip]'), fold = document.querySelector('[data-fold]').textContent; document.querySelector('[data-fold]').click();
    return { inRep, folded, fold, imp: [...document.querySelectorAll('.rep-op-row .rep-op-main')].map(e => e.textContent) }; });
  check('skipped: out of Repertoire, in Import › Games\' Skipped section (folded at first) with its share', !sk.inRep && sk.folded && sk.fold === 'Skipped1' && sk.imp.some(t => /^Sicilian Defense · 30%1\. e4 c5$/.test(t)), sk);
  // add: gone
  const ad = await p.evaluate(async () => { const x = repOffers().find(x => x.sans.join(' ') === 'e4 e5 Nf3 Nf6'); repLoad().prop[x.id] = { line: x.sans.concat(['Ng5']), auto: false };
    rep = { c: 'w', view: 'line', lv: { id: x.id, ply: x.sans.length + 1 } }; render(); await new Promise(r => setTimeout(r, 500)); document.getElementById('repAddLine').click(); await new Promise(r => setTimeout(r, 500));
    return repCandidates().some(y => y.id === x.id); });
  check('added: no longer proposed', ad === false, ad);
  // a reload: the same proposals at once (Lichess's numbers and the engine's moves kept on the device)
  await p.waitForTimeout(2500);
  await p.reload(); await p.waitForFunction(() => typeof repPopGaps === 'function', null, { timeout: 60000 }); await p.evaluate(() => { repGamesInImport = false; });
  const re = await p.evaluate(() => { repLoad(); const st = repLoad(); return { pop: popCache.size >= 3, eng: Object.keys(st.eng || {}).length, chk: Object.keys(st.chk || {}).length, skip: st.skip.length }; });
  check('after a reload: the numbers, the engine\'s moves, the checks and the skip still there', re.pop && re.eng === 3 && re.chk >= 4 && re.skip === 1, re);
  // the live site: the same rules
  const lp = await ctx.newPage(); await lp.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  lp.on('pageerror', e => fail.push('live page error: ' + e.message));
  await lp.goto('http://localhost:8786/'); await lp.waitForFunction(() => typeof repPopGaps === 'function', null, { timeout: 60000 });
  await lp.evaluate(() => { repGamesInImport = false; }); await lp.evaluate(setup(false)); await lp.evaluate(() => repOffers());
  await lp.waitForFunction(() => !repChkLeft() && !repChkRun, null, { timeout: 300000 });
  const live = await lp.evaluate(state);
  const wantL = want.filter(w => w !== 'e4 e5 Nf3 Nf6 [best]');   // (2…Nf6: added above, the same storage)
  check('live site: the same proposals (2…Nf6 added above)', wantL.every(w => live.offers.includes(w)) && live.offers.length === 3, live);
  await b.close(); server.kill();
  if (fail.length) { console.log('\nFAILED:', fail.join('; ')); process.exit(1); }
  console.log('\nall passed');
})();
