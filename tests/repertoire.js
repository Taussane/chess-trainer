// tests/repertoire.js (node; needs playwright): the Repertoire screen (beta, the owner only). A drill starts at a
// position where it's your move; a move not in your line is only said (the board stays), Show move draws the arrow;
// your move gets the opponent's reply from your repertoire; a line goes to its end. The pile: a shown position comes
// first next time. Review: a reply your games have no line for is listed and can be added (then it's in the drills).
// SHOTS=1 also saves screenshots (phone, desktop) to /tmp/rep-*.png.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8798'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
const cj = fs.readFileSync(path.join(__dirname, '../vendor/chess.js/chess.js'), 'utf8');
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
const open = async (b, vp) => {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  p.on('pageerror', e => fail.push('page error: ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto('http://localhost:8798/beta/');
  await p.waitForFunction(() => typeof repGamesInImport !== 'undefined', null, { timeout: 60000 }).catch(() => {}); await p.evaluate(() => { repGamesInImport = false; });   // (your games' proposals in Repertoire, as on the site)
  await p.waitForFunction(() => typeof render === 'function' && typeof renderRepertoire === 'function', null, { timeout: 60000 });
  await p.evaluate(() => { lichessAuth = { username: 'Taussane' }; localStorage.removeItem('cst.rep'); repStore = null; rep = null;
    // (the study's moves to avoid, graded as errors up front: the tests that follow see them as moves to avoid)
    const st = repLoad(); for(const c of ['w', 'b']) for(const [k, l] of Object.entries(REPERTOIRE[c].n)) for(const m of l) if(m[1] === 2) st.vg[c + '|' + k + '|' + m[0]] = { label: 'Mistake', info: { cp: -90 } , v: 2 }; repSave();
    screen = 'repertoire'; render(); });
  return p;
};
// plays a move by clicking its squares
const play = async (p, from, to) => { await p.click(`#board [data-sq="${from}"]`).catch(() => p.evaluate(([f, t]) => { const d = rep.drill; d.sel = f; render(); }, [from, to])); await p.click(`#board [data-sq="${to}"]`); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const p = await open(b, { width: 1440, height: 900 });
  check('the owner sees it in the menu', await p.evaluate(() => !!document.querySelector('[data-side="repertoire"]')), null);
  // White only: nothing played yet, one of the three new positions closest to the start; here, the start itself
  // (the chunk from move 1: the Scotch's opening moves)
  await p.evaluate(() => { rep.c = 'w'; repStart(); const ch = repChunks('w').find(x => x.start === 0 && x.sans[1] === 'e5'); rep.drill = Object.assign(rep.drill, { fens:[EXPLORER_START], sans:[], moves:[], chunk:ch, plan:ch.plan, end:ch.sans.length, ch:ch.ch }); render(); });
  const d0 = await p.evaluate(() => ({ c: rep.drill.c, n: rep.drill.sans.length, prompt: document.querySelector('.layer:not(.ghost) .rep-prompt').textContent }));
  check('White: starts at the start, your move', d0.c === 'w' && d0.n === 0 && d0.prompt === 'Your move?', d0);
  const sqAttr = await p.evaluate(() => { const el = document.querySelector('#board > *'); return el ? [...el.attributes].map(a => a.name) : []; });
  // moves through the drill's own handler (the board's clicks are the explorer's, tested there)
  const tryMove = (from, to) => p.evaluate(([f, t]) => { const g = new Chess(rep.drill.fens[rep.drill.fens.length - 1]); repTry(g.moves({ verbose: true }).find(m => m.from === f && m.to === t)); }, [from, to]);
  await tryMove('d2', 'd4');
  const w1 = await p.evaluate(() => ({ n: rep.drill.sans.length, msg: rep.drill.msg, tries: rep.drill.tries, kept: repPos().fen.split(' ')[0] !== rep.drill.fens[0].split(' ')[0], btns: [...document.querySelectorAll('.layer:not(.ghost) .actions-row button')].map(b => b.id) }));
  check('a move not in your line: said, kept on the board, Try again (no Skip line)', w1.n === 0 && /Not your move/.test(w1.msg) && w1.tries === 1 && w1.kept && w1.btns.join() === 'repXp,repComment,repRetry', w1);
  await p.waitForFunction(() => rep.drill.msg !== 'Not your move here.', null, { timeout: 60000 }).catch(() => {});
  const w1b = await p.evaluate(() => rep.drill.msg);
  check('1.d4 instead of 1.e4: graded as the reviews grade (Best/Good/Ok), not your move', /^<span style="color:[^"]+">(Best|Good|Ok)<\/span>, but not your move/.test(w1b), w1b);
  // (1. d4 against 1. e4: the engine, by how deep it got, may grade it Best: no less right)
  // Try again right away: the explanation still on its way stays with the wrong move, never over "Your move?"
  await tryMove('g1', 'f3'); await p.click('#repRetry'); await p.waitForTimeout(2500);
  const t1 = await p.evaluate(() => ({ msg: rep.drill.msg, prompt: document.querySelector('.layer:not(.ghost) .rep-prompt').textContent }));
  check('Try again before the explanation: "Your move?" stays', !t1.msg && t1.prompt === 'Your move?', t1);
  await tryMove('d2', 'd4'); await p.waitForFunction(() => /not your move\.$/.test(rep.drill.msg), null, { timeout: 60000 }).catch(() => {});
  check('the explanation shown while the move is on the board, with Lichess and Explore', await p.evaluate(() => !!rep.drill.wrong && /^(Best|Good|Ok), but not your move/.test(document.querySelector('.layer:not(.ghost) .rep-prompt').textContent) && !!document.querySelector('.layer:not(.ghost) .actions-row a.xp-li[href*="d4"]')), null);
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/rep-desk-grade.png' });
  const xp = await p.evaluate(() => { document.querySelector('.layer:not(.ghost) #repXp').click(); const r = { screen, at: explorer.at, n: explorer.sans.join(' '), flip: explorer.flip }; exploreReturn(); return Object.assign(r, { back: screen, wrong: !!rep.drill.wrong }); });
  check('Explore: the line and the wrong move in the explorer, back to the drill as it was', xp.screen === 'explorer' && !xp.flip && xp.n === 'd4' && xp.at === 1 && xp.back === 'repertoire' && xp.wrong, xp);
  await p.click('#repRetry');
  const t0 = await p.evaluate(() => ({ back: repPos().fen === rep.drill.fens[0], btns: [...document.querySelectorAll('.layer:not(.ghost) .actions-row button')].map(b => b.id + (b.disabled ? ':off' : '') + (b.classList.contains('rep-none') ? ':none' : '')) }));
  check('Try again: the position back, the toggles (Comment and marks, Show move, ◀ ▶; no Skip line)', t0.back && t0.btns.join() === 'repComment,repShow,repPrev:off,repFwd:off', t0);
  await p.click('#repComment');
  check('Comment and marks: the study\'s arrows too', await p.evaluate(() => document.querySelectorAll('#arrows line').length >= 1 && repStore.o.comment), null);
  await p.click('#repComment');
  await p.click('#repShow');
  check('Show move: an arrow, the toggle on', await p.evaluate(() => document.querySelectorAll('#arrows line').length === 1 && document.getElementById('repShow').classList.contains('on')), null);
  await tryMove('e2', 'e4'); await p.waitForTimeout(700);
  const w2 = await p.evaluate(() => ({ sans: rep.drill.sans, mark: rep.drill.marks, st: repStore.s['w|' + repKey(EXPLORER_START)] }));
  check('your move, then the opponent’s reply from the repertoire', w2.sans.length === 2 && w2.sans[0] === 'e4' && w2.mark[0] === 0, w2.sans);
  check('shown: checked for today (back tomorrow), one miss', w2.st && w2.st[0] === 0 && w2.st[1] > Date.now() && w2.st[1] <= new Date().setHours(24, 0, 0, 0) && w2.st[4] === 1, w2.st);
  // the pile: unchecked first, then checked not played this round, then played this round (earliest first); a round
  // over once all played: a new one, all still checked
  const pile = await p.evaluate(() => {
    const save = JSON.stringify(repStore), now = Date.now(), c = rep.c; rep.c = 'w';
    const L = repChunks('w'), id = x => 'w|' + x.key;
    repStore.l = {}; repStore.r = { t: now - 1000, seed: 1 }; rep.lastCh = null;
    L.forEach((x, i) => { repStore.l[id(x)] = [1, now + 5 * REP_DAY, 1, now - 500 + i, 0]; });   // all checked, played this round
    const a = L[5], b = L[3];
    repStore.l[id(a)][1] = now - 1; repStore.l[id(a)][4] = 2;    // a due
    repStore.l[id(b)][3] = now - 5000;                            // b checked, not played in this round
    const first = repPickChunk();
    repStore.l[id(a)][1] = now + REP_DAY; rep.lastCh = null;
    const second = repPickChunk();
    const r0 = repStore.r.t; repStore.l[id(b)][3] = now;          // every line played this round
    repPickChunk(); const newRound = repStore.r.t !== r0, cn = repCounts(), gaps = repGaps();
    // a line graded as a whole: a retry anywhere in it, due again tomorrow
    rep.drill = { chunk: a, marks: [2, 1, 2] }; repLineGrade(rep.drill);
    const g = repStore.l[id(a)], tomorrow = g[1] === repMidnight(now) + REP_DAY && g[0] === 0;
    repStore = JSON.parse(save); rep.c = c; repStart();
    return { ok1: first === a, ok2: second === b, newRound, checked: cn.due === 0, tomorrow, gaps };
  });
  check('the pile, by lines: due, then not played this round, then a new round with all checked; a retry: the line due tomorrow', pile.ok1 && pile.ok2 && pile.newRound && pile.checked && pile.tomorrow, pile);
  check('no position past a move to avoid (4...Qf6 5.c3 Bc5: only as 5.Be3 Bc5 6.c3)', await p.evaluate(() => repIndex('w').items.every(k => { const it = repIndex('w').at[k]; return !it.sans.join(' ').startsWith('e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qf6 c3'); })), null);
  // (on the beta, a transposition's other order ends where it joins: fewer lines than every path)
  const chunks = await p.evaluate(() => ['w', 'b'].map(c => { const l = repChunks(c); return { n: l.length, ok: l.every(x => x.pos.length > 0 && x.sans.length > x.start), setup: l.some(x => x.ch === 'Caro-Kann: Setup') }; }));
  check('lines: chunks by chapter, each with a move of yours (Caro-Kann setup its own)', chunks.every(x => x.n > 15 && x.ok) && chunks[1].setup, chunks);
  const nx = await p.evaluate(() => { const save = JSON.stringify(repStore); rep.c = 'b'; const out = []; for (let i = 0; i < 6; i++) { repStart(); const d = rep.drill; out.push({ ch: d.ch, start: d.sans.length, mine: d.fens[d.fens.length - 1].split(' ')[1] === 'b' }); repStore.l['b|' + d.chunk.key] = [1, Date.now() + REP_DAY, 1, Date.now(), 0]; } repStore = JSON.parse(save); rep.c = 'w'; return out; });
  check('next lines: each from your first move in its chunk, never the same chapter twice in a row', nx.every((x, i) => x.mine && (i === 0 || x.ch !== nx[i - 1].ch)), nx);
  // the repertoire's study: written as its chapters, read back with the build's rules: the same repertoire
  const rt = await p.evaluate(() => {
    const games = []; for (const c of ['w', 'b']) REPERTOIRE[c].ch.forEach((n, i) => { if (repChunks(c).some(x => x.ch === n)) games.push(repChapterPgn(c, i).replace(/^\[Event "[^"]*"\]\n/, `[Event "x"]\n[ChapterName "${n.split(': ').join(' · ')}"]\n`)); });
    const data = repFromStudy(pgnRead(games.join('\n\n')));
    const rows = d => { const m = {}; for (const [k, l] of Object.entries(d.n)) for (const x of l) m[k + '|' + x[0]] = [x[1], x[2] >= 0 ? d.c[x[2]] : '', x[3] >= 0 ? d.ch[x[3]] : '', x[4] || '']; return JSON.stringify(Object.keys(m).sort().map(k => [k, m[k]])); };
    return ['w', 'b'].map(c => rows(REPERTOIRE[c]) === rows(data[c]));
  });
  check('the study round trip: the same repertoire, both colours', rt[0] && rt[1], rt);
  check('gaps follow the repertoire: about 3 weeks at most here', pile.gaps[pile.gaps.length - 1] >= 14 && pile.gaps[pile.gaps.length - 1] <= 30, pile.gaps);
  // play the line to its end with the right moves
  for (let i = 0; i < 30; i++) {
    const s = await p.evaluate(() => { const d = rep.drill; if (d.done) return 'done'; const m = repMain(d.c, repKey(d.fens[d.fens.length - 1])); const g = new Chess(d.fens[d.fens.length - 1]); repTry(g.move(m[0])); return m[0]; });
    if (s === 'done') break; await p.waitForTimeout(600);
  }
  const w3 = await p.evaluate(() => ({ done: rep.drill.done, prompt: document.querySelector('.layer:not(.ghost) .rep-prompt').textContent, line: rep.drill.sans.join(' ') }));
  check('a line goes to its end', w3.done && /^Line complete/.test(w3.prompt), w3);
  const xd = await p.evaluate(() => { const n = rep.drill.sans.length; document.querySelector('.layer:not(.ghost) #repXp').click(); const r = { screen, at: explorer.at, n: explorer.sans.length, want: n }; exploreReturn(); return Object.assign(r, { back: screen, done: rep.drill.done }); });
  check('line complete: Explore opens it at its end, back to it', xd.screen === 'explorer' && xd.at === xd.want && xd.n === xd.want && xd.back === 'repertoire' && xd.done, xd);
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/rep-desk-done.png' });
  await p.click('#repNext');
  check('next line: a line due (the one just played is checked for today, or due again tomorrow)', await p.evaluate(() => { const d = rep.drill, st = repLineSt(d.chunk); return !st || st[1] <= Date.now(); }), await p.evaluate(() => rep.drill.sans));
  // Black: a drill starts at your move (after White's)
  await p.evaluate(() => { rep.c = 'b'; repStart(); render(); });
  const b0 = await p.evaluate(() => ({ side: repPos().side, sans: rep.drill.sans, flip: boardFlipped() }));
  check('Black: your move, the board turned', b0.side === 'b' && b0.flip && b0.sans.length >= 1, b0);
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/rep-desk.png' });
  // a move your study says to avoid: what your study answers with (the Slav's 4...Bf5)
  await p.evaluate(() => { const it = repIndex('b').at[repKey(new Chess('rnbqkb1r/pp2pppp/2p2n2/3p4/2PP4/2N2N2/PP2PPPP/R1BQKB1R b KQkq - 3 4').fen())]; rep.c = 'b'; repStart(); Object.assign(rep.drill, { fens:it.fens.slice(), sans:it.sans.slice(), moves:it.moves.slice(), tries:0 }); render(); });
  await tryMove('c8', 'f5');
  const av = await p.evaluate(() => ({ msg: rep.drill.msg, note: rep.drill.note }));
  check('a move to avoid: what your study answers with', /^Not the move: met by 5\. <b>cxd5<\/b> <b>cxd5<\/b> 6\. <b>Qb3<\/b>/.test(av.msg) && /double attack/.test(av.note), av);
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/rep-desk-avoid.png' });
  // Review: a reply out of the repertoire in two games (1.d4 c6 2.Bf4) is listed, with a move to add
  await p.evaluate(() => { myGames.push({ id: 't1', me: 'b', sans: ['d4', 'c6', 'Bf4', 'd5', 'e3'], evals: [] }, { id: 't2', me: 'b', sans: ['d4', 'c6', 'Bf4', 'd5', 'Nf3'], evals: [] }, { id: 't3', me: 'b', sans: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Bd3', 'Qxd4'], evals: [] }); repGames = null; rep.view = 'review'; render(); });
  // (the proposed line given, as the engine would: 2...d5 3.e3 Bf5)
  // (the background check of your games' replies done first: each one is graded now)
  // (2.Bf4: met in your games, answered well each time, neither the engine's best nor the most played: not proposed by
  // the beta's rule; then shown anyway, as the live site's rule would, for the steps below)
  const stub = async n => { await p.waitForFunction(() => !repChkLeft(), null, { timeout: 300000 }); return p.evaluate(n => { const x = Object.values(repGameStats().gaps).find(g => g.san === 'Bf4'); window.__bf4Hidden = window.__bf4Hidden ?? (repLoad().chk[x.id] && repLoad().chk[x.id].show === false); repLoad().chk[x.id] = Object.assign({}, repLoad().chk[x.id], { show: true }); repStore.prop[x.id] = { line: ['d4', 'c6', 'Bf4', 'd5', 'e3', 'Bf5'], auto: false }; render(); return x.id; }, n); };
  check('the list searches nothing (a line is searched when opened)', await p.evaluate(() => Object.keys(repStore.prop).length === 0), null);
  const id = await stub();
  check('a reply met and answered well, neither the engine\'s best nor the most played: not proposed', await p.evaluate(() => window.__bf4Hidden === true), null);
  const r0 = await p.evaluate(() => { const row = document.querySelector('.layer:not(.ghost) [data-rline]') || document.querySelector('[data-rline]'); const h = row && row.closest('.rep-lines').previousElementSibling; const hs = [...document.querySelectorAll('.rep-review h2, .rep-review h3')].map(e => e.textContent); return { colour: hs.includes('Black'), study: hs.includes('Caro-Kann') || hs.includes('Slav Defense'), text: row && row.textContent.replace(/\s+/g, ' ').trim(), head: h && h.textContent, lines: document.querySelectorAll('.rep-lines .rep-moves').length }; });
  check('Review: your lines by chapter, the London proposed under the setup it branches from', /\+ ?2\. Bf4 ?2 games/.test(r0.text) && /2 games/.test(r0.text) && /^Setup$/.test(r0.head) && r0.study && r0.colour && r0.lines > 10, r0);
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/rep-desk-review.png' });
  // any of your lines: a move in the tree opens the line there
  const see = await p.evaluate(() => { const row = [...document.querySelectorAll('.rep-view')].find(x => +x.querySelector('[data-ply]').dataset.ply > 3), b = row.querySelector('[data-ply]'), want = +b.dataset.ply - 1, first = b.textContent, prev = repViewLines[+row.dataset.vline].line[want - 1]; row.click();
    const r = { first, prev, view: rep.view, ply: rep.vw.ply, want, white: (document.querySelector('#repMv .rep-new') || {}).textContent, cur: (document.querySelector('#repMv .rep-cur') || {}).textContent, flip: boardFlipped(), title: document.querySelector('.title-row h1').textContent, prompt: (document.querySelector('.rep-top .prompt').textContent + document.querySelector('.rep-rows').textContent), btns: [...document.querySelectorAll('.xp-nav [aria-label]')].map(x => x.getAttribute('aria-label')).join('|'), bar: !!document.querySelector('.layer:not(.ghost) .xp-hbar, .xp-hbar') };
    document.getElementById('repSeeNext').click(); r.next = rep.vw.ply; document.getElementById('repSeeBack').click(); r.back = rep.view; return r; });
  check('a row of the tree: its line on the board where the row starts (its moves white), step on, back to Review', see.view === 'see' && see.ply === see.want && see.cur === see.prev && see.white === see.first && see.flip && see.next === see.want + 1 && see.back === 'review' && see.prompt === 'Caro-Kann Defense · Advance Variation' && see.btns === 'Analyze on Lichess|Explore|Comment and marks|Previous move|Next move' && see.bar, see);
  // the phone's back button: a line → Review → the drills
  await p.evaluate(() => [...document.querySelectorAll('.rep-view [data-ply]')].find(x => x.textContent === 'c6').click());
  const back = async () => { await p.evaluate(() => history.back()); await p.waitForTimeout(300); return p.evaluate(() => screen + ':' + rep.view); };
  const bk = [await back(), await back()];
  // their move first: played for you
  await p.evaluate(() => { rep.view = 'review'; render(); const row = [...document.querySelectorAll('.rep-view')].find(x => +x.querySelector('[data-ply]').dataset.ply > 3); window._w = +row.querySelector('[data-ply]').dataset.ply; row.click(); });
  await p.waitForTimeout(900);
  const au = await p.evaluate(() => ({ ply: rep.vw.ply, want: window._w }));
  await p.evaluate(() => { rep.view = 'train'; render(); });
  check('a row starting with their move: played for you', au.ply === au.want, au);
  // Edit: their other move a new line to add; one of yours changed only on Lichess; Skip out of the drills
  const edt = await p.evaluate(() => { rep.view = 'review'; render(); const n0 = repCounts().total;
    const row = [...document.querySelectorAll('.rep-view')].find(x => +x.querySelector('[data-ply]').dataset.ply > 3 && x.nextElementSibling && x.nextElementSibling.classList.contains('rep-view') && +getComputedStyle(x.nextElementSibling).getPropertyValue('--d') > +getComputedStyle(x).getPropertyValue('--d')), v = repViewLines[+row.dataset.vline]; row.click();
    rep.vw.ply = v.from; rep.vw.auto = false; render(); document.getElementById('repSeeEdit').click();
    const st = () => ({ title: document.querySelector('.title-row h1').textContent, add: (document.getElementById('repAddLine') || document.getElementById('repSaveLine') || { disabled: true }).disabled, save: !!document.getElementById('repSaveLine'), chips: [...document.querySelectorAll('.title-row .title-chip, .title-row #repSkipLine')].map(x => (x.getAttribute('aria-label') || x.textContent) + (x.disabled ? '(off)' : '')).join('|'), prompt: (document.querySelector('.rep-top .prompt').textContent + document.querySelector('.rep-rows').textContent) });
    const r = { open: st() };
    const other = (sans, i) => { const g = new Chess(); sans.slice(0, i).forEach(m => g.move(m)); return g.moves().find(m => m !== sans[i]); };
    rep.lv.pr.line = v.line.slice(0, v.from).concat(other(v.line, v.from)); render(); r.theirs = st();
    rep.lv.pr.line = v.line.slice(0, v.from + 1).concat(other(v.line, v.from + 1)); render(); r.mine = st();
    document.getElementById('repEdCancel').click(); document.getElementById('repSkipLine').click(); r.stay = rep.view; r.chips = [...document.querySelectorAll('.title-row .title-chip, .title-row #repSkipLine')].map(x => x.getAttribute('aria-label') || x.textContent).join('|'); rep.view = 'review'; render(); r.n0 = n0; r.n1 = repCounts().total; r.tag = document.querySelectorAll('.rep-view.rep-skipped').length;
    const row2 = [...document.querySelectorAll('.rep-view')].find(x => repViewLines[+x.dataset.vline].p === v.p); row2.click(); document.getElementById('repSeeEdit').click(); r.unskip = document.getElementById('repSkipLine').textContent;
    document.getElementById('repSkipLine').click(); r.n2 = repCounts().total; return r; });
  check('Edit: their other move to add, another of yours to add as an alternative, Skip that line alone out of the drills (not its branches) and back', edt.open.title === 'Edit line' && edt.open.add && /^[^\n]+Extend, reduce or branch off this line\.$/.test(edt.open.prompt) && edt.open.chips === 'Skip' && !edt.theirs.add && /[a-z)]The initial line ended at ([+−-][0-9.]+|…)\.\d/.test(edt.theirs.prompt) && !edt.mine.add && /[a-z)]The initial line ended at ([+−-][0-9.]+|…)\.\d/.test(edt.mine.prompt) && edt.n1 < edt.n0 && edt.tag === 1 && edt.stay === 'line' && /^(Remove\|)?Unskip$/.test(edt.chips) && edt.unskip === 'Unskip' && edt.n2 === edt.n0, edt);
  // Edit: a move of the line's own cut, Save (out of your study); Cancel puts the line back as it was
  const sv = await p.evaluate(() => { rep.view = 'review'; render(); const r = {};
    const ext = l => repChunks(l.c).some(ch => ch.sans.length > l.line.length && ch.sans.slice(0, l.line.length).join(' ') === l.line.join(' '));
    const row = [...document.querySelectorAll('.rep-view')].find(x => { const l = repViewLines[+x.dataset.vline]; return l.leaf && l.line.length - l.from >= 2 && !ext(l); }), v = repViewLines[+row.dataset.vline];
    row.click(); rep.vw.auto = false; rep.vw.ply = v.line.length; render(); document.getElementById('repSeeEdit').click();
    document.getElementById('repCut').click(); r.cut = [...document.querySelectorAll('.title-row .title-chip, .title-row #repSkipLine')].map(x => (x.getAttribute('aria-label') || x.textContent) + (x.disabled ? '(off)' : '')).join('|'); r.cutP = (document.querySelector('.rep-top .prompt').textContent + document.querySelector('.rep-rows').textContent);
    document.getElementById('repEdCancel').click(); r.back = rep.lv.pr.line.length === v.line.length;
    rep.lv.ply = v.from + 1; render(); r.floor = !document.getElementById('repCut').disabled; rep.lv.ply = v.from; render(); r.shared = document.getElementById('repCut').disabled;
    rep.lv.ply = v.line.length; render(); document.getElementById('repCut').click(); document.getElementById('repSaveLine').click();
    const g = new Chess(); v.line.slice(0, -1).forEach(m => g.move(m)); r.gone = !repMoves(v.c, repKey(g.fen())).some(m => m[0] === v.line[v.line.length - 1]); r.view = rep.view; r.len = rep.vw && rep.vw.line.length;
    repStore.rm = []; repSave(); repDataVer++; delete repIdx[v.c]; delete repChunkIdx[v.c]; r.want = v.line.length - 1; return r; });
  check('Edit: cut a move of the line\'s own, Save (out of your study, back on your line); Cancel as it was; shared moves not cut', sv.cut === 'Cancel|Save' && /[a-z)]The initial line ended at ([+−-][0-9.]+|…)\.\d/.test(sv.cutP) && sv.back && sv.floor && sv.shared && sv.gone && sv.view === 'see' && sv.len === sv.want, sv);
  // Remove: on a line with nothing branching from it, its own moves out of your study (asked once)
  const rm = await p.evaluate(() => { rep.view = 'review'; render();
    const leafRow = [...document.querySelectorAll('.rep-view')].find(x => repViewLines[+x.dataset.vline].leaf && repViewLines[+x.dataset.vline].from > 3), v = repViewLines[+leafRow.dataset.vline];
    const notLeaf = [...document.querySelectorAll('.rep-view')].find(x => !repViewLines[+x.dataset.vline].leaf); notLeaf.click(); document.getElementById('repSeeEdit').click(); const none0 = !document.getElementById('repRmLine'); document.getElementById('repSkipLine').click(); const off = document.getElementById('repRmLine'); off.click(); const none = none0 && off.classList.contains('rep-off') && rep.view === 'line' && /remove or skip them first/.test((document.querySelector('.rep-why') || {}).textContent); document.getElementById('repSkipLine').click();
    rep.view = 'review'; render(); [...document.querySelectorAll('.rep-view')].find(x => repViewLines[+x.dataset.vline].p === v.p && repViewLines[+x.dataset.vline].leaf).click(); document.getElementById('repSeeEdit').click(); const before = [...document.querySelectorAll('.title-row .title-chip, .title-row #repSkipLine')].map(x => x.getAttribute('aria-label') || x.textContent).join('|');
    document.getElementById('repSkipLine').click(); const after = [...document.querySelectorAll('.title-row .title-chip, .title-row #repSkipLine')].map(x => x.getAttribute('aria-label') || x.textContent).join('|');
    document.getElementById('repRmLine').click(); const ask = document.getElementById('repRmLine').textContent; document.getElementById('repRmLine').click();
    const g = new Chess(); v.line.slice(0, v.from).forEach(m => g.move(m)); const k = repKey(g.fen());
    const r = { before, after, none, ask, view: rep.view, gone: !repMoves(v.c, k).some(m => m[0] === v.line[v.from]), row: repViewLines.some(x => x.p === v.p) };
    repStore.rm = []; repSave(); render(); r.back = repViewLines.some(x => x.p === v.p); return r; });
  check('Remove: once skipped, in place of Add, only on a line with nothing after it (else off, saying why), asked once, its moves out of your study', rm.before === 'Skip' && rm.after === 'Remove|Unskip' && rm.none && rm.ask === 'Confirm' && rm.view === 'review' && rm.gone && !rm.row && rm.back, rm);
  // Remove, lines going on from it: once they're all skipped, it goes with them
  const rk = await p.evaluate(() => { rep.c = 'b'; rep.view = 'review'; render(); const r = {};
    const row = [...document.querySelectorAll('.rep-view')].find(x => { const l = repViewLines[+x.dataset.vline]; return !l.leaf && l.from > 2; }); const v = repViewLines[+row.dataset.vline];
    row.click(); rep.vw.auto = false; document.getElementById('repSeeEdit').click(); document.getElementById('repSkipLine').click();
    const kids = (() => { const all = repChunks('b'), o = v.line, ends = all.filter(x => !all.some(y => y !== x && y.sans.length > x.sans.length && x.sans.every((m, i) => y.sans[i] === m)));
      return ends.filter(e => { if(e.key === o.join(' ')) return false; let i = 0; while(i < e.sans.length && i < o.length && e.sans[i] === o[i]) i++; return i > v.from; }); })();
    r.kids = kids.length; r.off = document.getElementById('repRmLine').classList.contains('rep-off');
    const st = repLoad(); for(const e of kids) st.skipL.push({ c: 'b', p: e.key }); repSave(); render(); r.on = !document.getElementById('repRmLine').classList.contains('rep-off');
    document.getElementById('repRmLine').click(); document.getElementById('repRmLine').click();
    const g = new Chess(); v.line.slice(0, v.from).forEach(m => g.move(m)); r.gone = !repMoves('b', repKey(g.fen())).some(m => m[0] === v.line[v.from]) && !repChunks('b').some(c => kids.some(e => c.key === e.key));
    st.rm = []; st.skipL = []; repSave(); repDataVer++; delete repIdx.b; delete repChunkIdx.b; repGames = null; return r; });
  check('Remove a line others go on from: off until they\'re all skipped, then it goes with them', rk.kids > 0 && rk.off && rk.on && rk.gone, rk);
  // your study's moves to avoid: an error, a proposal (Add: yours, an alternative); a good one, an alternative already
  const alt = await p.evaluate(() => { const st = repLoad(), r = {};
    const at = Object.entries(REPERTOIRE.b.n).find(([k, l]) => l.some(m => m[1] === 2)), k = at[0], san = at[1].find(m => m[1] === 2)[0], id = 'b|' + k + '|' + san;
    rep.c = 'b'; rep.view = 'review'; render();
    const row = document.querySelector(`[data-rline="v|${id}"]`); r.row = !!row && !/Mistake/.test(row.textContent);
    row.click(); r.top = document.querySelector('.pos-title').textContent; r.prompt = (document.querySelector('.rep-top .prompt').textContent + document.querySelector('.rep-rows').textContent); r.add = !!document.getElementById('repAddLine');
    document.getElementById('repAddLine').click(); r.alt = repMoves('b', k).find(m => m[0] === san)[1] === 1 && !document.querySelector(`[data-rline="v|${id}"]`);
    r.chunk = repChunks('b').some(ch => { const g = new Chess(); return ch.sans.some(m => { const kk = repKey(g.fen()); g.move(m); return kk === k && m === san; }); });
    delete st.alt[id]; st.vg[id] = { label: 'Good', info: { cp: 20 }, v: 2 }; repSave(); repDataVer++; delete repIdx.b; delete repChunkIdx.b;
    r.good = repMoves('b', k).find(m => m[0] === san)[1] === 1 && !repVars().some(x => x.id === 'v|' + id);
    st.vg[id] = { label: 'Ok', info: { cp: -60 }, v: 2 }; repSave(); repDataVer++; delete repIdx.b; delete repChunkIdx.b;
    r.ok = repMoves('b', k).find(m => m[0] === san)[1] === 2 && repVars().some(x => x.id === 'v|' + id); render(); const rw = document.querySelector(`[data-rline="v|${id}"]`); r.okRow = !!rw && !/Ok|Mistake/.test(rw.textContent);
    st.vg[id] = { label: 'Mistake', info: { cp: -90 }, v: 2 }; repSave(); repDataVer++; delete repIdx.b; delete repChunkIdx.b; return r; });
  check("a move to avoid graded an error: a proposal to add as yours (Ok too); graded Best or Good: yours already", alt.row && /Into /.test(alt.top) && /^(.+ instead of .+: keep both|Keep .+)\?Study move: \S+ \(Mistake [^)]*\)\.Repertoire move: [^T]*$/.test(alt.prompt) && alt.add && alt.alt && alt.chunk && alt.good && alt.ok && alt.okRow, alt);
  // a proposal off your openings: named (Lichess's list), under its own heading; added: a chapter of its own
  const op = await p.evaluate(() => { const r = {}, pre = ['e4', 'e5', 'Nf3', 'Nc6'], g = new Chess(); pre.forEach(m => g.move(m)); const k = repKey(g.fen());
    r.name = openingOf(pre.concat('Nc3'), true); r.trans = repPropPlace({ c: 'w', k: (() => { const g = new Chess(); ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'd6'].forEach(m => g.move(m)); return repKey(g.fen()); })(), sans: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'd6', 'Bb5'] }).i >= 0; r.scotch = repPropPlace({ c: 'w', k, sans: pre.concat('d4') }).i === REPERTOIRE.w.ch.findIndex(c => /^Scotch/.test(c));
    const x = { id: 'd|w|' + k + '|Nc3', kind: 'dev', c: 'w', k, san: 'Nc3', sans: pre.concat('Nc3'), main: 'd4', replies: {}, n: 2 };
    r.place = JSON.stringify(repPropPlace(x));
    const gs = repGameStats(); gs.dm[x.id] = x; const st = repLoad(); st.chk[x.id] = { n: 2, v: REP_CHK_V, pct: 9, show: true, label: 'Good', info: { cp: 20 } }; repSave();
    rep.c = 'w'; rep.view = 'review'; render();
    const hs = [...document.querySelectorAll('.rep-hs')].map(h => h.textContent); r.head = hs.includes('Three Knights Opening'); const row = document.querySelector(`[data-rline="${x.id}"]`); r.row = row && row.textContent.replace(/\s+/g, ' ');
    row.click(); r.top = document.querySelector('.pos-title').textContent; r.cmp = (document.querySelector('.rep-top .prompt').textContent + document.querySelector('.rep-rows').textContent); rep.lv.ply = 5; render(); document.getElementById('repAddLine').click();
    { const g4 = new Chess(); ['e4', 'e5', 'Nf3'].forEach(m => g4.move(m)); const row = repMoves('w', repKey(g4.fen())).find(m => m[0] === 'Nc6'); r.own = !!row && !repSameStudy('w', row, 'Three Knights Opening') && repSameStudy('w', row, REPERTOIRE.w.ch[row[3]]); }
    r.ch = REPERTOIRE.w.ch.includes('Three Knights Opening') && repChunks('w').some(ch => ch.ch === 'Three Knights Opening' && ch.sans.join(' ') === 'e4 e5 Nf3 Nc6 Nc3');
    st.add = st.add.filter(a => a.san !== 'Nc3'); st.newCh = []; st.lines = st.lines.filter(l => !l.line.includes('Nc3')); delete gs.dm[x.id]; REPERTOIRE.w.ch = REPERTOIRE.w.ch.filter(c => c !== 'Three Knights Opening'); repSave(); repDataVer++; delete repIdx.w; delete repChunkIdx.w; repGames = null; return r; });
  check('off your openings: named by its move order (a transposition stays), under its own heading, added in a chapter of its own', op.name === 'Three Knights Opening' && op.trans && op.scotch && /"i":-1,"name":"Three Knights Opening"/.test(op.place) && op.head && /1\. e4 e5 2\. Nf3 Nc6 3\. Nc3/.test(op.row) && /^Three Knights Opening/.test(op.top) && /^3\. Nc3 instead of 3\. d4: keep both\?Game move: Nc3 \(Good [^)]*· 2 games\)\.Repertoire move: d4 [^T]*$/.test(op.cmp) && op.ch && op.own, op);
  // a proposal reached by another move order: under your line's own node of that position
  const tp = await p.evaluate(() => { const line = ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3'], alt = ['e4', 'c6', 'Nc3', 'd5', 'd4', 'dxe4', 'Nxe4', 'Bf5', 'Ng3'];
    const g = new Chess(); alt.forEach(m => g.move(m)); const k = repKey(g.fen()); if(!(REPERTOIRE.b.n[k] || []).length) return { skip: true };
    const x = { id: 'd|b|' + k + '|Bg4', kind: 'dev', c: 'b', k, san: 'Bg4', sans: alt.concat('Bg4'), main: 'Bg6', replies: {}, n: 2 };
    const gs = repGameStats(); gs.dm[x.id] = x; repLoad().chk[x.id] = { n: 2, v: REP_CHK_V, pct: 3, show: true, label: 'Mistake', info: { cp: 90 } }; repSave();
    rep.c = 'b'; rep.view = 'review'; render();
    const row = document.querySelector(`[data-rline="${x.id}"]`), d = row && +getComputedStyle(row.closest('.rep-branch')).getPropertyValue('--d');
    const sib = [...document.querySelectorAll('.rep-view')].find(r => /Bg6/.test(r.textContent) && repViewLines[+r.dataset.vline].line.slice(0, 9).join(' ') === line.join(' ')), ds = sib && +getComputedStyle(sib).getPropertyValue('--d');
    delete gs.dm[x.id]; delete repLoad().chk[x.id]; repSave(); render(); return { d, ds, txt: sib && sib.textContent }; });
  check('a proposal reached by another move order: at the depth of your line there', tp.skip || (tp.d != null && tp.d === tp.ds), tp);
  // Edit: another move of yours at the same position, naming another opening: a line of its own, in that opening's chapter
  const ea = await p.evaluate(() => { rep.c = 'w'; rep.view = 'review'; render();
    const row = [...document.querySelectorAll('.rep-view')].find(x => repViewLines[+x.dataset.vline].line.slice(0, 5).join(' ') === 'e4 e5 Nf3 Nc6 d4'); if(!row) return { skip: true }; const v = repViewLines[+row.dataset.vline];
    row.click(); rep.vw.auto = false; rep.vw.ply = 4; render(); document.getElementById('repSeeEdit').click();
    rep.lv.pr.line = v.line.slice(0, 4).concat('Bc4'); rep.lv.ply = 5; render(); document.getElementById('repAddLine').click();
    const r = { chunk: repChunks('w').some(c => c.sans.join(' ') === 'e4 e5 Nf3 Nc6 Bc4' && c.ch === 'Italian Game'), row: [...document.querySelectorAll('.rep-view')].some(x => repViewLines[+x.dataset.vline].line.join(' ') === 'e4 e5 Nf3 Nc6 Bc4') };
    { const g0 = new Chess(); ['e4', 'e5', 'Nf3', 'Nc6'].forEach(m => g0.move(m)); const k0 = repKey(g0.fen()); REPERTOIRE.w.n[k0].push(['Bc4', 1, -1, REPERTOIRE.w.ch.indexOf('Italian Game')]); repDataVer++; delete repIdx.w; delete repChunkIdx.w; rep.view = 'review'; render(); }   // (synced: in your study and still among the added)
    { const it = [...document.querySelectorAll('.rep-view')].find(x => repViewLines[+x.dataset.vline].line.join(' ') === 'e4 e5 Nf3 Nc6 Bc4'); it.click(); rep.vw.auto = false; document.getElementById('repSeeEdit').click(); document.getElementById('repSkipLine').click();
      r.rmOn = !document.getElementById('repRmLine').classList.contains('rep-off'); document.getElementById('repRmLine').click(); document.getElementById('repRmLine').click();
      const g = new Chess(); ['e4', 'e5', 'Nf3', 'Nc6'].forEach(m => g.move(m)); const ms = repMoves('w', repKey(g.fen())).map(m => m[0]); r.rm = !ms.includes('Bc4') && ms.includes('d4') && !repLoad().add.some(a => a.san === 'Bc4') && repMoves('w', repKey(new Chess().fen())).some(m => m[0] === 'e4'); repLoad().rm = []; REPERTOIRE.w.n[repKey(g.fen())] = REPERTOIRE.w.n[repKey(g.fen())].filter(m => m[0] !== 'Bc4'); }
    const st = repLoad(); st.add = st.add.filter(a => a.san !== 'Bc4'); st.newCh = st.newCh.filter(c => c.name !== 'Italian Game'); st.lines = st.lines.filter(l => !l.line.includes('Bc4')); REPERTOIRE.w.ch = REPERTOIRE.w.ch.filter(c => c !== 'Italian Game'); repSave(); repDataVer++; delete repIdx.w; delete repChunkIdx.w; repGames = null; return r; });
  check('Edit: another move of yours where your line has one, naming another opening: its own line, in that chapter; removed, only its own moves', ea.skip || (ea.chunk && ea.row && ea.rmOn && ea.rm), ea);
  // Import, openings: families alphabetical, then variations in move order; a search; Add: the opening's moves as a new line
  const im = await p.evaluate(() => { rep.c = 'w'; rep.im = null; rep.view = 'review'; render(); const shipped = new Map(opPop); opPop.clear(); document.getElementById('repImport').click(); const r = {};   // (first without the numbers shipped: alphabetical, move order)
    const names = () => [...document.querySelectorAll('.rep-op-name')].map(x => x.firstChild.textContent);
    const f = names(), cat = openingCatalog(); r.fam = f.length === cat.root.list.length && f.every((n, i) => !i || f[i - 1].localeCompare(n) <= 0) && f.includes("King's Pawn Game") && !f.includes('Italian Game');
    // (the families nested by moves: the French and the King's Knight Opening under the King's Pawn Game; the Italian under the King's Knight Opening)
    rep.im.path = ["King's Pawn Game"]; render(); const fw = names(); rep.im.path = []; render();
    r.colours = !document.getElementById('repImColour') && fw.includes('French Defense') && fw.includes("King's Knight Opening") && cat.byName.get('Italian Game').up.name === "King's Knight Opening: Normal Variation" && cat.byName.get('Italian Game: Classical Variation').up.name === 'Italian Game: Giuoco Piano';
    // (the most played first, once Lichess's numbers are in: here, made up)
    const was = lichessAuth; lichessAuth = { username: 'Taussane', token: 't' }; const ks = cat.root.list, made = new Map();
    ks.forEach((k, i) => { const key = k.pre.split(' ').slice(0, 4).join(' '), d = made.get(key) || {}; d[k.last] = (i * 7) % 50 + 1; made.set(key, d); });
    for(const [key, d] of made) opPop.set(key, d); render();
    const pop = names(), want = ks.map(k => [k.label, made.get(k.pre.split(' ').slice(0, 4).join(' '))[k.last]]).sort((a, b) => b[1] - a[1] || 0); r.pop = pop[0] === want[0][0] && pop.length === ks.length;
    for(const key of made.keys()) opPop.delete(key); lichessAuth = was; render();
    for(const [k, d] of shipped) opPop.set(k, d); render(); r.shipped = names()[0]; opPop.clear(); render();
    rep.im.path = ["King's Pawn Game", "King's Knight Opening", "King's Knight Opening: Normal Variation"]; render(); [...document.querySelectorAll('[data-go]')].find(b => b.dataset.go === 'Italian Game').click(); r.path = document.querySelector('.rep-op-path').textContent; r.goChip = !document.querySelector('.rep-op-row .title-chip:not(.rep-op-go)') && !!document.querySelector('.rep-op-go');
    const mv = [...document.querySelectorAll('.rep-op-mv')].map(x => x.textContent.split(' ').filter(t => !/\./.test(t)).length); r.order = mv.every((n, i) => !i || mv[i - 1] <= n);
    const q = document.getElementById('repOpQ'); q.value = 'pianissimo canal'; q.oninput(); r.hits = names();
    document.querySelector('[data-add]').click(); r.view = rep.view; r.top = document.querySelector('.pos-title').textContent; r.chips = [...document.querySelectorAll('.title-row .title-chip, .title-row #repSkipLine')].map(x => x.getAttribute('aria-label') || x.textContent).join('|');
    r.h1 = document.querySelector('.title-row h1').textContent; r.xp = !document.getElementById('repLineXp');
    document.getElementById('repLineFlip').click(); r.flipB = rep.lv.op.c === 'b' && repFlip() && rep.lv.id === 'o|b|' + rep.lv.op.name && repLoad().prop[rep.lv.id].line.length === 11;
    document.getElementById('repLineFlip').click(); r.flipW = rep.lv.op.c === 'w' && !repFlip() && !repLoad().prop['o|b|' + rep.lv.op.name];
    document.getElementById('repAddLine').click(); if(document.getElementById('raOne')) document.getElementById('raOne').click();   // (the beta: this line alone)
    const st = repLoad(), l = st.lines[st.lines.length - 1];
    r.added = rep.view === 'import' && l && l.src === 'open' && l.line.join(' ') === 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 Nc3 d6 Bg5' && repChunks('w').some(c => c.sans.join(' ') === l.line.join(' ') && c.ch === 'Italian Game');
    st.add = st.add.filter(a => !['Bc4', 'Bc5', 'd3', 'Nf6', 'Nc3', 'd6', 'Bg5'].includes(a.san) || a.c !== 'w'); st.lines.pop(); st.newCh = st.newCh.filter(c => c.name !== 'Italian Game'); REPERTOIRE.w.ch = REPERTOIRE.w.ch.filter(c => c !== 'Italian Game'); repSave(); repDataVer++; delete repIdx.w; delete repChunkIdx.w; repGames = null; rep.im = null; return r; });
  check('Import, openings: families (no colour to pick; alphabetical; the most played first once known), variations in move order, search, Add as a new line in its chapter', im.fam && im.colours && im.pop && im.path === "Openings › King's Pawn Game › King's Knight Opening › Normal Variation › Italian Game" && im.order && im.hits.length === 1 && /Canal Variation/.test(im.hits[0]) && im.view === 'line' && /^Italian Game · Giuoco Pianissimo, Canal Variation.*Into (Italian Game|a new chapter: Italian Game)$/.test(im.top) && im.goChip && im.chips === 'Add' && im.added, im);
  check("A line from Import: titled New line, the flip button (not Explore) taking it to the other side and back", im.h1 === 'New line' && im.xp && im.flipB && im.flipW, [im.h1, im.xp, im.flipB, im.flipW]);
  check('Import, openings: by the popularity shipped with the app, signed in or not', im.shipped === "King's Pawn Game", im.shipped);
  await p.evaluate(() => { for(const [k, d] of Object.entries(OPENINGS_POP)) opPop.set(k, d); });
  // the phone's back button from an opening's line: Import, then Review
  await p.evaluate(() => { rep.c = 'w'; rep.view = 'review'; render(); }); await p.waitForTimeout(600);   // (the page's own steps back, done)
  await p.evaluate(() => { document.getElementById('repImport').click(); const q = document.getElementById('repOpQ'); q.value = 'canal'; q.oninput(); document.querySelector('[data-add]').click(); }); await p.waitForTimeout(300);
  const ib = []; for(let i = 0; i < 2; i++){ await p.evaluate(() => history.back()); await p.waitForTimeout(300); ib.push(await p.evaluate(() => rep.view + (rep.im && rep.im.q ? '+search' : ''))); }
  await p.evaluate(() => { rep.im = null; rep.view = 'review'; render(); });
  check("the back button from an opening's line: Import, then Review", ib.join(' ') === 'import+search review', ib);
  // (a study's example, skipped: Remove, then Confirm: out of your repertoire and its chapter)
  const rv = await p.evaluate(async () => { const x = repOffers().find(o => o.kind === 'var'); if (!x) return 'no example offered';
    const st = repLoad(), was = [st.study, lichessAuth, window.fetch], pushed = []; st.study = 'abcdefgh'; lichessAuth = { username: 'me', studyToken: 's' };
    window.fetch = async (u, o) => { if (/moves/.test(String(u))) pushed.push(String(u)); return { ok: true, status: 200, text: async () => '{}' }; };
    const san = x.san.replace(/[+#]/g, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), inPgn = () => REPERTOIRE[x.c].ch.some((n, i) => new RegExp('\\(\\d+\\.+ ' + san + '\\b').test(repChapterPgn(x.c, i) || ''));
    rep.c = x.c; rep.view = 'line'; rep.lv = { id: x.id, ply: x.sans.length }; render(); const out = [inPgn(), !document.getElementById('repRmVar')];
    document.getElementById('repSkipLine').click(); document.getElementById('repRmVar').click(); out.push(document.getElementById('repRmVar').textContent); document.getElementById('repRmVar').click();
    await new Promise(r => setTimeout(r, 300));
            out.push(!repMoves(x.c, x.k).some(m => m[0] === x.san), !repOffers().some(o => o.id === x.id), !inPgn(), rep.view);
    [st.study, lichessAuth, window.fetch] = was; st.rm = (st.rm || []).filter(r => !(r.k === x.k && r.san === x.san)); repSave(); render(); return out.join(' '); });
  check("a study's example skipped: Remove, Confirm, out of your repertoire and its Lichess chapter", rv === 'true true Confirm true true true review', rv);
  // (Import line: the opening's name follows the line as it goes on)
  const nm = await p.evaluate(async () => { const cat = openingCatalog(), name = 'Italian Game', sans = cat.best.get(name), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
    const op = { id: 'o|w|' + name, kind: 'open', c: 'w', name, sans: sans.slice(), k: repKey(g.fen()), san: sans[sans.length - 1], replies: {}, n: 0 };
    repLoad().prop[op.id] = { line: sans.slice(), auto: false }; rep.c = 'w'; rep.view = 'line'; rep.lv = { id: op.id, op, ply: sans.length }; render();
    const t = () => document.querySelector('.pos-title').firstChild.textContent, out = [t()];
    for (const m of ['Bc5', 'd3']) { repLoad().prop[op.id].line.push(m); rep.lv.ply++; render(); out.push(t()); }
    delete repLoad().prop[op.id]; rep.view = 'review'; render(); return out.join(' / '); });
  check("Import line: the opening's name follows the line", nm === 'Italian Game / Italian Game · Giuoco Piano / Italian Game · Giuoco Pianissimo', nm);
  // (a line screen's last move, an error: its badge on its square)
  const bd = await p.evaluate(() => { const name = 'Italian Game', sans = openingCatalog().best.get(name), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
    const op = { id: 'o|w|' + name, kind: 'open', c: 'w', name, sans: sans.slice(), k: repKey(g.fen()), san: sans[sans.length - 1], replies: {}, n: 0 };
    repLoad().prop[op.id] = { line: sans.concat('f6'), auto: false }; rep.c = 'w'; rep.view = 'line'; rep.lv = { id: op.id, op, ply: sans.length + 1 }; render();
    const before = new Chess(); sans.forEach(m => before.move(m)); const f = before.fen(), mv = before.move('f6');
    explorerEvals[f] = { status: 'done', ms: REVIEW_CAP_MS, data: { lines: [{ uci: 'g8f6', cp: -20, depth: 20 }] } };   // (Black to move: -0.2 for White; after f6, +3.3)
    explorerEvals[before.fen()] = { status: 'done', ms: REVIEW_CAP_MS, data: { lines: [{ uci: 'g1f3', cp: 330, depth: 20 }] } };   // (after f6, White to move: +3.3)
    document.querySelectorAll('.xpg-badge').forEach(x => x.remove()); repMoveBadge(f, mv); const b = document.querySelector('.board-outer .xpg-badge');
    const out = b ? b.textContent + ' ' + b.style.left + ' ' + b.style.top : 'none'; delete repLoad().prop[op.id]; delete explorerEvals[f]; delete explorerEvals[before.fen()]; rep.view = 'review'; render(); return out; });
  check("a line screen's last move, an error: its badge on its square (f6, White's side)", /^\?\?? 75% 25%$/.test(bd), bd);
  // (Import from your games: each game under the deepest opening two share, by colour, the most played first)
  const go = await p.evaluate(() => { const was = myGames.slice(), G = (me, x) => ({ id: Math.random() + '', me, sans: x.split(' '), evals: null });
    myGames.length = 0; myGames.push(G('w', 'd4 d5 c4 e6 Nc3 Nf6'), G('w', 'd4 d5 c4 e6 Nc3 Be7'), G('w', 'd4 Nf6 c4 g6'));
    const out = repGameOpenings().map(o => o.c + ':' + o.name + '=' + o.n).join(' | '); myGames.length = 0; was.forEach(g => myGames.push(g)); return out; });
  check('Import from your games: each game under the deepest opening shared, the most played first', /^w:Queen's Gambit Declined[^=]*=2 \| w:[^=]*=1$/.test(go), go);
  // (a study's or PGN's chapters: All chapters unticks them all, then ticks them all)
  const all = await p.evaluate(() => { const was = rep.im, wa = lichessAuth, st = repLoad(), ws = st.study; lichessAuth = { username:'me', studyToken:'s' }; st.study = 'abcdefgh'; rep.im = { src:'pgn', path:[], q:'', sel:{ title:'2 chapters', ch:[{ name:'A', col:'w', lines:1 }, { name:'B', col:'b', lines:2 }], on:new Set([0, 1]) } }; rep.view = 'import'; render();
    const out = [document.getElementById('repImAll').classList.contains('on')]; document.getElementById('repImAll').click(); out.push(rep.im.sel.on.size, document.getElementById('repImGo').disabled);
    document.getElementById('repImAll').click(); out.push(rep.im.sel.on.size, document.getElementById('repImAll').classList.contains('on')); document.querySelector('[data-src="study"]').click(); out.push(rep.im.sel === null && !document.getElementById('repImAll')); rep.im = was; lichessAuth = wa; st.study = ws; rep.view = 'review'; render(); return out; });
  check('All chapters: unticks them all, then ticks them all', all.join(' ') === 'true 0 true 2 true true', all);   // (and another tab: its own page, not these chapters)
  // (and from a line opened a few levels down: each level back up, then Review)
  await p.evaluate(() => { rep.c = 'w'; rep.view = 'review'; render(); }); await p.waitForTimeout(600);
  await p.evaluate(() => document.getElementById('repImport').click()); await p.waitForTimeout(200);
  for (const l of ["King's Pawn Game", "King's Knight Opening", "King's Knight Opening: Normal Variation"]) { await p.evaluate(l => [...document.querySelectorAll('.rep-op-go')].find(b => b.dataset.go === l).click(), l); await p.waitForTimeout(200); }
  await p.evaluate(() => [...document.querySelectorAll('.rep-op-main')].find(b => b.dataset.add === 'Italian Game').click()); await p.waitForTimeout(300);
  const lb = [await p.evaluate(() => rep.view)]; for (let i = 0; i < 5; i++) { await p.evaluate(() => history.back()); await p.waitForTimeout(300); lb.push(await p.evaluate(() => rep.view + (rep.view === 'import' ? rep.im.path.length : ''))); }
  await p.evaluate(() => { rep.im = null; rep.view = 'review'; render(); });
  check("the back button through Import's levels: the line, each level up, then Review", lb.join(' ') === 'line import3 import2 import1 import0 review', lb);
  // Import, a PGN or a Lichess study: chapters named (a study's "Study · Chapter", a PGN's after its opening), their
  // colour (its orientation, or its opening's), their lines; ticked, copied into your study
  const ip = await p.evaluate(async () => { const r = {};
    const pgn = '[Event "?"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 (3... Nf6 4. d3) 4. c3 *\n\n[Event "x"]\n[Orientation "black"]\n\n1. d4 Nf6 2. c4 e6 *';
    const ch = repImChapters(pgn, false, 'w'); r.pgn = ch.map(x => [x.name, x.col, x.lines].join('/'));
    const sp = '[Event "My Study: Ch1"]\n[StudyName "My Study"]\n[ChapterName "Ch1"]\n[Orientation "white"]\n\n1. e4 c5 *';
    r.study = repImChapters(sp, true, 'b').map(x => [x.name, x.col].join('/'));
    // (the import itself, Lichess answering here)
    const st = repLoad(), was = [st.study, lichessAuth, window.fetch], calls = []; st.study = 'abcdefgh'; lichessAuth = { username: 'me', token: 't', studyToken: 's' };
    window.fetch = async (u, o) => { calls.push([String(u), o && o.body ? Object.fromEntries(new URLSearchParams(o.body)) : null]); return { ok: true, status: 200, text: async () => '' }; };
    rep.view = 'import'; rep.im = { path: [], q: '', c: 'w', src: 'pgn', pgn }; render(); document.getElementById('repImRead').click(); r.ticked = document.querySelectorAll('[data-ch].on').length; r.go = document.getElementById('repImGo').textContent;
    await repImImport(); r.calls = calls.filter(c => /import-pgn/.test(c[0])).map(c => [c[1].name, c[1].orientation, /Bc4/.test(c[1].pgn) || /d4/.test(c[1].pgn)].join('/'));
    [st.study, lichessAuth, window.fetch] = was; repStudyNote = ''; rep.im = null; rep.view = 'review'; repSave(); render(); return r; });
  check('Import, PGN or study: chapters named and coloured, ticked ones copied into your study', ip.pgn.join(' ; ') === 'Italian Game · Classical Variation/w/2 ; Indian Defense · Normal Variation/b/1' && ip.study.join() === 'My Study · Ch1/w' && ip.ticked === 2 && ip.go === 'Import 2 chapters' && ip.calls.join(' ; ') === 'Italian Game · Classical Variation/white/true ; Indian Defense · Normal Variation/black/true', ip);
  // an imported chapter read back with your study: its other first move of yours one of your study's other moves (graded:
  // Best or Good yours, Ok or worse a proposal), its colour from its orientation
  const rb = await p.evaluate(() => { const own = REPERTOIRE.b.ch.map((n, i) => repChapterPgn('b', i)).filter(Boolean).map((t, i) => `[Event "x"]\n[ChapterName "${REPERTOIRE.b.ch[i].replace(': ', ' · ')}"]\n[Orientation "black"]\n\n` + t.replace(/^\[.*\]\s*$/gm, '').trim()).join('\n\n');
    const imp = '[Event "x"]\n[ChapterName "Sicilian Najdorf · English Attack"]\n[Orientation "black"]\n\n1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 *';
    const d = repFromStudy(pgnRead(own + '\n\n' + imp)), k = repKey((() => { const g = new Chess(); g.move('e4'); return g.fen(); })());
    const row = d.b.n[k].find(m => m[0] === 'c5'), main = d.b.n[k].find(m => m[1] === 1);
    return { c5: row && row[1], main: main && main[0], ch: d.b.ch.includes('Sicilian Najdorf: English Attack'), white: !d.w.ch.includes('Sicilian Najdorf: English Attack') }; });
  check('an imported chapter read back: its main line yours beside your other lines (1… c5 and 1… c6 both), its colour from its orientation', rb.c5 === 1 && rb.ch && rb.white, rb);   // (the beta's rule: a chapter's main line is yours, whatever another plays there)
  // a chapter the app made, past 10 lines: split by variation, one level under its name (each group of 2 lines or more),
  // the new chapter made first, then the lines taken out of this one
  const sp = await p.evaluate(async () => { const st = repLoad(), cat = openingCatalog(), was = [st.study, repPushChapter, repSyncStudy, st.add.slice(), st.newCh.slice(), REPERTOIRE.w.ch.slice()];
    st.study = 'abcdefgh'; const ci = repEnsureCh('w', 'Italian Game'), calls = [];
    const names = [...cat.best.keys()].filter(n => /^Italian Game: (Two Knights Defense|Evans Gambit)/.test(n)).sort().slice(0, 30);
    for(const n of names){ const g = new Chess(); let first = true; for(const m of cat.best.get(n)){ const k = repKey(g.fen()), side = g.turn(); g.move(m); if(!repMoves('w', k).some(a => a[0] === m)){ st.add.push({ c: 'w', k, san: m, flag: side === 'w' ? 1 : 0, ch: first ? ci : -1 }); first = false; } } }
    repSave(); repDataVer++; delete repIdx.w; delete repChunkIdx.w;
    const ends = repChunks('w').filter(x => x.ch === 'Italian Game').length;
    repPushChapter = async (c, i, o = {}) => { calls.push([o.newName || REPERTOIRE.w.ch[i], repChunks('w').filter(x => x.ch === REPERTOIRE.w.ch[i] && (!o.keep || o.keep(x))).length]); return true; }; repSyncStudy = async () => {};
    await repSplitCheck('w', ci);
    const r = { ends, calls: calls.map(c => c.join('=')), newCh: st.newCh.map(x => x.name) };
    [st.study, repPushChapter, repSyncStudy] = was; st.add = was[3]; st.newCh = was[4]; REPERTOIRE.w.ch = was[5]; repStudyNote = ''; repSave(); repDataVer++; delete repIdx.w; delete repChunkIdx.w; repGames = null; return r; });
  const spOk = sp.ends > 10 && sp.calls.length >= 2 && sp.calls.length % 2 === 0 && sp.calls.every((c, i) => i % 2 ? c.startsWith('Italian Game=') : /^Italian Game: [^:=]+=\d+$/.test(c) && +c.split('=')[1] >= 2) && sp.newCh.includes('Italian Game: Evans Gambit');   // (here Lichess doesn't answer: the lines stay, so the counts after the first split are as before)
  check('a chapter the app made, past 10 lines: split by variation into chapters of their own', spOk, sp);
  // the drills: another of your moves, this chapter's line not checked today: that line; otherwise tried again, no penalty
  const dr = await p.evaluate(() => { const st = repLoad(), r = {};
    const at = Object.entries(REPERTOIRE.b.n).find(([k, l]) => l.some(m => m[1] === 2)), k = at[0], san = at[1].find(m => m[1] === 2)[0], id = 'b|' + k + '|' + san;
    st.vg[id] = { label: 'Good', info: { cp: 20 }, v: 2 }; repSave(); repDataVer++; delete repIdx.b; delete repChunkIdx.b;
    const main = repMain('b', k)[0], ch = repDrillChunks('b').find(x => { const g = new Chess(); let hit = false; x.sans.forEach((m, i) => { if(repKey(g.fen()) === k && m === main && i >= x.start) hit = true; g.move(m); }); return hit; });
    const go = () => { rep.c = 'b'; rep.view = 'train'; rep.drill = null; repStart(); const d = rep.drill, i = (() => { const g = new Chess(); for(let i = 0; i < ch.sans.length; i++){ if(repKey(g.fen()) === k) return i; g.move(ch.sans[i]); } })();
      const g = new Chess(), fens = [g.fen()], moves = []; ch.sans.slice(0, i).forEach(m => { const mv = g.move(m); moves.push({ from: mv.from, to: mv.to }); fens.push(g.fen()); });
      Object.assign(d, { c: 'b', fens, sans: ch.sans.slice(0, i), moves, ch: ch.ch, chunk: ch, plan: ch.plan, end: ch.sans.length, wrong: null, done: false, tries: 0, marks: [] }); render(); return d; };
    let d = go(); repTry(new Chess(d.fens[d.fens.length - 1]).moves({ verbose: true }).find(m => m.san === san));
    r.switched = !d.wrong && d.chunk !== ch && d.sans[d.sans.length - 1] === san;
    const other = d.chunk; st.l['b|' + other.key] = [1, Date.now() + 864e5, 1, Date.now(), 0]; repSave();
    d = go(); repTry(new Chess(d.fens[d.fens.length - 1]).moves({ verbose: true }).find(m => m.san === san));
    r.retry = !!d.wrong && d.wrong.alt && d.tries === 0 && /another move is expected here: you've checked its line today/.test(d.msg);
    delete st.l['b|' + other.key]; st.vg[id] = { label: 'Mistake', info: { cp: -90 }, v: 2 }; repSave(); repDataVer++; delete repIdx.b; delete repChunkIdx.b; rep.drill = null; repStart(); render(); return r; });
  check('drills: another move of yours, its line in this chapter not checked today: that line; otherwise tried again, no penalty', dr.switched && dr.retry, dr);
  check('the back button: from a line to Review, then to the drills', bk[0] === 'repertoire:review' && bk[1] === 'repertoire:train', bk);
  await p.evaluate(() => { rep.view = 'review'; render(); });
  await p.click('[data-rline]');
  const l0 = await p.evaluate(() => ({ view: rep.view, h1: document.querySelector('.title-row h1').textContent, top: document.querySelector('.pos-title').textContent, ply: rep.lv.ply, cur: (document.querySelector('#repMv .rep-cur') || {}).textContent }));
  check('the line on the board: New answer, its opening, then the chapter it goes into, at their move', l0.view === 'line' && /Into [^\n]*· Setup$/.test(l0.top) && l0.h1 === 'New answer' && l0.ply === 3 && l0.cur === 'Bf4', l0);
  await p.click('#repNextMv'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowLeft');
  check('back and forth through it (buttons, arrow keys)', await p.evaluate(() => rep.lv.ply === 4), null);
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/rep-desk-line.png' });
  // your own move at their move: the line changed from there
  await p.evaluate(() => { rep.lv.ply = 3; render(); });
  const sq = s => p.evaluate(s => { const sqs = [...document.querySelectorAll('#board .sq')]; const f = 'abcdefgh'.indexOf(s[0]), r = +s[1]; sqs[boardFlipped() ? (r - 1) * 8 + (7 - f) : (8 - r) * 8 + f].click(); }, s);
  await sq('g8'); await sq('f6');
  const own = await p.evaluate(() => { const x = Object.values(repGameStats().gaps).find(g => g.san === 'Bf4'); return { line: repStore.prop[x.id].line.join(' '), ply: rep.lv.ply }; });
  check('your own move: the line from there is yours', own.line === 'd4 c6 Bf4 Nf6' && own.ply === 4, own);
  await p.click('#repCut');
  const cut = await p.evaluate(() => { const x = Object.values(repGameStats().gaps).find(g => g.san === 'Bf4'); return { line: repStore.prop[x.id].line.join(' '), ply: rep.lv.ply, off: document.getElementById('repCut').disabled }; });
  check('remove: a step back, the end of the line cleared (their move stays)', cut.line === 'd4 c6 Bf4' && cut.ply === 3 && cut.off, cut);
  await p.click('#repSkipLine');
  const sk0 = await p.evaluate(() => ({ view: rep.view, chips: [...document.querySelectorAll('.title-row .title-chip, .title-row #repSkipLine')].map(x => x.getAttribute('aria-label') || x.textContent).join('|') }));
  check('Skip a proposal: you stay on it, Add, Unskip', sk0.view === 'line' && sk0.chips === 'Add|Unskip', sk0);
  await p.evaluate(() => { rep.view = 'review'; render(); });
  const sk = await p.evaluate(() => { const x = Object.values(repGameStats().gaps).find(g => g.san === 'Bf4'), gone = !document.querySelector(`[data-rline="${CSS.escape(x.id)}"]`); rep.view = 'import'; rep.im = { path: [], q: '', src: 'games' }; render();
    const folded = !document.querySelector('[data-gskip]'); document.querySelector('[data-fold]').click();
    const t = document.querySelector('.rep-import').innerText; return { gone, inImport: folded && /As Black/.test(t) && /Skipped/.test(t) && !!document.querySelector('.rep-op-list [data-gskip]') }; });
  check('Skip: out of Repertoire, in Import › Games among the openings of its colour', sk.gone && sk.inImport, sk);
  await p.click('[data-gskip]');
  const us = await p.evaluate(() => { const add = !!document.getElementById('repAddLine'), noSkip = !document.getElementById('repSkipLine'), title = document.querySelector('.title-row h1').textContent; document.getElementById('repLineBack').click();
    const back = rep.view === 'import' && !!document.querySelector('[data-gskip]');
    const st = repLoad(), x = Object.values(repGameStats().gaps).find(g => g.san === 'Bf4'); st.skip = st.skip.filter(k => k.id !== x.id); repSave();   // (unskipped, for what follows: from Repertoire only)
    rep.view = 'review'; render(); const b = document.querySelector('[data-rline]'); return { add, noSkip, title, back, there: !!b && /2 games/.test(b.textContent) }; });
  check('Its line from Import: titled by its case (New answer), Add, no Skip; back there', us.add && us.noSkip && us.title === 'New answer' && us.back && us.there, us);
  await p.click('[data-rline]'); await p.click('#repSkipLine'); await p.evaluate(() => { rep.view = 'review'; render(); });
  await p.evaluate(() => { myGames.push({ id: 't4', me: 'b', sans: ['d4', 'c6', 'Bf4', 'Qb6'], evals: [] }); repGames = null; render(); });
  await stub();
  const r2 = await p.evaluate(() => { const b = document.querySelector('[data-rline]'); return b ? b.textContent + (b.classList.contains('rep-skipped') ? ' [skipped]' : '') : ''; });   // (back in Repertoire)
  check('more games against it: proposed again, with the new count', /3 games/.test(r2) && !/skipped/i.test(r2), r2);
  await p.click('[data-rline]'); await p.click('#repAddLine');
  const r1 = await p.evaluate(() => { const g = new Chess(); ['d4', 'c6', 'Bf4'].forEach(s => g.move(s)); const k = repKey(g.fen()); g.move('d5'); g.move('e3'); return { main: (repMain('b', k) || [])[0], main2: (repMain('b', repKey(g.fen())) || [])[0], line: repChunks('b').some(ch => ch.sans.join(' ') === 'd4 c6 Bf4 d5 e3 Bf5'), added: (() => { const row = [...document.querySelectorAll('.rep-lines .rep-view')].reverse().find(t => /^d4 c6 Bf4 d5 e3 Bf5/.test(repViewLines[+t.dataset.vline].p)); if(!row || row.querySelector('.rep-plus')) return false; row.click(); const src = /From your games/.test(document.querySelector('.pos-title').textContent); rep.view = 'review'; render(); return src; })(), tags: document.querySelectorAll('.rep-lines .rep-tag').length, copy: repStore.lines.some(l => l.line.join(' ') === 'd4 c6 Bf4 d5 e3 Bf5') }; });
  check('Add: the whole line in your repertoire, a line to drill, From your games', r1.main === 'd5' && r1.main2 === 'Bf5' && r1.line && r1.added && !r1.tags && r1.copy, r1);
  await p.close();
  // phone
  const ph = await open(b, { width: 412, height: 915 });
  await ph.evaluate(() => { rep.c = 'b'; repStart(); render(); });
  if (process.env.SHOTS) await ph.screenshot({ path: '/tmp/rep-phone.png' });
  const fit = await ph.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(), a = document.querySelector('.layer:not(.ghost) .actions-row').getBoundingClientRect(); return { board: Math.round(b.width), actionsBottom: Math.round(a.bottom), h: innerHeight }; });
  check('phone: board and buttons on screen', fit.actionsBottom <= fit.h, fit);
  await b.close(); server.kill();
  console.log(fail.length ? `${fail.length} FAILED: ${fail.join(' | ')}` : 'all passed'); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error(e); server.kill(); process.exit(1); });
