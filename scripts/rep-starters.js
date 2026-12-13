// Writes rep-starters.json (published with the site): the Opening trainer's starter repertoire (beta), worked out ahead
// for each opening of the wizard (REP_WIZ), on an empty repertoire, with the app's own engine, so picking one is
// instant. The app uses them when your repertoire agrees (your own move kept wherever you have one), otherwise it works
// the lines out live.
// Usage: node scripts/rep-starters.js   (needs playwright; about 20 minutes)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const PORT = 8790, ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'rep-starters.json');
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8');
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
  await p.goto(`http://localhost:${PORT}/beta/`);
  await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  const list = await p.evaluate(() => { const out = []; for (const k of REP_WIZ_STEPS) for (const [name, sans] of REP_WIZ[k].list) out.push({ name, c: REP_WIZ[k].c, sans }); return out; });
  const lines = {};
  for (const o of list) {
    const t = Date.now();
    const ls = await p.evaluate(async ({ c, sans }) => (await repStarterLines(c, sans.split(' '))).map(l => l.join(' ')), o);
    lines[o.c + '|' + o.sans] = ls;
    console.log(`${o.name}: ${ls.length} lines, ${Math.round((Date.now() - t) / 1000)} s`);
  }
  fs.writeFileSync(OUT, JSON.stringify({ v: 1, lines }));
  console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
  await b.close(); server.kill();
})().catch(e => { console.error(e); server.kill(); process.exit(1); });
