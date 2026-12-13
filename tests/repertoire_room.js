// tests/repertoire_room.js (node; needs playwright): Lichess's 64 chapters a study. A stand-in Lichess (studies made,
// read, chapters imported, their moves replaced, renamed by tag or not, deleted). From 60 chapters the ways to make room
// are offered: merging an opening's chapters (your lines, comments and arrows all kept; named after the opening, by tag
// or, if Lichess keeps the name, a new chapter), splitting by colour (Black's chapters in a study of their own, both
// read back as one repertoire). A study full: a line of a new opening asks, and goes in once room is made.
// SHOTS=1 saves screenshots to /tmp/room-*.png (SHOTS=fr: in French).
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m', 'http.server', '8795'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
const cj = fs.readFileSync(path.join(__dirname, '../vendor/chess.js/chess.js'), 'utf8');
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  await p.addInitScript(() => { try { localStorage.setItem('cst.repBuiltin', '1'); } catch (e) {} });
  p.on('pageerror', e => fail.push('page error: ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto('http://localhost:8795/beta/');
  await p.waitForFunction(() => typeof renderRepertoire === 'function' && typeof repRoomPlan === 'function', null, { timeout: 60000 });
  // the stand-in Lichess, and a study of today's chapters with fillers: "Bird Opening" for White, "Polish Opening" for Black
  await p.evaluate(() => {
    window.LI = { studies: {}, n: 0, renames: true };
    const id = () => ('c' + (LI.n++)).padEnd(8, 'x'), body = t => t.replace(/^(\[[A-Za-z]+ "[^"]*"\]\s*\n)+/, '').trim();
    const exp = (sid, chs) => chs.map(ch => `[Event "R: ${ch.name}"]\n[ChapterName "${ch.name}"]\n[ChapterURL "https://lichess.org/study/${sid}/${ch.id}"]\n[Orientation "${ch.o}"]\n\n${ch.body}`).join('\n\n\n');
    const ok = (t = '{}') => ({ ok: true, status: 200, text: async () => t }), no = s => ({ ok: false, status: s, text: async () => '' });
    window.fetch = async (u, o) => { u = String(u); const q = o && o.body ? Object.fromEntries(new URLSearchParams(o.body)) : null, m = o && o.method || 'GET';
      if (/\/api\/study$/.test(u) && m === 'POST') { const sid = ('s' + (LI.n++)).padEnd(8, 'y'); LI.studies[sid] = { name: q.name, chs: [{ id: id(), name: 'Chapter 1', o: 'white', body: '*' }] }; return ok(JSON.stringify({ id: sid })); }
      let x = u.match(/\/api\/study\/(\w{8})\.pgn/); if (x) { const s = LI.studies[x[1]]; return s ? ok(exp(x[1], s.chs)) : no(404); }
      x = u.match(/\/api\/study\/(\w{8})\/(\w{8})\.pgn/); if (x) { const s = LI.studies[x[1]], ch = s && s.chs.find(c => c.id === x[2]); return ch ? ok(exp(x[1], [ch])) : no(404); }
      x = u.match(/\/api\/study\/(\w{8})\/import-pgn/); if (x) { const s = LI.studies[x[1]]; if (!s) return no(404); if (s.chs.length >= 64) return no(400); s.chs.push({ id: id(), name: q.name, o: q.orientation, body: body(q.pgn) }); return ok(); }
      x = u.match(/\/api\/study\/(\w{8})\/(\w{8})\/moves/); if (x) { const ch = (LI.studies[x[1]] || { chs: [] }).chs.find(c => c.id === x[2]); if (!ch) return no(404); ch.body = body(q.pgn); return ok(); }
      x = u.match(/\/api\/study\/(\w{8})\/(\w{8})\/tags/); if (x) { const ch = (LI.studies[x[1]] || { chs: [] }).chs.find(c => c.id === x[2]); if (!ch) return no(404); const nm = (q.pgn.match(/ChapterName "([^"]*)"/) || [])[1]; if (LI.renames && nm) ch.name = nm; return ok(); }
      x = u.match(/\/api\/study\/(\w{8})\/(\w{8})$/); if (x && m === 'DELETE') { const s = LI.studies[x[1]], i = s ? s.chs.findIndex(c => c.id === x[2]) : -1; if (i < 0) return no(404); s.chs.splice(i, 1); return { ok: true, status: 204, text: async () => '' }; }
      return no(404); };
    window.LI.make = (fillW, fillB) => {
      const chs = [];
      for (const c of ['w', 'b']) REP_BUILTIN[c].ch.forEach((nm, i) => { REPERTOIRE[c] = JSON.parse(JSON.stringify(REP_BUILTIN[c])); const t = repChapterPgn(c, i); if (t && /\d\./.test(t)) chs.push({ id: id(), name: nm.split(': ').join(' · '), o: c === 'w' ? 'white' : 'black', body: body(t) }); });
      const rw = ['d5', 'e5', 'Nf6', 'c5', 'g6', 'f5', 'e6', 'd6', 'b6', 'c6', 'Nc6', 'g5', 'h6', 'a6', 'b5', 'h5', 'a5', 'Na6', 'Nh6', 'f6'];
      for (let i = 0; i < fillW; i++) chs.push({ id: id(), name: 'Bird Opening · Line ' + (i + 1), o: 'white', body: `1. f4 ${rw[i % 20]} 2. Nf3 {Bird note ${i + 1}} ${i % 2 ? '(2. e3 [%cal Gf4f5])' : ''} *` });
      const bw = ['a3', 'Bb2', 'b5', 'e3', 'c3', 'Nf3', 'a4', 'e4', 'd4', 'g3', 'c4', 'h3', 'Nc3', 'f3', 'd3', 'g4', 'h4', 'f4', 'Na3', 'Nh3'];
      for (let i = 0; i < fillB; i++) chs.push({ id: id(), name: 'Polish Opening · Line ' + (i + 1), o: 'black', body: `1. b4 e5 2. ${bw[i % 20]} d5 {Polish note ${i + 1}} *` });
      LI.studies = { abcdefgh: { name: 'ChessStrategy.org', chs } };
      localStorage.removeItem('cst.rep'); repStore = null; rep = null;
      const st = repLoad(); st.study = 'abcdefgh'; lichessAuth = { username: 'me', studyToken: 's' }; repSave();
      return chs.length;
    };
    // (the repertoire as a set: each position's moves, your/their/avoid, comments, arrows; not which chapter)
    window.LI.snap = () => ['w', 'b'].map(c => { const R = REPERTOIRE[c]; return Object.keys(R.n).sort().map(k => k + '=' + R.n[k].map(m => m[0] + ':' + m[1] + ':' + (m[2] >= 0 ? R.c[m[2]] : '')).sort().join(',') + '|' + (R.mk[k] || []).slice().sort().join(',')).join('\n'); }).join('\n#\n');
    window.LI.count = sid => LI.studies[sid].chs.length;
  });
  const nb = await p.evaluate(() => REP_BUILTIN.w.ch.length + '/' + REP_BUILTIN.b.ch.length);
  if (process.env.SHOTS === 'fr') await p.evaluate(() => { settings.lang = 'fr'; setLanguage(); });
  const shot = async name => { if (!process.env.SHOTS) return; await p.evaluate(() => { const r = document.querySelector('.modal-box') || document.querySelector('.rep-room'); if (r && !r.closest('.modal-box')) r.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(300); await p.screenshot({ path: `/tmp/room-${name}${process.env.SHOTS === 'fr' ? '-fr' : ''}.png` }); };
  // 1) merge: the study at 62 chapters
  await p.evaluate(() => { if (!window._shots) return; });
  if (process.env.SHOTS) { await p.exposeFunction('_snap', () => shot('notice')); await p.evaluate(() => { window._pause = () => window._snap(); }); }
  const m = await p.evaluate(async () => {
    const base = LI.make(0, 0), fw = 18, fb = 62 - base - 18; LI.make(fw, fb);
    await repSyncNow(); const before = LI.snap(), n0 = LI.count('abcdefgh');
    rep = { c: 'both', view: 'review' }; screen = 'repertoire'; render();
    const room = document.querySelector('.rep-room'), btns = room ? [...room.querySelectorAll('[data-room]')].map(x => x.textContent) : [];
    const pl = repRoomPlan(); window._pl = pl;
    if (window._pause) await window._pause();
    await repMakeRoom('merge');
    const names = LI.studies.abcdefgh.chs.map(c => c.name);
    return { base, n0, btns, head: room && room.querySelector('.rep-sub').textContent, plan: pl.merge.map(g => g.fam + ':' + g.ps.length), n1: LI.count('abcdefgh'), same: LI.snap() === before,
      pol: names.filter(x => /^Polish/.test(x)), note: repStudyNote, after: document.querySelector('.rep-room') ? 'shown' : 'gone', diff: LI.snap() === before ? '' : (() => { const a = before.split('\n'), b2 = LI.snap().split('\n'); return [a.filter(x => !b2.includes(x)).slice(0, 3), b2.filter(x => !a.includes(x)).slice(0, 3)]; })() };
  });
  check('built in: chapters', true, nb);
  const en = process.env.SHOTS !== 'fr';   // (in French: the texts aren't checked)
  check('62 chapters: both ways offered', m.n0 === 62 && m.btns.length === 2 && (!en || m.btns.join() === 'Split by colour,Merge chapters' && /62 of the 64 chapters/.test(m.head)), m);
  check('merge: the biggest opening first (enough here), one chapter, named after the opening', m.plan.join() === 'Polish Opening:26' && m.n1 === 37 && m.pol.join() === 'Polish Opening' && (!en || /25 chapters freed/.test(m.note)), { n1: m.n1, plan: m.plan, pol: m.pol, note: m.note });
  check('merge: the repertoire unchanged (moves, which are yours, comments, arrows)', m.same, m.diff);
  check('merge: room made, the notice gone', m.after === 'gone', m.after);
  // 2) merge where Lichess keeps a chapter's name: a new chapter, the old one deleted
  const m2 = await p.evaluate(async () => {
    LI.make(18, 62 - LI.make(0, 0) - 18); LI.renames = false; await repSyncNow(); const before = LI.snap();
    await repMakeRoom('merge'); LI.renames = true;
    const chs = LI.studies.abcdefgh.chs; return { same: LI.snap() === before, pol: chs.map(c => c.name).filter(x => /^Polish/.test(x)), last: chs[chs.length - 1].name, n: LI.count('abcdefgh') };
  });
  check('merge, the name not taken by tag: a new chapter with it, the old one gone', m2.same && m2.pol.join() === 'Polish Opening' && m2.last === 'Polish Opening' && m2.n === 37, m2);
  // 3) split: Black's chapters in a study of their own, read back as one repertoire; both studies linked
  const s = await p.evaluate(async () => {
    LI.make(18, 62 - LI.make(0, 0) - 18); await repSyncNow(); const before = LI.snap();
    const nw = LI.studies.abcdefgh.chs.filter(c => c.o === 'white').length, nbk = LI.studies.abcdefgh.chs.filter(c => c.o === 'black').length;
    await repMakeRoom('split');
    const st = repLoad(), B = LI.studies[st.studyB];
    rep = { c: 'both', view: 'review' }; render();
    return { nw, nbk, a: LI.studies.abcdefgh.chs.map(c => c.o).join().replace(/white,?/g, '') , aN: LI.count('abcdefgh'), bName: B && B.name, bN: B && B.chs.length, bAll: B && B.chs.every(c => c.o === 'black'),
      blank: B && B.chs.some(c => c.name === 'Chapter 1'), same: LI.snap() === before, links: [...document.querySelectorAll('.rep-room-links a')].map(a => a.textContent + '>' + a.href.split('/').pop()), room: !!document.querySelector('.rep-room'),
      doc: repSyncDoc(st).studyB === st.studyB, cnt: [repStudyChCount('w'), repStudyChCount('b')] };
  });
  check('split: White\'s stay, Black\'s in "ChessStrategy.org · Black", no empty chapter', s.a === '' && s.aN === s.nw && s.bN === s.nbk && s.bAll && !s.blank && s.bName === 'ChessStrategy.org · Black', s);
  check('split: the repertoire unchanged, a link to each study, the notice gone, the id with your account', s.same && s.links.length === 2 && !s.room && s.doc && s.cnt.join() === s.nw + ',' + s.nbk, s);
  // 4) another device: Black's study from your account, both read
  const d = await p.evaluate(async () => {
    const st = repLoad(), v = repSyncDoc(st), before = LI.snap();
    localStorage.removeItem('cst.rep'); repStore = null; const st2 = repLoad(); st2.study = 'abcdefgh'; repSave();
    const took = repAdoptB(st2, v); await repSyncNow();
    return { took, same: LI.snap() === before, b: st2.studyB === v.studyB };
  });
  check('another device: Black\'s study taken from your account, the same repertoire', d.took && d.same && d.b, d);
  if (process.env.SHOTS) await p.exposeFunction('_snap2', () => shot('modal'));
  // 5) the study full: a new opening's line asks; merging makes room and the line goes in
  const f = await p.evaluate(async () => {
    LI.make(46, 64 - LI.make(0, 0) - 46); await repSyncNow();
    const cat = openingCatalog(), nm = "Bishop's Opening: Vienna Hybrid", sans = cat.best.get(nm), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m));
    const op = { id: 'o|w|' + nm, kind: 'open', c: 'w', name: nm, sans: sans.slice(), k: repKey(g.fen()), san: sans[sans.length - 1], replies: {}, n: 0 };
    screen = 'repertoire'; rep = { c: 'w', view: 'line', lv: { id: op.id, op, ply: sans.length } }; repLoad().prop[op.id] = { line: sans.slice(), auto: false }; render();
    document.getElementById('repAddLine').click(); { const one = document.getElementById('raOne'); if (one) one.click(); }   // (the beta: just this line)
    for (let i = 0; i < 100 && !repRoomOpen; i++) await new Promise(r => setTimeout(r, 50));
    const modal = document.querySelector('.modal-box'), btns = modal ? [...modal.querySelectorAll('[data-room]')].map(x => x.textContent) : [];
    window._pause = null; if (window._snap) await window._snap2();
    const chs0 = LI.count('abcdefgh'), pre = [...new Set(repChunks('w').map(x => x.ch))].filter(x => /Bishop/.test(x)), preAdds = repLoad().add.map(a => a.san + ':' + a.ch + ':' + a.flag);
    await repMakeRoom('merge');
    return { pre, preAdds, chs0, btns, open: repRoomOpen, bishop: LI.studies.abcdefgh.chs.filter(c => /^Bishop's Opening/.test(c.name)).map(c => c.name), n: LI.count('abcdefgh'), inRep: REPERTOIRE.w.ch.includes("Bishop's Opening"), note: repStudyNote, chunks: [...new Set(repChunks('w').map(x => x.ch))].filter(x => /Bishop/.test(x)), adds: repLoad().add.map(a => a.san + ':' + a.ch + ':' + REPERTOIRE.w.ch[a.ch]) };
  });
  check('full: the line waits, the choice asked (split not enough: merge only)', f.chs0 === 64 && f.btns.length === 2 && (!en || f.btns.join() === 'Merge chapters,Not now'), f);
  check('full: merged, then the line\'s chapter made', f.bishop.length === 1 && f.inRep && !f.open && f.n === 20, f);
  await b.close(); server.kill();
  if (fail.length) { console.log('\nFAILED:', fail.join('; ')); process.exit(1); }
  console.log('\nall passed');
})();
