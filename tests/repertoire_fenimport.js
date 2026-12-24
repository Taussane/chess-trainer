// tests/repertoire_fenimport.js (node; needs playwright): a study whose chapters start from a position (Lichess's FEN:
// the owner's "Alternatives after e4", its Sicilian from 1. e4, its Petrov from 2. Nf3) imported by taps (phone, beta,
// a stand-in Lichess study keeping each chapter's start): every chapter's lines shown under its name, grafted where your
// other chapters reach its position; such a chapter written back: made again from the start with the whole line, the
// old one deleted, its lines still shown.
const { chromium, devices } = require('playwright'); const { spawn } = require('child_process'); const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), port = '8904';
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
const server = spawn('python3', ['-m', 'http.server', port], { cwd: root, stdio: 'ignore' });
const cj = fs.readFileSync(root + '/vendor/chess.js/chess.js', 'utf8'), SRC = fs.readFileSync(path.join(__dirname, 'data/study_alternatives_after_e4.pgn'), 'utf8');
(async () => { await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 5'] })).newPage();
  p.on('pageerror', e => fail.push('page error: ' + e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto(`http://localhost:${port}/beta/`); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  await p.evaluate(async SRC => {
    // (the stand-in study: Lichess's way, a chapter's start position kept, its tags written back)
    const fake = window.__fake = [{ id: 'c0xxxxxx', name: 'Scotch Game', o: 'white', fen: '', body: '1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Nf6 5. Nxc6 *' }]; let n = 1; const id = () => ('c' + (n++)).padEnd(8, 'x');
    const tag = (t, k) => (t.match(new RegExp('^\\[' + k + ' "([^"]*)"\\]', 'm')) || [])[1] || '', body = t => t.replace(/^(\[[A-Za-z]+ "[^"]*"\]\s*\n)+/, '').trim();
    const exp = () => fake.map(ch => `[Event "R: ${ch.name}"]\n[StudyName "R"]\n[ChapterName "${ch.name}"]\n[ChapterURL "https://lichess.org/study/abcdefgh/${ch.id}"]\n${ch.fen ? `[FEN "${ch.fen}"]\n[SetUp "1"]\n` : ''}[Orientation "${ch.o}"]\n\n${ch.body}`).join('\n\n\n');
    const of = window.fetch.bind(window); window.__log = [];
    window.fetch = async (u, o) => { u = String(u); if (!/lichess\.org/.test(u)) return of(u, o); const q = o && typeof o.body === 'string' ? Object.fromEntries(new URLSearchParams(o.body)) : o && o.body instanceof URLSearchParams ? Object.fromEntries(o.body) : null;
      window.__log.push((o && o.method || 'GET') + ' ' + u.replace(/.*lichess\.org/, '') + (q && q.name ? ' ' + q.name : ''));
      if (/\/api\/study\/t3nIs6NV\.pgn/.test(u)) return { ok: true, status: 200, text: async () => SRC };
      if (/\/api\/study\/abcdefgh\.pgn/.test(u)) return { ok: true, status: 200, text: async () => exp() };
      if (/import-pgn/.test(u)) { fake.push({ id: id(), name: q.name, o: q.orientation, fen: tag(q.pgn, 'FEN'), body: body(q.pgn) }); return { ok: true, status: 200, text: async () => '{}' }; }
      if (o && o.method === 'DELETE') { const d = u.match(/abcdefgh\/(\w{8})$/), i = fake.findIndex(x => d && x.id === d[1]); if (i >= 0) fake.splice(i, 1); return { ok: i >= 0, status: i >= 0 ? 204 : 404, text: async () => '' }; }
      const m = u.match(/abcdefgh\/(\w{8})\/moves/); if (m) { const ch = fake.find(x => x.id === m[1]); if (ch) ch.body = body(q.pgn); return { ok: !!ch, status: ch ? 200 : 404, text: async () => '{}' }; }
      return { ok: true, status: 200, text: async () => '{}' }; };
    lichessAuth = { username: 'me', token: 't', studyToken: 's' }; const st = repLoad(); st.study = 'abcdefgh'; st.studyAt = 0; repSave(); await repSyncStudy(true);
    screen = 'repertoire'; rep = { c: 'w', view: 'review' }; render(); }, SRC);
  await p.tap('#repImport'); await p.tap('[data-src="study"]'); await p.fill('#repImLink', 'https://lichess.org/study/t3nIs6NV'); await p.tap('#repImOpen'); await p.waitForTimeout(800);
  const offered = await p.evaluate(() => rep.im.sel ? rep.im.sel.ch.length : 0);
  await p.tap('#repImAll'); await p.waitForTimeout(200); await p.tap('#repImGo'); await p.waitForTimeout(4000);
  const want = { "Petrov's Defense": 3, 'Philidor Defense': 1, 'Sicilian Defense': 2, 'Scandinavian Defense': 1, 'French Defense': 1, 'Pirc Defense': 1 };
  const v = await p.evaluate(() => { const by = {}; repChunks('w').forEach(c => { const k = c.ch.replace('Alternatives after e4: ', ''); (by[k] = by[k] || []).push(c.sans.join(' ')); }); return { note: repStudyNote, by, page: document.querySelector('#app').innerText }; });
  check('7 chapters offered and imported', offered === 7 && /^7 chapters imported/.test(v.note), [offered, v.note]);
  check('each chapter from a position: its lines shown under its name, from the start (the Sicilian: 1. e4 c5 …)', Object.entries(want).every(([k, n]) => (v.by[k] || []).length === n) && (v.by['Sicilian Defense'] || []).every(l => /^e4 c5 Nf3/.test(l)), v.by);
  check('shown in Repertoire', ['Sicilian Defense', "Petrov's Defense", 'Pirc Defense'].every(k => v.page.includes(k)) && /1\. e4 1… c5 2\. Nf3/.test(v.page.replace(/\n+/g, ' ')), v.page.slice(0, 600));
  // written back: a chapter from a position made again from the start, the old one gone, its lines still shown
  const w = await p.evaluate(async () => { const ok = await repPushChapter('w', 'Alternatives after e4: Sicilian Defense'); await repSyncStudy(true);
    const sic = window.__fake.filter(f => /Sicilian/.test(f.name)); return { ok, sic: sic.map(f => (f.fen ? 'FROM A POSITION ' : '') + f.body.slice(0, 30)), n: window.__fake.length, lines: repChunks('w').filter(c => /Sicilian/.test(c.ch)).length }; });
  check('a chapter from a position written back: made again from the start (one chapter, 1. e4 c5 …), its lines kept', w.ok && w.sic.length === 1 && /^1\. e4\b/.test(w.sic[0]) && !/FROM A POSITION/.test(w.sic[0]) && w.n === 8 && w.lines === 2, w);
  await b.close(); server.kill();
  if (fail.length) { console.log('\nFAILED:', fail.join('; ')); process.exit(1); }
  console.log('\nall passed');
})();
