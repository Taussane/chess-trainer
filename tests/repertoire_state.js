// tests/repertoire_state.js (node; needs playwright): what the Opening trainer and the master games keep (caches,
// checks, drafts, the drill shown, downloaded files) follows what it depends on, and survives a reload. One case each,
// in the form "change what it depends on, then look again" and "reload, then look again":
//  - a proposal's check (st.chk) made by older rules (repChkV) is made again;
//  - an opening picked from Import's lists opens on its own moves, not a line last played after it (st.prop);
//  - the drill shown (rep.drill), its line skipped or removed meanwhile: another line;
//  - proposals (repPopMemo): a line added is no longer proposed, at once and after a reload;
//  - Lichess's numbers (cst.pop): still there after a reload, an old one (over 30 days) dropped;
//  - the master games' review and evaluations: fetched at an address carrying the number of games.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const PORT = 8911, ROOT = path.join(__dirname, '..');
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8');
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 412, height: 915 } }), p = await ctx.newPage();
  const fetched = []; p.on('request', r => { if (/master-(pass|evals)\.json/.test(r.url())) fetched.push(r.url().replace(/^.*\//, '')); });
  p.on('pageerror', e => fail.push('page error: ' + e.message));
  await p.addInitScript(() => { try { localStorage.setItem('cst.repBuiltin', '1'); } catch (e) {} });
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  const open = async () => { await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => typeof repChunks === 'function' && REPERTOIRE && REPERTOIRE.w, null, { timeout: 60000 }); await p.evaluate(() => { repLoad(); screen = 'repertoire'; }); };
  await open();

  // a check by older rules
  const chk = await p.evaluate(() => { const st = repLoad(), x = { id: 'test|x', n: 2 }; st.chk[x.id] = { n: 2, show: false, v: repChkV() - 1 }; const old = repChkDue(st, x); st.chk[x.id].v = repChkV(); const now = repChkDue(st, x); delete st.chk[x.id]; return { old, now }; });
  check('a proposal checked by older rules is checked again, by the current ones not', chk.old === true && chk.now === false, chk);

  // an opening's draft
  const draft = await p.evaluate(async () => { const st = repLoad(); st.prop["o|w|King's Pawn Game"] = { line: 'e4 e5 Nf3 Nf6 d4 d5 dxe5 Nxe4'.split(' '), auto: false }; repSave();
    rep = { c: 'w', view: 'import', im: { src: 'open', path: [], q: "King's Pawn Game" } }; render(); await new Promise(r => setTimeout(r, 300));
    const btn = [...document.querySelectorAll('[data-add]')].find(e => e.dataset.add === "King's Pawn Game"); btn.click(); await new Promise(r => setTimeout(r, 600));
    return document.getElementById('repMv').textContent; });
  check('an opening picked from a list opens on its own moves', draft === '1. e4', draft);

  // the drill shown, its line skipped meanwhile
  const drill = await p.evaluate(async () => { rep = { c: 'w', view: 'train', drill: null }; render(); await new Promise(r => setTimeout(r, 400)); const k1 = rep.drill.chunk.key;
    const list = repChunks('w'), on = (x, y) => y.key === x.key || y.key.startsWith(x.key + ' ');   // (lines are skipped whole: every line through the chunk drilled)
    const ends = list.filter(x => !list.some(y => y !== x && on(x, y)) && on({ key: k1 }, x)).map(x => x.key);
    const st = repLoad(), n0 = st.skipL.length; ends.forEach(e => st.skipL.push({ c: 'w', p: e })); repSave(); rep.view = 'review'; render(); rep.view = 'train'; render(); const k2 = rep.drill && rep.drill.chunk.key;
    st.skipL.splice(n0); repSave(); return { k1, k2 }; });
  check('the drill shown, its line skipped meanwhile: another line', drill.k1 !== drill.k2, drill);

  // proposals: an added line, at once and after a reload
  const add = await p.evaluate(() => { const x = repCandidates().find(x => x.kind === 'gap' && x.c === 'w') || repCandidates()[0]; if (!x) return null;
    const st = repLoad(); st.lines.push({ c: x.c, line: x.sans.slice(), own: 1 }); repDataVer++; repSave(); return { id: x.id, still: repCandidates().some(y => y.id === x.id) }; });
  if (add) {
    check('a line added: no longer proposed', add.still === false, add);
    await open(); const again = await p.evaluate(id => repCandidates().some(y => y.id === id), add.id);
    check('a line added: still not proposed after a reload', again === false, again);
  } else console.log('(no proposal in the built-in repertoire: the added-line case is in repertoire_popular.js)');

  // Comment and marks: hidden on a line with none anywhere along it
  const nt = await p.evaluate(() => { const c = REPERTOIRE.w.c.length ? 'w' : 'b', L = repChunks(c), withN = L.find(x => repLineHasNotes(c, x.key.split(' ')));
    const mk = REPERTOIRE[c].mk; REPERTOIRE[c].mk = {}; const none = repLineHasNotes(c, ['h4', 'h5', 'Rh3']); REPERTOIRE[c].mk = mk;   // (no marks: the start's might have some)
    return { c, some: !!withN, none }; });
  check('Comment and marks: a commented line keeps it, a line with no comment or mark has none', nt.some && nt.none === false, nt);

  // Lichess's numbers kept on the device
  const pk = await p.evaluate(() => { const g = new Chess(); g.move('e4'); const k = g.fen().split(' ').slice(0, 4).join(' '), old = 'old position';
    popCache.set(k, { t: Date.now(), total: 1000, pct: { c5: 30, e5: 28 }, top: ['c5', 'e5'] }); popCache.set(old, { t: Date.now() - 31 * 864e5, total: 10, pct: {}, top: [] }); popSave(); return k; });
  await p.waitForTimeout(2600); await open();
  const pop = await p.evaluate(k => ({ kept: !!popCache.get(k), old: popCache.has('old position') }), pk);
  check("Lichess's numbers still there after a reload, a 31-day-old one dropped", pop.kept && !pop.old, pop);

  // the master games' files
  await p.evaluate(() => loadMasterPass()); await p.waitForTimeout(500);
  const n = await p.evaluate(() => MASTER_GAMES);
  check("the master games' review and evaluations fetched with the number of games", fetched.includes(`master-pass.json?g=${n}`) && fetched.some(u => u.startsWith(`master-evals.json?g=${n}-`)), fetched);

  await b.close(); server.kill();
  if (fail.length) { console.log('\nFAILED: ' + fail.join('; ')); process.exit(1); }
  console.log('\nall passed');
})();
