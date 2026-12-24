// tests/repertoire_study.js (node; needs playwright): the repertoire with its Lichess study, Lichess answered here by a
// stand-in study (chapters, import-pgn, a chapter's moves replaced, a chapter deleted). Read back as it was; lines of a
// new opening added from Import's list: their own chapter (by the move order of their own family), alternatives of
// yours kept as such (! in the study) round after round; a chapter the app made past 10 lines: split by variation; an
// app chapter's last line removed: the chapter deleted.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8912'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
const cj = fs.readFileSync(path.join(__dirname, '../vendor/chess.js/chess.js'), 'utf8');
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 412, height: 915 } });
  await p.addInitScript(() => { try { localStorage.setItem('cst.repBuiltin', '1'); } catch (e) {} });   // (the repertoire built into the app: the tests', as the owner's)
  p.on('pageerror', e => fail.push('page error: ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto('http://localhost:8912/beta/');
  await p.waitForFunction(() => typeof renderRepertoire === 'function', null, { timeout: 60000 });
  const r = await p.evaluate(async () => {
    localStorage.removeItem('cst.rep'); repStore = null; rep = null; screen = 'repertoire'; render();
    const st = repLoad(); for (const c of ['w', 'b']) for (const [k, l] of Object.entries(REPERTOIRE[c].n)) for (const m of l) if (m[1] === 2) st.vg[c + '|' + k + '|' + m[0]] = { label: 'Mistake', info: { cp: 0 } , v: REP_VG_V }; repSave();
    // (the stand-in study: today's chapters)
    const fake = []; let n = 0; const id = () => ('c' + (n++)).padEnd(8, 'x'), body = t => t.replace(/^(\[[A-Za-z]+ "[^"]*"\]\s*\n)+/, '').trim();
    for (const c of ['w', 'b']) REPERTOIRE[c].ch.forEach((nm, i) => { const t = repChapterPgn(c, i); if (t) fake.push({ id: id(), name: nm.split(': ').join(' · '), o: c === 'w' ? 'white' : 'black', body: body(t) }); });
    const exp = () => fake.map(ch => `[Event "R: ${ch.name}"]\n[ChapterName "${ch.name}"]\n[ChapterURL "https://lichess.org/study/abcdefgh/${ch.id}"]\n[Orientation "${ch.o}"]\n\n${ch.body}`).join('\n\n\n');
    window.fetch = async (u, o) => { u = String(u); const q = o && o.body ? Object.fromEntries(new URLSearchParams(o.body)) : null;
      if (/\/api\/study\/abcdefgh\.pgn/.test(u)) return { ok: true, status: 200, text: async () => exp() };
      if (/import-pgn/.test(u)) { fake.push({ id: id(), name: q.name, o: q.orientation, body: body(q.pgn) }); return { ok: true, status: 200, text: async () => '{}' }; }
      if (o && o.method === 'DELETE') { const d = u.match(/abcdefgh\/(\w{8})$/), i = fake.findIndex(x => d && x.id === d[1]); if (i >= 0) fake.splice(i, 1); return { ok: i >= 0, status: i >= 0 ? 204 : 404, text: async () => '' }; }
      const m = u.match(/abcdefgh\/(\w{8})\/moves/); if (m) { const ch = fake.find(x => x.id === m[1]); if (!ch) return { ok: false, status: 404, text: async () => '' }; ch.body = body(q.pgn); return { ok: true, status: 200, text: async () => '{}' }; }
      return { ok: false, status: 404, text: async () => '' }; };
    st.study = 'abcdefgh'; lichessAuth = { username: 'me', studyToken: 's' }; repSave();
    const asked = () => ['w', 'b'].map(c => [...new Set(repChunks(c).flatMap(x => x.mv))].sort().join('|')).join(' / ');   // (your moves drilled: a line shown once, however many ways mix into it)
    const out = { before: asked() };
    await repSyncStudy(true); out.after = asked();
    // (lines of the Italian from Import's list, each Added)
    const cat = openingCatalog(), names = [...cat.best.keys()].filter(x => /^Italian Game: (Evans Gambit|Two Knights Defense)/.test(x)).filter((x, i) => i % 2 === 0).slice(0, 40);
    out.order = cat.best.get('Italian Game: Two Knights Defense, Open Variation').join(' ');
    for (const nm of names) {
      const sans = cat.best.get(nm), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
      const op = { id: 'o|w|' + nm, kind: 'open', c: 'w', name: nm, sans: sans.slice(), k: repKey(g.fen()), san: sans[sans.length - 1], replies: {}, n: 0 };
      repLoad().prop[op.id] = { line: sans.slice(), auto: false }; rep.c = 'w'; rep.view = 'line'; rep.lv = { id: op.id, op, ply: sans.length }; render();
      const a = document.getElementById('repAddLine'); if (a && !a.disabled) a.click(); const one = document.getElementById('raOne'); if (one) one.click();   // (the beta: just this line)
      await new Promise(r => setTimeout(r, 250)); for (let i = 0; i < 100 && repSyncing; i++) await new Promise(r => setTimeout(r, 50));
    }
    await new Promise(r => setTimeout(r, 1500)); await repSyncStudy(true);
    const leaves = ch => { let k = 0; const g = pgnRead('[Event "x"]\n\n' + ch.body)[0]; const lv = t => { if (!t.kids.length) { k++; return; } t.kids.forEach(lv); }; if (g) lv(g.root); return k; };
    out.chapters = fake.filter(x => /Italian/.test(x.name)).map(x => x.name + '=' + leaves(x));
    const g0 = new Chess(); ['e4', 'e5', 'Nf3', 'Nc6'].forEach(m => g0.move(m)); out.bc4 = (repMoves('w', repKey(g0.fen())).find(m => m[0] === 'Bc4') || [])[1];
    out.gone = !fake.some(x => x.name === 'Italian Game') && !REPERTOIRE.w.ch.includes('Italian Game');   // (left empty by the split)
    // (one line of a new opening, its own chapter; skipped and removed: the chapter goes)
    { const nm = "Bishop's Opening: Vienna Hybrid", sans = cat.best.get(nm), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
      const op = { id: 'o|w|' + nm, kind: 'open', c: 'w', name: nm, sans: sans.slice(), k: repKey(g.fen()), san: sans[sans.length - 1], replies: {}, n: 0 };
      repLoad().prop[op.id] = { line: sans.slice(), auto: false }; rep.view = 'line'; rep.lv = { id: op.id, op, ply: sans.length }; render(); document.getElementById('repAddLine').click(); const one = document.getElementById('raOne'); if (one) one.click(); await new Promise(r => setTimeout(r, 1500)); }
    out.bishop = fake.filter(x => /^Bishop/.test(x.name)).map(x => x.name + '=' + leaves(x));
    rep.c = 'w'; rep.view = 'review'; render(); const row = [...document.querySelectorAll('.rep-view')].find(x => /^Bishop/.test(repViewLines[+x.dataset.vline].ch));
    out.lastRow = !!row;
    if (row) { row.click(); rep.vw.auto = false; document.getElementById('repSeeEdit').click(); document.getElementById('repSkipLine').click(); document.getElementById('repRmLine').click(); document.getElementById('repRmLine').click(); await new Promise(r => setTimeout(r, 2500)); }
    out.bishopGone = !fake.some(x => /^Bishop/.test(x.name)) && !REPERTOIRE.w.ch.some(n => /^Bishop/.test(n));
    out.scotch = fake.filter(x => /^Scotch/.test(x.name)).map(x => leaves(x)).join(',');
    return out;
  });
  check('the study read back as it was', r.before === r.after, [r.before.length, r.after.length]);
  check("an opening's move order through its own family", r.order === 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4', r.order);
  check('lines of the Italian in chapters of their own, split by variation past 10 lines', r.chapters.some(c => /^Italian Game · Two Knights Defense=\d+$/.test(c)) && r.chapters.some(c => /^Italian Game · Evans Gambit=\d+$/.test(c)), r.chapters);
  check('3. Bc4, another move of yours: still an alternative after the round trips', r.bc4 === 1, r.bc4);
  check("the app's Italian Game chapter, left empty by the split: deleted", r.gone, r.gone);
  check("a new opening's one line: its own chapter; removed, the chapter deleted", r.bishop.length === 1 && r.lastRow && r.bishopGone, [r.bishop, r.lastRow, r.bishopGone]);
  await b.close(); server.kill();
  console.log(fail.length ? `${fail.length} FAILED: ${fail.join(' | ')}` : 'all passed');
  process.exit(fail.length ? 1 : 0);
})();
