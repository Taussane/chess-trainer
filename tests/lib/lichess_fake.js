// tests/lib/lichess_fake.js: Lichess stood in at the network (not inside the page), for the journey tests. It keeps
// state as Lichess does: studies with their chapters (a start position kept, a new study's empty Chapter 1, the last
// chapter's deletion leaving an empty one, 64 chapters at most, a study not yours refused), read and written by the
// app's own requests. Its content is real: the owner's studies (library/repertoire/*.pgn, the same text as on
// lichess.org) and the opening explorer's figures his device fetched (tests/data/lichess-figures.json.gz).
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..', '..');
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const tag = (t, k) => (t.match(new RegExp('^\\[' + k + ' "([^"]*)"\\]', 'm')) || [])[1] || '';
const body = t => t.replace(/^\[.*\]\s*$/gm, '').trim() || '*';
const split = t => t.replace(/\r/g, '').split(/\n\s*\n(?=\[Event )/).filter(x => /\S/.test(x));
const STUDIES = { ynIzoTxW: 'scotch-game', t3nIs6NV: 'alternatives-after-e4', jrJsbfGa: 'caro-kann', EE3XFPUE: 'slav-defense' };
let FIG = null;
const figures = () => FIG = FIG || JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'tests/data/lichess-figures.json.gz')))).stpop;

function lichess({ user = 'JourneyTester', others = {} } = {}) {
  const F = { user, studies: {}, log: [], misses: [], asked: 0, down: false, n: 1 };
  const id = p => (p + (F.n++)).padEnd(8, 'x');
  const add = (sid, name, owner, chapters) => F.studies[sid] = { id: sid, name, owner, public: true, chapters };
  for (const [sid, f] of Object.entries(STUDIES)) {
    const t = fs.readFileSync(path.join(ROOT, 'library/repertoire', f + '.pgn'), 'utf8');
    add(sid, tag(t, 'StudyName'), user, split(t).map(g => ({ id: tag(g, 'ChapterURL').split('/').pop(), name: tag(g, 'ChapterName'), o: tag(g, 'Orientation'), fen: tag(g, 'FEN'), body: body(g) })));
  }
  F.pgn = s => s.chapters.map(c => `[Event "${s.name}: ${c.name}"]\n[Result "*"]\n[Variant "Standard"]\n[StudyName "${s.name}"]\n[ChapterName "${c.name}"]\n[ChapterURL "https://lichess.org/study/${s.id}/${c.id}"]\n[Annotator "https://lichess.org/@/${s.owner}"]\n${c.fen ? `[FEN "${c.fen}"]\n[SetUp "1"]\n` : ''}[Orientation "${c.o || 'white'}"]\n\n${c.body}`).join('\n\n\n') + '\n\n\n';
  F.repertoire = () => Object.values(F.studies).filter(s => s.made);
  const handle = (method, url, post, auth) => {
    const u = new URL(url), p = u.pathname, q = Object.fromEntries(new URLSearchParams(post || '')); let m;
    F.log.push(method + ' ' + p + (q.name ? ' ' + q.name : ''));
    if (u.hostname === 'explorer.lichess.ovh') {
      F.asked++; const k = u.searchParams.get('fen').split(' ').slice(0, 4).join(' '), v = figures()[k];
      if (!v) F.misses.push(k);
      return [200, JSON.stringify({ moves: (v || []).map(([san, n]) => ({ san, white: n, draws: 0, black: 0 })) })];
    }
    if (F.down) return [503, 'down'];
    if ((m = p.match(/^\/api\/study\/by\/(\w+)$/))) return [200, Object.values(F.studies).filter(s => s.owner.toLowerCase() === m[1].toLowerCase()).map(s => JSON.stringify({ id: s.id, name: s.name, createdAt: 1, updatedAt: s.t || 2 })).join('\n')];
    if ((m = p.match(/^\/api\/study\/by\/(\w+)\/export\.pgn$/))) return [200, Object.values(F.studies).filter(s => s.owner.toLowerCase() === m[1].toLowerCase()).map(F.pgn).join('\n\n\n')];
    if (p === '/api/study' && method === 'POST') { if (!auth) return [401, '{}']; const sid = id('St'); add(sid, q.name, user, [{ id: id('Ch'), name: 'Chapter 1', o: 'white', fen: '', body: '*' }]).made = true; return [200, JSON.stringify({ id: sid })]; }
    if ((m = p.match(/^\/api\/study\/(\w{8})\.pgn$/))) { const s = F.studies[m[1]]; return s ? [200, F.pgn(s)] : [404, 'Not found']; }
    if ((m = p.match(/^\/api\/study\/(\w{8})\/import-pgn$/))) { const s = F.studies[m[1]]; if (!s) return [404, '']; if (!auth) return [401, ''];
      if (s.chapters.length >= 64) return [400, '{"error":"too many chapters"}'];
// (as Lichess, StudyForm.importPgn: a blank line before a [ starts another chapter, only the first takes the name)
      const cs = q.pgn.replace(/\r/g, '').trimStart().split(/\n\n(?=\[)/).filter(Boolean).map((g, i) => { const c = { id: id('Ch'), name: ((i ? '' : q.name) || tag(g, 'Event') || 'Chapter ' + (s.chapters.length + 1)).slice(0, 100), o: q.orientation, fen: tag(g, 'FEN'), body: body(g) }; s.chapters.push(c); return c; });
      return [200, JSON.stringify({ chapters: cs.map(c => ({ id: c.id, name: c.name })) })]; }
    if ((m = p.match(/^\/api\/study\/(\w{8})\/(\w{8})(\/moves|\/tags|\.pgn)?$/))) { const s = F.studies[m[1]], c = s && s.chapters.find(x => x.id === m[2]);
      if (!c) return [m[3] === '/moves' ? 400 : 404, '{"error":"No such chapter"}'];
      if (method === 'DELETE') { s.chapters = s.chapters.filter(x => x !== c); if (!s.chapters.length) s.chapters = [{ id: id('Ch'), name: 'Chapter 1', o: 'white', fen: '', body: '*' }]; return [204, '']; }
      if (m[3] === '/moves') { c.body = body(q.pgn); return [200, '{}']; }
      if (m[3] === '/tags') { const nm = tag(q.pgn, 'ChapterName'); if (nm) c.name = nm; return [200, '{}']; }
      return [200, F.pgn({ ...s, chapters: [c] })]; }
    return [404, 'Not found'];
  };
  F.handle = handle;
  F.route = async r => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (F.delay) await new Promise(r => setTimeout(r, F.delay));   // (as slow as the real one)
    const [status, b] = handle(q.method(), q.url(), q.postData(), q.headers().authorization); return r.fulfill({ status, body: b, headers: { ...CORS, 'content-type': 'text/plain' } }); };
  return F;
}
module.exports = { lichess, figures, STUDIES, ROOT };
