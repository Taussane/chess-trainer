// tests/repertoire_starter.js (node; needs playwright): the Opening trainer's starter repertoire (beta), the engine's
// checks stubbed (the most played kept):
//  - an empty repertoire: the starter's first step at once (8 openings, with badges; the other ways to start below);
//    its steps (White, Black against 1. e4, against 1. d4), each skippable; the back button: a step back, the pick
//    shown; More as White: White's own openings only; one opening picked: its common lines added, all from its first
//    moves, one move of yours per position;
//  - Import › Openings, a line's Add: "With its common lines" adds them for the colour that chooses it;
//  - Reset: a second tap empties it (still empty after a reload), the starter again.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const PORT = 8771, ROOT = path.join(__dirname, '..');
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8');
const fail = [], check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ' — got ' + JSON.stringify(got))); if (!ok) fail.push(name); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 412, height: 915 } })).newPage();
  p.on('pageerror', e => fail.push('page error ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  const open = async () => { await p.goto(`http://localhost:${PORT}/beta/`); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
    await p.evaluate(() => { repEngineTop = async () => []; screen = 'repertoire'; rep = null; render(); }); await p.waitForTimeout(500); };
  await open();
  const s1 = await p.evaluate(() => [document.querySelector('.rep-wiz-q') && document.querySelector('.rep-wiz-q').textContent, document.querySelectorAll('[data-wz]').length, document.querySelectorAll('.rep-badge').length, !!document.getElementById('repWBook')]);
  check('an empty repertoire: step 1 at once, 8 openings with badges, nothing else; White not skippable', s1[0] === 'As White, what do you play?' && s1[1] === 8 && s1[2] >= 8 && !s1[3] && !(await p.$('#wzSkip')), s1);
  await p.click('[data-wz="Scotch Game"]');
  check('step 2: against 1. e4', await p.evaluate(() => document.querySelector('.rep-wiz-q').textContent === 'As Black, against 1. e4?'), null);
  await p.goBack(); await p.waitForTimeout(300);
  const bk = await p.evaluate(() => [screen, document.querySelector('.rep-wiz-q') && document.querySelector('.rep-wiz-q').textContent, [...document.querySelectorAll('.rep-wiz-op.picked')].map(b => b.dataset.wz)]);
  check('the back button: step 1 again, the Scotch shown as picked', bk[0] === 'repertoire' && bk[1] === 'As White, what do you play?' && bk[2].join() === 'Scotch Game', bk);
  await p.click('#wzMore');
  const more = await p.evaluate(() => [...document.querySelectorAll('[data-wz]')].map(b => b.dataset.wz));
  check("More as White: White's own openings, no answer inside a defence", more.length > 10 && !more.some(n => /^(Sicilian|French|Caro-Kann|Scandinavian|Pirc|Alekhine)/.test(n)), more.filter(n => /^(Sicilian|French|Caro)/.test(n)).slice(0, 3));
  await p.goBack(); await p.waitForTimeout(300);
  check('the back button from More: the step', await p.evaluate(() => !rep.wz.more && rep.wz.i === 0), null);
  await p.click('[data-wz="Scotch Game"]'); await p.click('#wzSkip'); await p.click('#wzSkip');
  check('the summary: the Scotch only', await p.evaluate(() => document.querySelectorAll('.rep-wiz .card-title').length === 1 && !!document.getElementById('wzBuild')), null);
  await p.waitForFunction(() => document.querySelectorAll('.rep-layer').length === 3, null, { timeout: 10000 }).catch(() => {});
  const lay = await p.evaluate(() => [...document.querySelectorAll('.rep-layer')].map(b => b.textContent.trim() + (b.classList.contains('on') ? '*' : '')));
  check('the summary: how deep, 3 layers with their line counts, Solid by default', lay.length === 3 && /^Solid \d+\*$/.test(lay[1]), lay);
  await p.click('[data-wz-layer="w|0"]');
  const ess = await p.evaluate(() => repStarterCounts('w', 'e4 e5 Nf3 Nc6 d4'.split(' ')));
  await p.click('#wzBuild'); await p.waitForFunction(() => rep && rep.view !== 'wizard', null, { timeout: 120000 });
  const w = await p.evaluate(() => { const L = repChunks('w').map(x => x.key.split(' ')), own = new Map(); let clash = 0;
    for (const l of L) { const g = new Chess(); l.forEach((m, i) => { const k = repKey(g.fen()); if (i % 2 === 0) { if (own.has(k) && own.get(k) !== m) clash++; own.set(k, m); } g.move(m); }); }
    return { n: L.length, scotch: L.every(l => l.slice(0, 5).join(' ') === 'e4 e5 Nf3 Nc6 d4'), clash, black: repChunks('b').length }; });
  check('the Scotch added: its Core lines, from its moves, one move of yours per position', w.n === ess[0] && w.scotch && !w.clash && !w.black, [w, ess]);
  const chn = await p.evaluate(() => [...new Set(repChunks('w').map(x => x.ch))]);
  check('the Scotch in chapters by variation where 2 lines or more share one', chn.length >= 1 && chn.every(n => n.startsWith('Scotch Game')), chn);
  // Import › Openings: your openings and how deep, more or less
  const cw0 = await p.evaluate(() => repChunks('w').length);
  await p.evaluate(() => { rep.view = 'import'; rep.im = { path: [], q: '', src: 'open' }; render(); });
  const rl = await p.evaluate(async () => { repStarters = null; repStartersP = null; render(); await new Promise(r => setTimeout(r, 1500)); return document.querySelectorAll('[data-rep-depth]').length; });
  check('after a reload: the depths in Import fetched and shown', rl === 3, rl);
  check('Import on the beta: Openings, Games, Study (no PGN)', await p.evaluate(() => [...document.querySelectorAll('.rep-im-tabs button')].map(b => b.textContent).join() === 'Openings,Games,Study'), null);
  const dp = await p.evaluate(() => [...document.querySelectorAll('[data-rep-depth]')].map(b => b.textContent.trim() + (b.classList.contains('on') ? '*' : '')));
  check('Import › Openings: the Scotch and its depths, Core now', dp.length === 3 && /^Core \d+\*$/.test(dp[0]), dp);
  await p.click('[data-rep-depth="w|e4 e5 Nf3 Nc6 d4|1"]'); await p.waitForTimeout(300);
  const w2 = await p.evaluate(() => [repLoad().lines.filter(x => x.c === 'w').length, repLoad().sto['w|e4 e5 Nf3 Nc6 d4'].l]);
  check('deeper: Solid added', w2[0] === ess[1] && w2[1] === 1, w2);
  // (Review, as you'd open it: each opening's Other lines after its named variations, also those added with Solid)
  await p.evaluate(() => { const b = ['e4', 'c6']; repStarterNote('b', b, 'Caro-Kann Defense', 1); repAddLinesBulk('b', repStarterReady('b', b, 1), true); render(); });   // (the Caro-Kann as Black, Solid, as the starter adds it)
  await p.click('#repImBack'); await p.waitForTimeout(300);
  const hs = await p.evaluate(() => { const out = []; let cur = null; for (const h of document.querySelectorAll('.rep-hs, .rep-hch')) { if (h.className === 'rep-hs') out.push(cur = [h.textContent]); else if (cur) cur.push(h.textContent); } return out; });
  check('Review: each opening\'s Other lines after its named variations', hs.length === 2 && hs.every(f => f.length > 3 && f[f.length - 1] === 'Other lines' && f.filter(h => h === 'Other lines').length === 1), hs);
  // (a line reaching another chapter's position by its own order of moves stays in its chapter: the Panov's 5. Nc3 Nc6,
  // reached by the Slav's Modern Line too. Caro-Kann Advanced, then the Slav Solid, Core, Advanced, by the chips)
  await p.evaluate(() => { const b = 'd4 d5 c4 c6'.split(' '); repStarterNote('b', b, 'Slav Defense', 1); repAddLinesBulk('b', repStarterReady('b', b, 1), true); rep.view = 'import'; rep.im = { path: [], q: '', src: 'open' }; render(); });
  for (const s of ['b|e4 c6|2', 'b|d4 d5 c4 c6|0', 'b|d4 d5 c4 c6|2']) { await p.click(`[data-rep-depth="${s}"]`); await p.waitForTimeout(300); }
  const pv = await p.evaluate(() => [repChunks('b').filter(x => / exd5 cxd5 c4 /.test(x.key)).map(x => x.ch), repChunks('b').filter(x => x.ch.startsWith('Slav')).length, repStarterCounts('b', 'd4 d5 c4 c6'.split(' '))[2]]);
  check('the Panov stays in its chapter when the Slav reaches its position, the Slav\'s lines as its chip says', pv[0].length && pv[0].every(n => n === 'Caro-Kann Defense: Panov Attack') && pv[1] === pv[2], pv);
  await p.evaluate(() => { repSetDepth('b|d4 d5 c4 c6', -1); repSetDepth('b|e4 c6', -1); rep.view = 'review'; render(); });
  await p.click('#repImport'); await p.waitForTimeout(300);
  await p.click('[data-rep-depth="w|e4 e5 Nf3 Nc6 d4|0"]'); await p.waitForTimeout(300);
  const w3 = await p.evaluate(() => [repLoad().lines.filter(x => x.c === 'w').length, repChunks('w').length, repLoad().sto['w|e4 e5 Nf3 Nc6 d4'].l, repChunks('w').map(x => x.ch + ' :: ' + x.key.slice(18))]);
  check('less deep: back to Core, the lines past it out', w3[0] === ess[0] && w3[1] === cw0 && w3[2] === 0, [w3, cw0]);
  await p.click('[data-rep-drop="w|e4 e5 Nf3 Nc6 d4"]');
  const cf = await p.evaluate(() => { const a = document.querySelector('[data-rep-drop]').textContent; screen = 'home'; render(); screen = 'repertoire'; render(); return [a, document.querySelector('[data-rep-drop]').textContent]; });
  check('Remove, Confirm, then leaving the page: back to Remove', cf.join() === 'Confirm,Remove', cf);
  // (as you'd do it, by the buttons: Remove › Confirm, to Review, Reset › Confirm, to Import, back to Review)
  await p.click('[data-rep-drop="w|e4 e5 Nf3 Nc6 d4"]'); await p.click('#repImBack'); await p.waitForTimeout(200);
  await p.click('#repReset'); const r1 = await p.textContent('#repReset');
  await p.click('#repImport'); await p.waitForTimeout(200); const d1 = await p.textContent('[data-rep-drop]');
  await p.click('#repImBack'); await p.waitForTimeout(200); const r2 = await p.textContent('#repReset');
  check('by the buttons: Reset › Confirm, Import and back: Reset again, and Remove not left at Confirm', [r1, d1, r2].join() === 'Confirm,Remove,Reset', [r1, d1, r2]);
  await p.click('#repImport'); await p.waitForTimeout(200);
  await p.hover('.rep-depth .card .card-title'); await p.mouse.down(); await p.waitForTimeout(500); const bg = await p.evaluate(() => { const c = document.querySelector('.rep-depth .card'); return [getComputedStyle(c).backgroundColor, getComputedStyle(document.querySelector('.cards .card:not(.rep-wcard)') || document.body).backgroundColor]; }); await p.mouse.up();
  const panel = await p.evaluate(() => { const d = document.createElement('div'); d.style.background = 'var(--panel)'; document.body.appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; });
  check('an opening card pressed: not highlighted', bg[0] === panel, [bg, panel]);
  const src = await p.evaluate(() => { const l = repLoad().lines.find(x => x.c === 'w' && x.line.length > 7); return repLineSrc({ c:'w', p: l.line.slice(0, 7).join(' '), from: 5 }); });
  check('a line cut short of one you added (a transposition, a chapter): from the openings list, not your study', src === 'From the openings list', src);
  // (Remove › Confirm, then another tab of Import and back: Remove again)
  await p.click('[data-rep-drop="w|e4 e5 Nf3 Nc6 d4"]'); await p.click('.rep-im-tabs button:nth-child(2)'); await p.waitForTimeout(200); await p.click('.rep-im-tabs button:nth-child(1)'); await p.waitForTimeout(200);
  const d2 = await p.textContent('[data-rep-drop="w|e4 e5 Nf3 Nc6 d4"]');
  check('Remove › Confirm, Games tab, Openings tab: Remove again', d2 === 'Remove', d2);
  // (lines of the Scotch no opening of yours records: from another device's older add, or your study; and another
  // opening's line through 1. e4: Remove takes out the first, keeps the second)
  await p.evaluate(() => { const st = repLoad(), g = new Chess(); for (const m of 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 Nc3'.split(' ')) { const k = repKey(g.fen()), side = g.turn(); g.move(m); if (!repMoves('w', k).some(a => a[0] === m)) st.add.push({ c: 'w', k, san: m, flag: side === 'w' ? 1 : 0, ch: -1 }); } repSave(); repStore = null; repLoad();
    repAddLinesBulk('w', [['e4', 'd5', 'exd5', 'Qxd5', 'Nc3']]); render(); });
  await p.click('[data-rep-drop="w|e4 e5 Nf3 Nc6 d4"]'); await p.click('[data-rep-drop="w|e4 e5 Nf3 Nc6 d4"]'); await p.waitForTimeout(300);
  const left = await p.evaluate(() => [repChunks('w', true).map(x => x.key), repChunks('w').map(x => x.ch + ': ' + x.key), REPERTOIRE.w.ch]);
  check('Remove: every line from the Scotch\'s moves out (any depth, any device), the other opening\'s line through 1. e4 kept', left[0].join() === 'e4 d5 exd5 Qxd5 Nc3', left);
  await p.evaluate(() => { const st = repLoad(); st.lines = st.lines.filter(x => x.line[1] !== 'd5'); const g = new Chess(); for (const m of ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3']) { repDropMove(st, 'w', repKey(g.fen()), m); g.move(m); } repSave(); repStore = null; repLoad(); render(); });
  const w4 = await p.evaluate(() => [repChunks('w').length, !!repLoad().sto['w|e4 e5 Nf3 Nc6 d4'], document.querySelectorAll('[data-rep-depth]').length]);
  check('Remove, then Confirm: the opening out of your repertoire and the list', !w4[0] && !w4[1] && !w4[2], w4);
  // Import: a line's Add, with its common lines
  await p.evaluate(() => { const cat = openingCatalog(), name = 'Semi-Slav Defense', sans = cat.best.get(name), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
    const op = { id: 'o|b|' + name, kind: 'open', c: 'b', name, sans: sans.slice(), k: repKey(g.fen()), san: sans[sans.length - 1], replies: {}, n: 0 };
    rep.view = 'line'; rep.lv = { id: op.id, op, ply: sans.length, from: 'import' }; rep.im = { path: [], q: '', src: 'open' }; render(); });
  await p.click('#repAddLine');
  check('Add: just this line, or its common lines (one button, Solid; worked out ahead: "Already worked out.")', await p.evaluate(() => !!document.getElementById('raOne') && document.querySelectorAll('[data-ra-layer="1"]').length === 1 && document.querySelectorAll('[data-ra-layer]').length === 1 && document.querySelector('#raCommon .ra-d').textContent === 'Already worked out.'), null);
  await p.click('[data-ra-layer="1"]'); await p.waitForFunction(() => rep.view === 'import', null, { timeout: 120000 });
  const ss = await p.evaluate(() => repChunks('b').map(x => x.key));
  check('Import: the Semi-Slav\'s common lines, for Black', ss.length >= 3 && ss.every(k => k.startsWith('d4 d5 c4 c6 Nf3 Nf6 Nc3 e6')), ss.length);
  // From Lichess's games (signed in): every move, not only the named ones (the explorer stubbed: two replies to 1. d4
  // d5 2. Bf4, then yours the engine's best, whatever is played more)
  const x = await p.evaluate(async () => {
    const T = { 'rnbqkbnr/ppp1pppp/8/3p4/3P1B2/8/PPP1PPPP/RN1QKBNR b KQkq -': [['Nf6', 6000], ['c5', 3000], ['e6', 100]],
      'rnbqkb1r/ppp1pppp/5n2/3p4/3P1B2/8/PPP1PPPP/RN1QKBNR w KQkq -': [['e3', 5000], ['Nf3', 900]],
      'rnbqkbnr/pp2pppp/8/2pp4/3P1B2/8/PPP1PPPP/RN1QKBNR w KQkq c6': [['e3', 2500], ['c3', 400]] };
    repXMoves = async fen => T[fen.split(' ').slice(0, 4).join(' ')] || [];
    // (White: 3. Nf3 best, 3. e3 0.3 of a pawn behind (not a close call); Black: its good replies, the most played kept)
    repEngineTop = async (fen, n, sound) => fen.split(' ')[1] === 'w' ? (sound === true || !sound ? ['Nf3', 'e3'] : sound >= 30 ? ['Nf3', 'e3'] : ['Nf3']).slice(0, n) : ['Nf6', 'c5', 'e6', 'Bf5', 'a6'].slice(0, n);
    repXBlank = true; const ls = await repStarterLinesX('w', ['d4', 'd5', 'Bf4']); repXBlank = false;
    return ls.map(l => l.join(' '));
  });
  check('from Lichess: both main replies, yours the engine\'s best (Nf3, though e3 is played more: 0.3 behind), a rare reply left out', x.length === 2 && x.includes('d4 d5 Bf4 Nf6 Nf3') && x.includes('d4 d5 Bf4 c5 Nf3'), x);
  const slav = await p.evaluate(async () => {   // (the Slav: 4… e6, though more played, leads into the Semi-Slav: 4… dxc4)
    const T = { 'rnbqkb1r/pp2pppp/2p2n2/3p4/2PP4/2N2N2/PP2PPPP/R1BQKB1R b KQkq -': [['e6', 9000], ['dxc4', 5000], ['a6', 3000]] };
    repXMoves = async fen => T[fen.split(' ').slice(0, 4).join(' ')] || [];
    repEngineTop = async () => ['e6', 'dxc4', 'a6'];
    repXBlank = true; const ls = await repStarterLinesX('b', ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3']); repXBlank = false;
    return ls.map(l => l.join(' '));
  });
  check('staying in the opening picked: the Slav, 4… dxc4 (not 4… e6, the Semi-Slav)', slav.length === 1 && slav[0].endsWith('Nc3 dxc4'), slav);
  const ends = await p.evaluate(async () => {
    const dev = new Chess('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NPBN2/PPP2PPP/R2Q1RK1 b kq - 0 6'), notYet = new Chess('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5');
    // (no consensus: their most played reply under 30%, the line ends there)
    const T = { 'rnbqkbnr/ppp1pppp/8/3p4/3P1B2/8/PPP1PPPP/RN1QKBNR b KQkq -': [['Nf6', 700], ['c5', 700], ['e6', 700], ['Bf5', 700], ['a6', 600]] };
    repXMoves = async fen => T[fen.split(' ').slice(0, 4).join(' ')] || [];
    repXBlank = true; const ls = await repStarterLinesX('w', ['d4', 'd5', 'Bf4']); repXBlank = false;
    return [repDevDone(dev, 'w'), repDevDone(notYet, 'w'), ls.map(l => l.join(' '))];
  });
  check('where a line ends: castled, not before', ends[0] && !ends[1], ends);
  const wt = await p.evaluate(async () => {   // (weights: the main line 1, a reply its share of the games; under the layer asked, left out)
    const T = { 'rnbqkbnr/ppp1pppp/8/3p4/3P1B2/8/PPP1PPPP/RN1QKBNR b KQkq -': [['Nf6', 6000], ['c5', 3000], ['e6', 200]] };
    repXMoves = async fen => T[fen.split(' ').slice(0, 4).join(' ')] || [];
    repEngineTop = async (fen, n) => (fen.split(' ')[1] === 'w' ? ['e3'] : ['Nf6', 'c5', 'e6', 'Bf5', 'a6']).slice(0, n);
    repXBlank = true; const a = await repStarterLinesX('w', ['d4', 'd5', 'Bf4'], null, null, 0.015), b = await repStarterLinesX('w', ['d4', 'd5', 'Bf4'], null, null, 0.4); repXBlank = false;
    return [a.map(l => l.w.toFixed(3)), b.length];
  });
  check('weights: the main line 1, a reply its share; a higher layer, fewer lines', wt[0].join() === '1.000,0.326,0.022' && wt[1] === 1, wt);
  check('the depths: the lines in thirds (15: 5, 10, 15), in two under 15 (12: 6, 12)', await p.evaluate(() => repLayerSizes(15).join() === '5,10,15' && repLayerSizes(12).join() === '6,12,12'), null);
  const ct = await p.evaluate(() => {   // (a tree: a, then b or c; after a b, d or e: Core ends at a, where it branches, not past it)
    const lines = ['a b d x', 'a b e', 'a c'], br = { 'a': 1, 'a b': 0.6 };
    return [repStarterCut(lines, br, 1).join('|'), repStarterCut(lines, br, 2).join('|'), repStarterCut(lines, br, 3).join('|')];
  });
  check('the depths cut at branchings: a line ends where its paths become several, then goes on into them', ct.join(' / ') === 'a / a b|a c / a b d x|a b e|a c', ct);
  check('the layer asked: lines from the stored ones', await p.evaluate(() => repStarterLayer([['a b', 1], ['a c', 0.04], ['a d', 0.02]]).length === 3 && repStarterLayer([['a b', 1], ['a c', 0.04], ['a d', 0.02]], 0).length === 2), null);
  const nz = await p.evaluate(async () => {   // (the opening's own position, many replies none most played: each line still there; a depth cap)
    const g = new Chess(); ['d4', 'd5', 'Bf4'].forEach(m => g.move(m));
    const T = { [g.fen().split(' ').slice(0, 4).join(' ')]: [['Nf6', 700], ['c5', 700], ['e6', 700], ['Bf5', 700], ['a6', 600]] };
    repXMoves = async fen => T[fen.split(' ').slice(0, 4).join(' ')] || [];
    repEngineTop = async (fen, n) => (fen.split(' ')[1] === 'w' ? ['e3'] : ['Nf6', 'c5', 'e6', 'Bf5', 'a6']).slice(0, n);
    repXBlank = true; const ls = await repStarterLinesX('w', ['d4', 'd5', 'Bf4']); repXBlank = false;
    return [ls.length, repEndAt(['d4'], 1), repEndAt(['d4'], 0.1), repEndAt('d4 Nf6 c4 e6 Nc3 Bb4'.split(' '), 0.1)];
  });
  check("the opening's own position, many replies none most played: the most played and the best, then the good ones, 4 at most; depth caps 8 / 6 moves", nz.join() === '4,16,12,12', nz);
  await p.evaluate(() => { rep.view = 'stbuild'; render(); });
  check("the owner's builder: the wizard's 24 openings", await p.evaluate(() => document.querySelectorAll('.rep-wiz .card').length === 24), null);
  // A reset and your account: what another device still has from before is gone there too (nothing comes back)
  const mg = await p.evaluate(() => {
    const t0 = Date.now() - 86400000, rz = Date.now();
    const mine = { v: 1, rz, nb: 1, add: [{ c: 'w', k: 'K1', san: 'e4' }], lines: [], s: { a: [1, 0, 0, rz + 5] }, l: {}, tm: { 'add|w|K1|e4': rz + 5, nb: rz } };
    const theirs = { v: 1, add: [{ c: 'w', k: 'K0', san: 'd4' }, { c: 'b', k: 'K2', san: 'c5' }], lines: [{ c: 'w', line: ['d4'] }], s: { b: [1, 0, 0, t0] }, l: {}, tm: { 'add|b|K2|c5': t0 } };
    repMerge(mine, theirs);
    return { add: mine.add.map(x => x.san), lines: mine.lines.length, s: Object.keys(mine.s), nb: mine.nb };
  });
  check('a reset and your account: nothing from before comes back (lines, progress), built-in off', mg.add.join() === 'e4' && !mg.lines && mg.s.join() === 'a' && mg.nb === 1, mg);
  const au = await p.evaluate(async () => {   // (connected with study access and a repertoire: its study made by itself; not after it was deleted)
    const calls = []; const f0 = repCreateStudy; repCreateStudy = async () => { calls.push(1); };
    lichessAuth = { token: 't', studyToken: 's' }; const st = repLoad(), keep = st.study; st.study = null; st.noAuto = 0;
    repAutoStudy(); await new Promise(r => setTimeout(r, 50)); const a = calls.length;
    st.noAuto = 1; repAutoStudy(); await new Promise(r => setTimeout(r, 50)); const b = calls.length;
    repCreateStudy = f0; lichessAuth = null; st.study = keep; st.noAuto = 0; return [a, b];
  });
  check('connected and a repertoire: the study made by itself; not again once deleted on Lichess', au.join() === '1,1', au);
  const en = await p.evaluate(async () => {   // (without Lichess: the engine's sound moves, the same tree and depths)
    lichessAuth = null; repEngMoves = async fen => { const k = fen.split(' ').slice(0, 4).join(' ');
      return { 'rnbqkbnr/ppp1pppp/8/3p4/3P1B2/8/PPP1PPPP/RN1QKBNR b KQkq -': [['Nf6', 600000], ['c5', 400000]] }[k] || (fen.split(' ')[1] === 'w' ? [['e3', 1e6]] : []); };
    const ls = await repStarterLines('w', ['d4', 'd5', 'Bf4'], null, 2); return [ls.map(l => l.join(' ')).sort().join('|'), !!repStarters['w|d4 d5 Bf4'].eng];
  });
  check('without Lichess: the engine\'s moves, the same tree, its depths', en[0] === 'd4 d5 Bf4 Nf6 e3|d4 d5 Bf4 c5 e3' && en[1], en);
  // Reset
  await p.evaluate(() => { rep.view = 'review'; render(); }); await p.click('#repReset');
  const ask = await p.evaluate(() => [repChunks('w').length + repChunks('b').length, document.getElementById('repReset').textContent]);
  check('Reset: a first tap asks', ask[0] > 0 && ask[1] === 'Confirm', ask);
  await p.click('#repReset'); await p.waitForTimeout(800);
  const rs = await p.evaluate(() => [repChunks('w').length, repChunks('b').length, !!document.querySelector('.rep-wiz-q'), rep.view]);
  check('Reset: emptied, the starter again', !rs[0] && !rs[1] && rs[2], rs);
  await open();
  check('Reset: still empty after a reload', await p.evaluate(() => !repChunks('w').length && !repChunks('b').length), null);
  await b.close(); server.kill();
  if (fail.length) { console.log('\n' + fail.map(f => 'FAIL ' + f).join('\n')); process.exit(1); }
  console.log('\nall passed');
})();
