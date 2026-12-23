// scripts/starters-build.js: the wizard's 24 openings (rep-starters.json) built here, without the owner's browser: the
// beta's own builder and engine, Lichess's figures from tests/data/lichess-figures.json.gz (his: Profile › Beta ›
// Download; a position they don't have: the engine alone). About 25 minutes in two halves, side by side:
//   python3 scripts/build-site.py && export NODE_PATH=$(npm root -g)
//   node scripts/starters-build.js 0 & node scripts/starters-build.js 1 & wait     (each opening kept in /tmp/starters.jsonl)
//   node scripts/starters-build.js join OUT.json, then python3 scripts/starters-check.py OUT.json
// One opening: node scripts/starters-build.js "w|e4 e5 f4". Start afresh: delete /tmp/starters.jsonl.
const fs = require('fs'), zlib = require('zlib'), path = require('path'), { spawn } = require('child_process'), R = path.join(__dirname, '..'), OUT = '/tmp/starters.jsonl', [, , what, to] = process.argv;
if (what === 'join') { const B = {}; for (const l of fs.readFileSync(OUT, 'utf8').trim().split('\n')) { const d = JSON.parse(l); B[d.k] = { l: d.l, lv: d.lv, t: d.t }; }
  const keys = Object.keys(JSON.parse(fs.readFileSync(path.join(R, 'rep-starters.json'))).lines), miss = keys.filter(k => !B[k]); if (miss.length) { console.log('missing', miss); process.exit(1); }
  fs.writeFileSync(to, JSON.stringify({ v: 2, src: 'lichess', at: new Date().toISOString().slice(0, 10), lines: Object.fromEntries(keys.map(k => [k, B[k]])) })); console.log(keys.length, 'openings'); process.exit(0); }
const { chromium } = require('playwright'), port = 9700 + (/^[01]$/.test(what) ? +what : 2), s = spawn('python3', ['-m', 'http.server', String(port)], { cwd: R, stdio: 'ignore' }), cj = fs.readFileSync(R + '/vendor/chess.js/chess.js', 'utf8');
const FIG = JSON.parse(zlib.gunzipSync(fs.readFileSync(R + '/tests/data/lichess-figures.json.gz'))).stpop, done = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
(async () => { await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(), p = await b.newPage(); p.setDefaultTimeout(0);
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto(`http://localhost:${port}/beta/`); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded && sfState === 'ready', null, { timeout: 120000 });
  const keys = await p.evaluate(F => { repXMoves = async f => F[f.split(' ').slice(0, 4).join(' ')] || []; return stbList().map(o => o.key); }, FIG);
  for (const [i, k] of keys.entries()) { if (/^[01]$/.test(what) ? i % 2 !== +what || done.includes(`{"k":"${k}",`) : k !== what) continue; const t = Date.now();
    const r = await p.evaluate(async k => { const [c, t] = k.split('|'); let n = 0; const x = await repStarterLinesX(c, repStarterBases(c, t.split(' ')), i => n = i); return { l: x.l, lv: x.lv, n }; }, k), sec = Math.round((Date.now() - t) / 1000);
    fs.appendFileSync(OUT, JSON.stringify({ k, l: r.l, lv: r.lv, t: [sec, r.n, 0] }) + '\n'); console.log(k, sec + ' s', r.lv.map(x => x.length).concat(r.l.length).join(' / ')); }
  await b.close(); s.kill(); })().catch(e => { console.log(e); s.kill(); process.exit(1); });
