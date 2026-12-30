// tests/offline.js (node; needs playwright and the engine): without internet, the app opens after a single visit, in its latest
// version whatever address it was saved under, and plays (engine, master games, picture reader); the same when the connection
// is there but nothing answers (4 s). On a copy of the built site, its helper (sw.js) switched on for localhost.
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), PORT = 8939, U = `http://localhost:${PORT}`, TYPES = { '.html':'text/html', '.js':'application/javascript', '.json':'application/json', '.svg':'image/svg+xml', '.wasm':'application/wasm', '.woff2':'font/woff2' };
let mode = 'on', version = 'old';   // (mode: on, off, hang)
const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace('(github\\.io|chessstrategy\\.org)$', 'localhost$');
if (!page.includes('/localhost$/')) { console.log('FAIL the helper is not switched on for the test'); process.exit(1); }
const server = http.createServer((q, r) => {
  if (mode === 'off') return q.socket.destroy(); if (mode === 'hang') return;
  const f = decodeURIComponent(new URL(q.url, U).pathname);
  if (f === '/') { r.writeHead(200, { 'Content-Type':'text/html' }); return r.end(page.replace('<title>', `<meta name="v" content="${version}"><title>`)); }
  fs.readFile(path.join(ROOT, f), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type':TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); });
});
const fail = []; const check = (what, ok, got) => { console.log((ok ? '' : 'FAIL ') + what + ':', JSON.stringify(got)); if (!ok) fail.push(what); };
(async () => {
  await new Promise(r => server.listen(PORT, r)); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-'));
  const start = async () => { const c = await chromium.launchPersistentContext(dir, { args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'], viewport:{ width:412, height:915 } }); return [c, await c.newPage()]; };
  const go = async (p, a) => { const t = Date.now(); await p.goto(U + a).catch(() => {}); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout:40000 }).catch(() => {}); return Date.now() - t; };
  const v = p => p.evaluate(() => (document.querySelector('meta[name=v]') || {}).content || null);
  let [c, p] = await start();
  await go(p, '/');
  let kept = 0; for (let i = 0; i < 40 && kept < 14; i++) { await p.waitForTimeout(500); kept = await p.evaluate(async () => (await (await caches.open('cst-v6')).keys()).length); }
  check('one visit keeps all the files', kept === 14, kept);
  await p.evaluate(() => caches.open('cst-v4').then(x => x.put('/', new Response('an old page')))); await go(p, '/?daily'); await go(p, '/?s=x');
  version = 'new'; await go(p, '/'); await p.waitForTimeout(1500); await c.close();
  mode = 'off'; [c, p] = await start();
  for (const a of ['/', '/?app=android', '/?daily']) { await go(p, a); check('offline, ' + a + ' opens the latest version', await v(p) === 'new', await v(p)); }
  await go(p, '/'); await p.click('.card[data-go=candidates]'); await p.waitForTimeout(2000);
  await p.evaluate(() => { const s = st('candidates'), m = new Chess(pos().fen).moves({ verbose:true }); for (let i = 0; i < 3; i++) { const x = m[i * 5 % m.length]; s.picks.push({ id:'c_' + x.from + x.to, san:x.san, from:x.from, to:x.to, uci:x.from + x.to, slot:i }); } render(); });
  await p.click('#check'); const graded = await p.waitForFunction(() => /\d+%\s*Accuracy/.test(document.getElementById('app').innerText), null, { timeout:30000 }).then(() => true, () => false);
  check('offline, a position is played and graded', graded, graded);
  const pic = await p.evaluate(() => picLoadNet().then(() => true, () => false)); check('offline, the picture reader loads', pic, pic);
  mode = 'hang'; const t = await go(p, '/'); check('no answer from the network: opens anyway', await v(p) === 'new' && t < 9000, t);
  await c.close(); server.closeAllConnections(); server.close(); fs.rmSync(dir, { recursive:true, force:true });
  console.log(fail.length ? 'FAILED: ' + fail.join('; ') : 'ok'); process.exit(fail.length ? 1 : 0);
})();
