// tests/repertoire_build.js (node; needs playwright): an opening not worked out ahead (beta), on a phone, by taps; the
// engine's work stubbed (a few steps, then its lines), so the flow is what's checked, not the engine:
//  - the wizard's words; its last step: such an opening says its lines are worked out when added, no depths; its
//    cards not highlighted once tapped;
//  - Create: the ones worked out ahead added at once, straight to the trainer; the other shown there, with what
//    happens and its progress, and in Repertoire and Import › Openings while you go there; when done, its lines in,
//    a note, the card gone;
//  - Import › Openings, the Rapport-Jobava System, with e6: Add offers its common lines, one button (Solid), the
//    same wording; the same card, the same end.
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const PORT = 8772, ROOT = path.join(__dirname, '..');
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8');
const fail = [], check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ' — got ' + JSON.stringify(got))); if (!ok) fail.push(name); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 5'] })).newPage();
  p.on('pageerror', e => fail.push('page error ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto(`http://localhost:${PORT}/beta/`); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  await p.evaluate(async () => { repEngineTop = async () => [];
    // (the engine's work: steps you release one by one, then lines from the opening's moves)
    window.__go = 0; repStarterLines = async (c, sans, onStep) => { for (let i = 1; i <= 3; i++) { while (window.__go < i) await new Promise(r => setTimeout(r, 50)); onStep(i, i / 4); }
      while (window.__go < 4) await new Promise(r => setTimeout(r, 50)); const g = new Chess(); sans.forEach(m => g.move(m)); return g.moves().slice(0, 3).map(m => { const h = new Chess(g.fen()); h.move(m); return sans.concat([m, h.moves()[0]]); }); };   // (3 lines: any legal moves on)
    await repStartersLoad(); screen = 'repertoire'; rep = null; render(); });
  await p.waitForTimeout(500);
  const tap = async sel => { await p.waitForSelector(sel, { timeout: 30000 }); await p.tap(sel); await p.waitForTimeout(300); };
  const txt = () => p.evaluate(() => document.getElementById('app').innerText);
  const RJ = 'Rapport-Jobava System, with e6';
  // the wizard
  check('wizard: "Your repertoire can be completed later." alone', (await txt()).includes('Your repertoire can be completed later.') && !(await txt()).includes('opening by opening'), null);
  await tap('#wzMore');
  check('More as White: no note on Black\'s defences', !(await txt()).includes("White's own openings"), await txt());
  await p.fill('#wzQ', 'Rapport'); await p.waitForTimeout(300);
  await tap(`[data-wz="${RJ}"]`);
  await tap('#wzMore'); check('More as Black: no note on White\'s openings', !(await txt()).includes("Black's own defences"), null);
  await p.tap('#wzBack'); await p.waitForTimeout(300);
  await tap('[data-wz="Caro-Kann Defense"]'); await tap('#wzSkip');
  const t5 = await txt();
  check('last step: "How deep for each, you can change it later from Import."', t5.includes('How deep for each, you can change it later from Import.'), t5);
  const sum = await p.evaluate(() => [...document.querySelectorAll('.rep-wiz-sum')].map(c => [c.querySelector('.card-title').textContent, c.querySelectorAll('[data-wz-layer]').length, c.innerText.includes('With its common lines (takes a few minutes).')]));
  check('last step: the Rapport-Jobava, not worked out ahead, says so, no depths; the Caro-Kann its depths', JSON.stringify(sum) === JSON.stringify([[RJ, 0, true], ['Caro-Kann Defense', 3, false]]), sum);
  const panel = await p.evaluate(() => { const d = document.createElement('div'); d.style.background = 'var(--panel)'; document.body.appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; });
  const box = await (await p.$('.rep-wiz-sum .card-title')).boundingBox(); await p.touchscreen.tap(box.x + 5, box.y + 5); await p.waitForTimeout(500);
  const bg = await p.evaluate(() => getComputedStyle(document.querySelector('.rep-wiz-sum')).backgroundColor);
  check('last step: a card tapped, not highlighted', bg === panel, [bg, panel]);
  // Create
  await tap('#wzBuild'); await p.waitForTimeout(500);
  const c1 = await p.evaluate(() => [rep.view, repChunks('b').length > 0, repChunks('w').length, !!document.querySelector('.rep-builds, .rep-adding, .rep-prog')]);
  check('Create: the Caro-Kann in at once, to the trainer; nothing of the build on the drill screen', c1[0] === 'train' && c1[1] && c1[2] === 0 && !c1[3], c1);
  await p.evaluate(() => { window.__go = 2; }); await p.waitForTimeout(400);
  await tap('#repReview');
  const c2 = await p.evaluate(() => [[...document.querySelectorAll('.rep-hc, .rep-hs, .rep-adding p')].map(h => h.textContent).slice(0, 4), document.querySelector('.rep-adding .rep-prog') && document.querySelector('.rep-adding .rep-prog').getAttribute('aria-valuenow')]);
  await p.evaluate(() => repQueueBuild('b', ['d4', 'Nf6', 'c4', 'c5', 'd5', 'b5'], 'Benko Gambit')); await p.waitForTimeout(300);
  const wt = await p.evaluate(() => [...document.querySelectorAll('.rep-adding')].map(x => [x.innerText.trim(), !!x.querySelector('.rep-prog')]));
  check('Repertoire: the one being worked out with its bar, the one waiting "Its common lines next." without', JSON.stringify(wt) === JSON.stringify([['Adding its common lines…', true], ['Its common lines next.', false]]), wt);
  await p.evaluate(() => { repBuilds = repBuilds.filter(b => b.name !== 'Benko Gambit'); render(); });
  check('Repertoire meanwhile: where it\'ll sit (White, before the Caro-Kann as Black), its name, "Adding its common lines…", its progress', c2[0].join('|') === 'White|' + RJ + '|Adding its common lines…|Black' && +c2[1] > 0, c2);
  await tap('#repImport');
  check('Import › Openings meanwhile: the same card, in Your openings', await p.evaluate(rj => [...document.querySelectorAll('.rep-depth .card-title')].some(x => x.textContent === rj), RJ), null);
  await p.evaluate(() => { window.__go = 4; }); await p.waitForFunction(() => !repBuilds.length, null, { timeout: 10000 }); await p.waitForTimeout(300);
  const c3 = await p.evaluate(() => [repChunks('w').length, document.querySelectorAll('.rep-prog').length, Object.values(repLoad().sto).map(v => v.n)]);
  await p.evaluate(() => { rep.view = 'review'; render(); }); await p.waitForTimeout(300);
  const c4 = await p.evaluate(() => [...document.querySelectorAll('.rep-hc, .rep-hs')].map(h => h.textContent).slice(0, 3).concat([!!document.querySelector('.rep-adding')]));
  check('done: in Repertoire at the same spot, its lines there, no "Adding"', c4.join('|') === 'White|' + RJ + '|Black|false', c4);
  check('done: its lines in, the card gone, the opening in Your openings', c3[0] === 3 && c3[1] === 0 && c3[2].includes('Rapport-Jobava System, with e6'), c3);
  // (depths changed by the chips, Core, Advanced, back to Solid: each line in the chapter a Solid add gives it)
  await p.evaluate(() => { rep.view = 'import'; rep.im = { path: [], q: '', src: 'open' }; render(); });
  for (const d of [0, 2, 1]) { await tap(`[data-rep-depth="b|e4 c6|${d}"]`); await p.waitForTimeout(200); }
  const dc = await p.evaluate(() => { const L = repStarterLayer(repStarters['b|e4 c6'], 1), g = repGroupNames(L), want = L.map((l, i) => l.join(' ') + ' > ' + g[i]).sort();
    const got = repLoad().lines.filter(x => x.c === 'b' && (x.line.join(' ') + ' ').startsWith('e4 c6 ')).map(x => x.line.join(' ') + ' > ' + x.ch).sort(); return [want.filter(x => !got.includes(x)), got.filter(x => !want.includes(x))]; });
  check('depths Core, Advanced, back to Solid by the chips: each line in the chapter a Solid add gives it', !dc[0].length && !dc[1].length, dc);
  // Import › Openings: Add on the Rapport-Jobava System, with e6 (after Reset of White: its lines out)
  await p.evaluate(rj => { const sto = repLoad().sto; const k = Object.keys(sto).find(k => k.startsWith('w|')); if (k) repSetDepth(k, -1); window.__go = 0;
    const cat = openingCatalog(), sans = cat.best.get(rj), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
    const op = { id: 'o|w|' + rj, kind: 'open', c: 'w', name: rj, sans: sans.slice(), k: repKey(g.fen()), san: sans[sans.length - 1], replies: {}, n: 0 };
    rep.view = 'line'; rep.lv = { id: op.id, op, ply: sans.length, from: 'import' }; rep.im = { path: [], q: '', src: 'open' }; render(); }, RJ);
  await tap('#repAddLine');
  const m = await p.evaluate(() => { const d = document.getElementById('raModal'); return d && [!!document.getElementById('raOne'), !d.querySelector('.ra-h') && !d.querySelector('.ra-note'), [...d.querySelectorAll('[data-ra-layer]')].map(x => [x.querySelector('.ra-t').textContent, x.querySelector('.ra-d') && x.querySelector('.ra-d').textContent].join(' / '))]; });
  check('Add on the Rapport-Jobava, with e6: this line, or one button "With its common lines", "Takes a few minutes." below as Just this line\'s, no heading or note', m && m[0] && m[1] && m[2].join() === 'With its common lines / Takes a few minutes.', m);
  await p.screenshot({ path: '/home/claude/work/addchoice.png' });
  await tap('[data-ra-layer]');
  // (meanwhile, an opening worked out already (the Scotch) added from its line: in at once, not waiting behind it)
  await p.evaluate(() => { const sans = 'e4 e5 Nf3 Nc6 d4'.split(' '), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
    const op = { id: 'o|w|Scotch Game', kind: 'open', c: 'w', name: 'Scotch Game', sans, k: repKey(g.fen()), san: 'd4', replies: {}, n: 0 };
    rep.view = 'line'; rep.lv = { id: op.id, op, ply: sans.length, from: 'import' }; render(); });
  await tap('#repAddLine');
  const sm = await p.evaluate(() => [...document.querySelectorAll('#raModal [data-ra-layer]')].map(x => x.innerText.replace(/\s+/g, ' ')));
  check('Add on the Scotch (worked out ahead): the same one button, "Already worked out."', sm.join() === 'With its common lines Already worked out.', sm);
  await tap('[data-ra-layer="1"]');
  const q = await p.evaluate(() => [repBuilds.map(b => b.name), repChunks('w').filter(x => x.key.startsWith('e4 e5 Nf3 Nc6 d4')).length, repStarterCounts('w', 'e4 e5 Nf3 Nc6 d4'.split(' '))[1]]);
  check('meanwhile, the Scotch (worked out already) from its line: in at once, not waiting behind the Rapport-Jobava', q[0].join() === 'Rapport-Jobava System, with e6' && q[1] === q[2], q);
  await p.evaluate(() => { repSetDepth('w|e4 e5 Nf3 Nc6 d4', -1); });
  const a1 = await p.evaluate(() => [rep.view, document.querySelector('.rep-depth .rep-prog') ? 1 : 0, repBuilds.length && repBuilds[0].layer]);
  check('Add them: back to Import, the same card with its progress, Solid', a1[0] === 'import' && a1[1] === 1 && a1[2] === 1, a1);
  // (from deep in the list or a search: back to Your openings, the card on screen; one worked out already too)
  for (const im of ["{ path: ['Scotch Game'], q: '', src: 'open' }", "{ path: [], q: 'scotch', src: 'open', y: 900 }"]) {
    await p.evaluate(im => { const sans = 'e4 e5 Nf3 Nc6 d4'.split(' '), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
      const op = { id: 'o|w|Scotch Game', kind: 'open', c: 'w', name: 'Scotch Game', sans, k: repKey(g.fen()), san: 'd4', replies: {}, n: 0 };
      rep.im = eval('(' + im + ')'); rep.view = 'line'; rep.lv = { id: op.id, op, ply: sans.length, from: 'import' }; render(); }, im);
    await tap('#repAddLine'); await tap('[data-ra-layer="1"]'); await p.waitForTimeout(400);
    const yo = await p.evaluate(() => { const b = document.querySelector('[data-rep-drop="w|e4 e5 Nf3 Nc6 d4"]'), r = b && b.closest('.card').getBoundingClientRect(); return [rep.view, rep.im.path.length, rep.im.q, !!document.querySelector('.rep-depth-h'), r && r.top >= 0 && r.bottom <= innerHeight]; });
    check('Add, from ' + im + ': back to Your openings, its card on screen', yo[0] === 'import' && !yo[1] && !yo[2] && yo[3] && yo[4], yo);
    await p.evaluate(() => { repSetDepth('w|e4 e5 Nf3 Nc6 d4', -1); }); }
  // (Cancel, then Confirm: one waiting, out; the one being worked out, stopped; nothing of either added)
  await p.evaluate(() => { repQueueBuild('b', ['d4', 'Nf6', 'c4', 'c5', 'd5', 'b5'], 'Benko Gambit'); rep.view = 'import'; render(); }); await p.waitForTimeout(300);
  await tap('[data-rep-cancel="b|d4 Nf6 c4 c5 d5 b5"]');
  const k1 = await p.textContent('[data-rep-cancel="b|d4 Nf6 c4 c5 d5 b5"]');
  await tap('[data-rep-cancel="b|d4 Nf6 c4 c5 d5 b5"]');
  const k2 = await p.evaluate(() => repBuilds.map(b => b.name));
  check('Cancel on one waiting: Confirm, then out of the queue', k1 === 'Confirm' && k2.join() === 'Rapport-Jobava System, with e6', [k1, k2]);
  const rk = await p.evaluate(() => repBuilds[0].key);
  await tap(`[data-rep-cancel="${rk}"]`); await tap(`[data-rep-cancel="${rk}"]`);
  await p.evaluate(() => { window.__go = 3; }); await p.waitForFunction(() => !repBuilds.length, null, { timeout: 10000 }); await p.waitForTimeout(300);
  check('Cancel on the one being worked out (the Rapport-Jobava, White): stopped, none of its lines in, its card gone', await p.evaluate(() => [repChunks('w').length, document.querySelectorAll('.rep-builds, [data-rep-cancel]').length].join()) === '0,0', await p.evaluate(() => [repChunks('w').length]));
  // (again, to its end)
  await p.evaluate(rj => { window.__go = 0; const sans = openingCatalog().best.get(rj); repQueueBuild('w', sans, rj); }, RJ);
  await p.evaluate(() => { window.__go = 4; }); await p.waitForFunction(() => !repBuilds.length, null, { timeout: 10000 });
  check('done: its lines in, the same as from the wizard', await p.evaluate(() => repChunks('w').length) === 3, await p.evaluate(() => repChunks('w').map(x => x.key)));
  // (nothing in yet but an opening being added: the list of lines, with it; Back: home)
  await p.evaluate(() => { for (const k of Object.keys(repLoad().sto)) repSetDepth(k, -1); window.__go = 1; repQueueBuild('b', ['d4', 'Nf6', 'c4', 'c5', 'd5', 'b5'], 'Benko Gambit'); rep.view = 'train'; render(); });
  await p.waitForTimeout(400);
  const e1 = await p.evaluate(() => [rep.view, repChunks('w').map(x => x.key).concat(repChunks('b').map(x => x.key)), Object.keys(repLoad().sto), [...document.querySelectorAll('.rep-hc, .rep-hs, .rep-adding p')].map(h => h.textContent)]);
  check('nothing in yet: the list of lines, Black, Benko Gambit, "Adding its common lines…"', e1[0] === 'review' && e1[1].length === 0 && e1[3].join('|') === 'Black|Benko Gambit|Adding its common lines…', e1);
  await p.screenshot({ path: '/home/claude/work/adding.png' });
  await tap('#repBack'); check('Back from there: home', await p.evaluate(() => screen === 'home'), null);
  await p.evaluate(() => { window.__go = 4; }); await p.waitForFunction(() => !repBuilds.length, null, { timeout: 10000 });
  // (Reset while an opening is being worked out: stopped, none of its lines in after; one added after the Reset: worked out,
  // the only one running)
  await p.evaluate(() => { window.__go = 0; const b = 'e4 c6'.split(' '); repStarterNote('b', b, 'Caro-Kann Defense', 0); repAddLinesBulk('b', repStarterReady('b', b, 0), true); repQueueBuild('w', ['h4'], 'Kádas Opening'); screen = 'repertoire'; rep.view = 'review'; render(); });
  await p.waitForTimeout(200); await tap('#repReset'); await tap('#repReset');
  await p.evaluate(() => { repQueueBuild('w', ['f4'], 'Bird Opening'); }); await p.waitForTimeout(200);
  await p.evaluate(() => { window.__go = 4; }); await p.waitForFunction(() => !repBuilds.length, null, { timeout: 10000 }); await p.waitForTimeout(500);
  const rz = await p.evaluate(() => [repChunks('w').map(x => x.key.split(' ')[0]).filter((v, i, a) => a.indexOf(v) === i), Object.values(repLoad().sto).map(v => v.n)]);
  check('Reset while one is worked out: none of its lines after; the one added after it, in', rz[0].join() === 'f4' && rz[1].join() === 'Bird Opening', rz);
  await p.evaluate(() => { for (const k of Object.keys(repLoad().sto)) repSetDepth(k, -1); });
  // Reset with a Lichess study: done at once (the starter, nothing in); the study emptied meanwhile; what you add then
  // goes in after (the emptying held here until released)
  await p.evaluate(async () => {
    const fake = window.__fake = []; let n = 0; const id = () => ('c' + (n++)).padEnd(8, 'x'), body = t => t.replace(/^(\[[A-Za-z]+ "[^"]*"\]\s*\n)+/, '').trim();
    window.__hold = true; window.__log = [];
    const exp = () => fake.map(ch => `[Event "R: ${ch.name}"]\n[ChapterName "${ch.name}"]\n[ChapterURL "https://lichess.org/study/abcdefgh/${ch.id}"]\n[Orientation "${ch.o}"]\n\n${ch.body}`).join('\n\n\n');
    const of = window.fetch.bind(window); window.fetch = async (u, o) => { u = String(u); if (!/lichess/.test(u)) return of(u, o); const q = o && typeof o.body === 'string' ? Object.fromEntries(new URLSearchParams(o.body)) : o && o.body instanceof URLSearchParams ? Object.fromEntries(o.body) : null;
      if (/\/api\/study\/abcdefgh\.pgn/.test(u)) return { ok: true, status: 200, text: async () => exp() };
      if (/import-pgn/.test(u)) { window.__log.push('import ' + q.name); fake.push({ id: id(), name: q.name, o: q.orientation, body: body(q.pgn) }); return { ok: true, status: 200, text: async () => '{}' }; }
      if (o && o.method === 'DELETE') { while (window.__hold) await new Promise(r => setTimeout(r, 50)); const d = u.match(/abcdefgh\/(\w{8})$/), i = fake.findIndex(x => d && x.id === d[1]); window.__log.push('delete ' + (i >= 0 ? fake[i].name : '?')); if (i >= 0) fake.splice(i, 1); return { ok: i >= 0, status: i >= 0 ? 204 : 404, text: async () => '' }; }
      const m = u.match(/abcdefgh\/(\w{8})\/moves/); if (m) { const ch = fake.find(x => x.id === m[1]); if (!ch) return { ok: false, status: 404, text: async () => '' }; ch.body = body(q.pgn); return { ok: true, status: 200, text: async () => '{}' }; }
      return { ok: false, status: 404, text: async () => '' }; };
    const st = repLoad(); st.study = 'abcdefgh'; lichessAuth = { username: 'me', studyToken: 's' }; repSave();
    const b = ['e4', 'c6']; repStarterNote('b', b, 'Caro-Kann Defense', 0); repAddLinesBulk('b', repStarterReady('b', b, 0), true);
    for (let i = 0; i < 100 && window.__fake.length < 3; i++) await new Promise(r => setTimeout(r, 100));
    window.__log = []; screen = 'repertoire'; rep.view = 'review'; render(); });
  const before = await p.evaluate(() => window.__fake.length);
  await tap('#repReset'); await tap('#repReset');
  const r1 = await p.evaluate(() => [rep.view, repChunks('w').length + repChunks('b').length, !!document.querySelector('.rep-wiz-q'), window.__fake.length]);
  check('Reset (study linked): at once the starter, nothing in; the study still being emptied', r1[0] === 'wizard' && r1[1] === 0 && r1[2] && r1[3] >= before, [r1, before]);
  await tap('[data-wz="Scotch Game"]'); await tap('#wzSkip'); await tap('#wzSkip'); await tap('#wzBuild'); await p.waitForTimeout(800);
  const r2 = await p.evaluate(() => [rep.view, repChunks('w').length > 0, window.__log.filter(l => /^import/.test(l) && l !== 'import Empty')]);
  check('then the starter used meanwhile: its lines in here; nothing sent to the study before it\'s emptied', r2[0] === 'train' && r2[1] && !r2[2].length, r2);
  await p.evaluate(() => { window.__hold = false; }); await p.waitForFunction(() => !repResetting, null, { timeout: 10000 }); await p.waitForTimeout(1500);
  const r3 = await p.evaluate(() => [window.__fake.map(x => x.name), repLoad().study]);
  check('emptied: the old chapters gone, the Scotch\'s chapters in after, the study still linked', r3[1] === 'abcdefgh' && !r3[0].some(n => /Caro-Kann/.test(n)) && r3[0].some(n => /Scotch/.test(n)), r3);
  // (Edit, by taps from Repertoire: the opening's name where it's usually shown, above what it says; Explore's button
  // the board's flip, as on an opening's line in Import)
  await p.evaluate(() => { for (const k of Object.keys(repLoad().sto)) repSetDepth(k, -1); const b = 'e4 e5 Nf3 Nc6 d4'.split(' '); repStarterNote('w', b, 'Scotch Game', 1); repAddLinesBulk('w', repStarterReady('w', b, 1), true); screen = 'repertoire'; rep.c = 'w'; rep.view = 'review'; render(); });
  await p.waitForTimeout(300); await tap('.rep-view'); await tap('#repSeeEdit');
  const ed1 = await p.evaluate(() => [document.querySelector('h1').textContent, [...document.querySelectorAll('.rep-q')].map(e => e.closest('.xp-txt, .rep-txt, .exp-text') || e.parentElement.parentElement)[0].innerText, !!document.getElementById('repLineXp'), !!document.getElementById('repEdFlip'), boardFlipped()]);
  await p.screenshot({ path: '/home/claude/work/edit.png' }); await tap('#repEdFlip'); const fl = await p.evaluate(() => boardFlipped()), fl2 = await p.evaluate(() => [document.querySelector('h1').textContent, document.querySelector('.pos-title').innerText.split('\n')[1] || '', rep.lv.op && rep.lv.op.c]);
  await tap('#repLineFlip'); const fl3 = await p.evaluate(() => [document.querySelector('h1').textContent, boardFlipped()]);
  check('Edit: the opening\'s name above its text (at the start, "Starting position"); the flip button, not Explore; the board turned', ed1[0] === 'Edit line' && /^Starting position\s+Extend, reduce or branch off this line\./.test(ed1[1]) && !ed1[2] && ed1[3] && ed1[4] === false && fl === true, [ed1, fl]);
  check('Edit flipped: a new line for Black, its destination there; flipped again, back to Edit', fl2[0] === 'New line' && /^Into /.test(fl2[1]) && fl2[2] === 'b' && fl3[0] === 'Edit line' && fl3[1] === false, [fl2, fl3]);
  // (that line skipped (Skip, in Edit): Repertoire says how many are skipped)
  const n0 = await p.evaluate(() => repChunks('w').length);
  await tap('#repSkipLine'); await p.evaluate(() => { rep.view = 'review'; render(); }); await p.waitForTimeout(300);
  const sk = await p.textContent('.rep-pb .pos-title');
  check('a line skipped: Repertoire\'s "N chapters · N lines · 1 skipped"', new RegExp(`^\\d+ chapters · ${n0} lines · 1 skipped$`).test(sk.trim()), sk);
  // (the app's look: surfaces without outlines (only a selection's, the accent's); Repertoire: each opening a card, its
  // chapters inside, in gold)
  const grey = () => p.evaluate(() => [...document.querySelectorAll('#app *')].filter(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width && r.height && !e.matches('.board, .xp-hbar') && ['Top', 'Right', 'Bottom', 'Left'].every(k => parseFloat(s['border' + k + 'Width']) > 0 && s['border' + k + 'Color'] === 'rgb(46, 55, 66)'); }).map(e => e.tagName + '.' + e.className));
  const rv = await p.evaluate(() => [[...document.querySelectorAll('.rep-review > .rep-op')].map(c => [c.querySelector('h3').textContent, c.querySelectorAll('.rep-ch').length, getComputedStyle(c.querySelector('.rep-hch')).color]), document.querySelectorAll('.rep-review > h3, .rep-review > h4').length]);
  const g1 = await grey();
  await p.evaluate(() => { rep.view = 'import'; rep.im = { path: [], q: '', src: 'open' }; render(); }); await p.waitForTimeout(200); const g2 = await grey();
  check('Repertoire: each opening a card, its chapters inside in gold; no grey outlines there nor in Import', rv[0].length > 0 && rv[1] === 0 && rv[0].every(x => x[1] > 0 && x[2] === 'rgb(201, 162, 39)') && !g1.length && !g2.length, [rv, g1, g2]);
  // (a line of your own added by hand from the Scotch's moves (Just this line), then the Scotch removed: yours kept, whole)
  await p.evaluate(() => { const sans = 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 Nb5'.split(' '), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
    const op = { id: 'o|w|mine', kind: 'open', c: 'w', name: 'Scotch Game', sans, k: repKey(g.fen()), san: 'Nb5', replies: {}, n: 0 };
    rep.view = 'line'; rep.lv = { id: op.id, op, ply: sans.length, from: 'import' }; rep.im = { path: [], q: '', src: 'open' }; render(); });
  await tap('#repAddLine'); await tap('#raOne');
  await p.evaluate(() => { rep.view = 'import'; rep.im = { path: [], q: '', src: 'open' }; render(); }); await p.waitForTimeout(200);
  await tap('[data-rep-drop="w|e4 e5 Nf3 Nc6 d4"]'); await tap('[data-rep-drop="w|e4 e5 Nf3 Nc6 d4"]');
  const own = await p.evaluate(() => repChunks('w').map(x => x.key));
  check('the Scotch removed: your own line from its moves (Just this line) kept, whole, nothing else of it', own.join() === 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 Nb5', own);
  await p.evaluate(() => { const st = repLoad(); st.lines = st.lines.filter(x => x.c !== 'w'); const g = new Chess(); for (const m of 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 Nb5'.split(' ')) { repDropMove(st, 'w', repKey(g.fen()), m); g.move(m); } repSave(); repStore = null; repLoad();
    const s = 'e4 e5 Nf3 Nc6 d4'.split(' '); repStarterNote('w', s, 'Scotch Game', 1); repAddLinesBulk('w', repStarterReady('w', s, 1), true); rep.view = 'import'; render(); });
  // (a line tapped on a phone, then back to Repertoire: the line not left gold)
  await p.evaluate(() => { rep.view = 'review'; render(); }); await p.waitForTimeout(200);
  { const bb = await (await p.$('.rep-view')).boundingBox(); await p.touchscreen.tap(bb.x + 20, bb.y + bb.height / 2); await p.waitForTimeout(300); }
  await p.evaluate(() => { rep.view = 'review'; render(); }); await p.waitForTimeout(400);
  const lg = await p.evaluate(() => getComputedStyle(document.querySelector('.rep-view')).color);
  check('a line tapped, back in Repertoire: not left gold', lg !== 'rgb(201, 162, 39)', lg);
  // (everything removed, by Import's Remove: no chapters counted, the invitation; Start again: the wizard)
  await p.evaluate(() => { for (const k of Object.keys(repLoad().sto)) repSetDepth(k, -1); const b = 'e4 e5 Nf3 Nc6 d4'.split(' '); repStarterNote('w', b, 'Scotch Game', 1); repAddLinesBulk('w', repStarterReady('w', b, 1), true); screen = 'repertoire'; rep.view = 'import'; rep.im = { path: [], q: '', src: 'open' }; render(); });
  await p.waitForTimeout(300); await tap('[data-rep-drop="w|e4 e5 Nf3 Nc6 d4"]'); await tap('[data-rep-drop="w|e4 e5 Nf3 Nc6 d4"]');
  await tap('#repImBack');
  const em = await p.evaluate(() => [document.querySelector('.rep-pb .pos-title').textContent, (document.querySelector('.rep-empty') || {}).innerText]);
  check('all removed: no Reset, no study to open or create', await p.evaluate(() => !document.getElementById('repReset') && !document.querySelector('.lichess-btn, #repStudy')), null);
  check('all removed: "0 chapters · 0 lines", the invitation to start again or import', /^0 chapters · 0 lines/.test(em[0]) && /Start again/.test(em[1] || '') && /Import/.test(em[1] || ''), em);
  await tap('#repEmptyWiz'); check('Start again: the wizard', await p.evaluate(() => rep.view === 'wizard' && !!document.querySelector('.rep-wiz-q')), null);
  check('the wizard: no grey outlines (its badges filled)', !(await grey()).length, await grey());
  // (desktop: the wizard centred on every step, as Repertoire)
  const d = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  await d.route('**/*', r => { const u = r.request().url(); if (u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await d.goto(`http://localhost:${PORT}/beta/`); await d.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  await d.evaluate(async () => { await repStartersLoad(); screen = 'repertoire'; rep = null; render(); }); await d.waitForTimeout(400);
  const centre = () => d.evaluate(() => { const a = document.getElementById('app').getBoundingClientRect(), w = document.querySelector('.rep-wiz').getBoundingClientRect(); return Math.round((w.left + w.right) / 2 - (a.left + a.right) / 2); });
  const off = [await centre()]; await d.click('[data-wz="Scotch Game"]'); await d.waitForTimeout(300); off.push(await centre()); await d.click('[data-wz="Caro-Kann Defense"]'); await d.waitForTimeout(300); off.push(await centre()); await d.click('[data-wz="Slav Defense"]'); await d.waitForTimeout(300); off.push(await centre());
  check('desktop: the wizard centred on every step (offsets from the centre)', off.every(x => Math.abs(x) <= 2), off);
  // (desktop: a mouse over an opening's card, in Repertoire and in Your openings: not lit, nothing to tap there)
  await d.evaluate(() => { const s = 'e4 e5 Nf3 Nc6 d4'.split(' '); repStarterNote('w', s, 'Scotch Game', 1); repAddLinesBulk('w', repStarterReady('w', s, 1), true); rep.view = 'review'; render(); }); await d.waitForTimeout(300);
  const lit = async sel => { const bb = await (await d.$(sel)).boundingBox(); await d.mouse.move(bb.x + 20, bb.y + 12); await d.waitForTimeout(400); return d.evaluate(sel => { const c = document.querySelector(sel), s = getComputedStyle(c); return s.backgroundColor + ' ' + s.transform + ' ' + s.borderTopColor + ' ' + s.boxShadow.slice(0, 20); }, sel); };   // (its colour, lift, border, shadow: as when not hovered)
  const still = sel => d.evaluate(sel => { const s = getComputedStyle(document.querySelector(sel)); return s.backgroundColor + ' ' + s.transform + ' ' + s.borderTopColor + ' ' + s.boxShadow.slice(0, 20); }, sel);
  await d.mouse.move(5, 5); await d.waitForTimeout(300); const h1n = await still('.rep-review .rep-op');
  const h1 = await lit('.rep-review .rep-op'); await d.evaluate(() => { rep.view = 'import'; rep.im = { path: [], q: '', src: 'open' }; render(); }); await d.mouse.move(5, 5); await d.waitForTimeout(300); const h2n = await still('.rep-depth .card'); const h2 = await lit('.rep-depth .card');
  check('desktop: a mouse over an opening\'s card (Repertoire, Your openings): not lit (colour, lift, border, shadow)', [h1, h2].every(h => h.startsWith('rgb(27, 33, 41) none rgba(0, 0, 0, 0) ')) && h1 === h1n && h2 === h2n, [h1, h1n, h2, h2n]);
  await b.close(); server.kill();
  if (fail.length) { console.log('\n' + fail.map(f => 'FAIL ' + f).join('\n')); process.exit(1); }
  console.log('\nall passed');
})();
