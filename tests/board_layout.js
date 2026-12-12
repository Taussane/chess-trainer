// tests/board_layout.js (node; needs playwright): every board screen puts the board in the same place, so moving
// between them (an exercise, the explorer, the Opening trainer's drill, Your line, a line screen) never moves it.
// On a 360 px and a 412 px phone, a phone held sideways and desktop, in English and French, with a long opening name
// (Petrov's Defense · Modern Attack, Symmetrical Variation): the board's box, the evaluation bar's (where shown),
// the panel's and its button row's are the explorer's (within 1 px, the rounding of half pixels); each subtitle line stays on one line.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const PORT = 8771, ROOT = path.join(__dirname, '..');
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8');
const VIEWS = [['phone 360', { width: 360, height: 780 }], ['phone 412', { width: 412, height: 915 }], ['sideways', { width: 873, height: 380 }], ['desktop', { width: 1440, height: 900 }]];
const fail = [];
const measure = () => {
  const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] : null; };
  const row = document.querySelector('.panel .layer:not(.ghost) .actions-row'), rb = row && row.getBoundingClientRect();
  const lines = [...document.querySelectorAll('.posbar .pos-title > .pt-line')];
  return { board: r('#board'), bar: r('.xp-hbar'), panel: r('.panel'), row: rb ? Math.round(rb.bottom) : null,
    wrapped: lines.filter(l => l.getBoundingClientRect().height > parseFloat(getComputedStyle(l).lineHeight) * 1.5).map(l => l.textContent) };
};
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  for (const lang of ['en', 'fr']) for (const [vn, vp] of VIEWS) {
    const ctx = await b.newContext({ viewport: vp, locale: lang === 'fr' ? 'fr-FR' : 'en-US' }), p = await ctx.newPage();
    p.on('pageerror', e => fail.push(`${lang} ${vn}: page error ${e.message}`));
    await p.addInitScript(() => { try { localStorage.setItem('cst.repBuiltin', '1'); } catch (e) {} });
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.goto(`http://localhost:${PORT}/`);
    await p.waitForFunction(() => typeof repChunks === 'function' && REPERTOIRE && REPERTOIRE.w && typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
    const got = {};
    const at = async (name, go) => { await p.evaluate(go); await p.waitForTimeout(1200); got[name] = await p.evaluate(measure); };
    await at('explorer', () => { exploreFrom({ fen: new Chess().fen(), sans: [], ply: 0, flip: false }); });
    await at('Move selection', () => { firstVisit = null; routine = false; openActivity('final'); });
    await at('drill', () => { repLoad(); const ch = repChunks('w').find(x => x.start > 2) || repChunks('w')[0]; repPickChunk = () => ch; screen = 'repertoire'; rep = { c: 'w', view: 'train', drill: null }; repStart(); render(); });
    await at('Your line', () => { rep = { c: 'w', view: 'review' }; render(); const rows = [...document.querySelectorAll('[data-vline]')]; rows[rows.length - 1].click(); });
    await at('New line (long name)', async () => { const im = { src: 'open', path: [], q: "Petrov's Defense: Modern Attack, Symmetrical" }; rep = { c: 'w', view: 'import', im }; render(); await new Promise(r => setTimeout(r, 300)); document.querySelector('[data-add]').click(); });
    const ref = got.explorer, same = (a, b) => !a === !b && (!a || a.every((v, i) => Math.abs(v - b[i]) <= 1));   // (within 1 px: rounding of half pixels)
    for (const [name, m] of Object.entries(got)) {
      const where = `${lang} ${vn}, ${name}`;
      if (m.wrapped.length) fail.push(`${where}: a subtitle line wraps: ${m.wrapped.join(' / ')}`);
      if (name === 'explorer') continue;
      if (!same(m.board, ref.board)) fail.push(`${where}: board ${JSON.stringify(m.board)}, the explorer's ${JSON.stringify(ref.board)}`);
      if (name === 'Move selection') continue;   // (an exercise: its board as the explorer's; its own panel and bar)
      if (!same(m.bar, ref.bar)) fail.push(`${where}: evaluation bar ${JSON.stringify(m.bar)}, the explorer's ${JSON.stringify(ref.bar)}`);
      if (!same(m.panel, ref.panel)) fail.push(`${where}: panel ${JSON.stringify(m.panel)}, the explorer's ${JSON.stringify(ref.panel)}`);
      if (Math.abs(m.row - ref.row) > 1) fail.push(`${where}: button row's bottom at ${m.row}, the explorer's ${ref.row}`);
    }
    console.log(`${lang} ${vn}: board ${JSON.stringify(ref.board)}`);
    await ctx.close();
  }
  await b.close(); server.kill();
  if (fail.length) { console.log('\n' + fail.map(f => 'FAIL ' + f).join('\n')); process.exit(1); }
  console.log('\nok');
})();
