// The shared links' pictures: makes worker/src/card.bin, the parts the server puts together (worker/src/card.js):
// the colours, the pieces on each kind of square, the titles in the five languages, and the letters for the players
// and the date. Run it again when a title, its question or the pieces change (the built page is read: build first).
//   NODE_PATH=$(npm root -g) node scripts/share-card.js
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), PORT = 8979, S = 60, Z = S / 75, W = 916, H = S * 8, BX = H;   // (916 x 480: 1.91 wide, as the apps show it; bigger takes the server longer. Z: the sizes below are for S = 75)
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: R, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  try {
    const p = await b.newPage(); await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 40000 });
    const out = await p.evaluate(async ({ S, Z, W, H, BX }) => {
      const css = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
      await Promise.all(['700 60px "Inter Display"', '400 36px Inter', '700 32px Inter'].map(f => document.fonts.load(f)));
      const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
      const rgb = col => { const g = canvas(1, 1); g.fillStyle = col; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
      const BG = '#12161b', bg = rgb(BG), TEXT = rgb('#efe8dc'), GOLD = rgb('#c9a227'), GREY = rgb('#aaa69c');
      const mix = (a, c, t) => a.map((v, i) => Math.round(v + (c[i] - v) * t));
      const sq = [css('--board-light'), css('--board-dark')].map(rgb), hl = rgb('rgb(155,205,20)'), squares = [sq[0], sq[1], mix(sq[0], hl, .45), mix(sq[1], hl, .45)];
      const arrows = ['pick1', 'pick2', 'pick3', 'system'].map(k => rgb(css('--' + k)));
      // the pieces on the four kinds of square
      const tiles = [];
      for (const t of ['wP', 'wN', 'wB', 'wR', 'wQ', 'wK', 'bP', 'bN', 'bB', 'bR', 'bQ', 'bK']) {
        const e = document.createElement('span'); e.className = 'pc pc-' + t; document.body.append(e); const u = getComputedStyle(e).backgroundImage.match(/url\("(.*)"\)/)[1]; e.remove();
        const i = await img(u); for (const c of squares) { const g = canvas(S, S); g.fillStyle = `rgb(${c})`; g.fillRect(0, 0, S, S); g.drawImage(i, 0, 0, S, S); tiles.push(g.getImageData(0, 0, S, S).data); }
      }
      // the fixed colours: the background to each text colour in 16 steps, the squares, the arrows over them; then the most used others
      const pal = [], add = c => { let i = pal.findIndex(x => x[0] === c[0] && x[1] === c[1] && x[2] === c[2]); if (i < 0) { i = pal.length; pal.push(c); } return i; };
      add(bg); const ramps = [TEXT, GOLD, GREY].map(c => Array.from({ length: 16 }, (_, i) => add(mix(bg, c, i / 15)))), sqIdx = squares.map(add);
      for (const a of arrows) for (const s of squares) for (const t of [.3, .6, .9]) add(mix(s, a, t));
      const count = new Map(), LW = Math.round(430 * Z), LH = Math.round(64 * Z), lg = canvas(LW, LH); lg.fillStyle = BG; lg.fillRect(0, 0, LW, LH);
      const logo = await img('icons/icon-192.png'); lg.beginPath(); lg.roundRect(0, 4 * Z, 56 * Z, 56 * Z, 13 * Z); lg.save(); lg.clip(); lg.drawImage(logo, 0, 4 * Z, 56 * Z, 56 * Z); lg.restore();
      lg.font = `700 ${32 * Z}px Inter`; lg.textBaseline = 'middle'; lg.fillStyle = `rgb(${TEXT})`; lg.fillText('ChessStrategy', 72 * Z, 33 * Z); const lw = lg.measureText('ChessStrategy').width; lg.fillStyle = `rgb(${GOLD})`; lg.fillText('.org', 72 * Z + lw, 33 * Z);
      const logoData = lg.getImageData(0, 0, LW, LH).data;
      const see = d => { for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 2) << 12 | (d[i + 1] >> 2) << 6 | d[i + 2] >> 2; count.set(k, (count.get(k) || 0) + 1); } }; tiles.forEach(see); see(logoData);
      const dist = (a, c) => (a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2 + (a[2] - c[2]) ** 2;
      const often = [...count].sort((a, c) => c[1] - a[1]).map(([k]) => [(k >> 12 & 63) * 4 + 2, (k >> 6 & 63) * 4 + 2, (k & 63) * 4 + 2]);
      for (let far = 2000; pal.length < 256 && far > 20; far /= 1.6) for (const c of often) if (pal.length < 256 && pal.every(x => dist(x, c) > far)) pal.push(c);
      while (pal.length < 256) pal.push([0, 0, 0]);
      const memo = new Map(), near = c => { const k = c[0] << 16 | c[1] << 8 | c[2]; let m = memo.get(k); if (m === undefined) { let bd = 1e9; pal.forEach((x, i) => { const d = dist(x, c); if (d < bd) { bd = d; m = i; } }); memo.set(k, m); } return m; };
      const index = d => { const o = new Uint8Array(d.length / 4); for (let i = 0; i < o.length; i++) o[i] = near([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); return o; };
      // an arrow over any colour: 8 steps of cover, 90% at most
      const over = new Uint8Array(4 * 8 * 256); arrows.forEach((a, k) => { for (let l = 0; l < 8; l++) for (let i = 0; i < 256; i++) over[(k * 8 + l) * 256 + i] = l ? near(mix(pal[i], a, l / 7 * .9)) : i; });
      // the titles and their questions, by language, centred in height
      const PW = Math.round(W - BX - 76 * Z), PH = Math.round(320 * Z), LANGS5 = ['en', 'fr', 'de', 'es', 'it'], KINDS = [['Position of the day', 'Can you play like a grandmaster?'], ['Candidate moves', "Can you find good moves when there's no single tactic?"], ['Move selection', 'Can you rank four moves from best to worst?']];
      const panels = [], words = {}, wrap = (g, t) => { const l = ['']; for (const w of t.split(' ')) { const n = (l[l.length - 1] + ' ' + w).trim(); if (l[l.length - 1] && g.measureText(n).width > PW) l.push(w); else l[l.length - 1] = n; } return l; };
      for (const lang of LANGS5) {
        settings.lang = lang; setLanguage();
        words[lang] = { t: KINDS.map(k => k.map(x => tr(x))), side: [tr('1. White to play').replace(/^1\.\s*/, ''), tr('1... Black to play').replace(/^1\.\.\.\s*/, '')] };
        for (const [t, q] of words[lang].t) {
          const g = canvas(PW, PH); g.fillStyle = BG; g.fillRect(0, 0, PW, PH); let size = 62 * Z, tl, ql;
          for (;; size -= 2) { g.font = `700 ${size}px "Inter Display"`; tl = wrap(g, t); if(tl.length === 2){ const w = t.split(' '); let best = 1e9; for (let i = 1; i < w.length; i++) { const two = [w.slice(0, i).join(' '), w.slice(i).join(' ')], m = Math.max(...two.map(x => g.measureText(x).width)); if (m < best) { best = m; tl = two; } } } if (tl.length <= 2 && tl.every(x => g.measureText(x).width <= PW)) break; }
          const qf = `400 ${35 * Z}px Inter`; g.font = qf; ql = wrap(g, q); const h = tl.length * size * 1.1 + 20 * Z + ql.length * 44 * Z; let y = (PH - h) / 2; g.textBaseline = 'top';
          g.font = `700 ${size}px "Inter Display"`; g.fillStyle = `rgb(${TEXT})`; for (const x of tl) { g.fillText(x, 0, y); y += size * 1.1; } y += 20 * Z;
          g.font = qf; g.fillStyle = `rgb(${GOLD})`; for (const x of ql) { g.fillText(x, 0, y); y += 44 * Z; }
          panels.push(index(g.getImageData(0, 0, PW, PH).data));
        }
      }
      // the letters: each its width and its cover, 0 to 15
      const GH = 34, GW = 38, chars = []; for (let c = 32; c < 127; c++) chars.push(c); for (let c = 161; c < 384; c++) chars.push(c); chars.push(0x218, 0x219, 0x21a, 0x21b, 0x2013, 0x2019, 0x2026);
      const glyphs = [], advance = {}; for (const c of chars) { const g = canvas(GW, GH); g.font = `400 ${30 * Z}px Inter`; g.textBaseline = 'middle'; const s = String.fromCharCode(c), a = g.measureText(s).width; g.fillStyle = '#fff'; g.fillText(s, 2, GH / 2 + 1); const w = Math.min(GW, Math.ceil(a) + 4), d = g.getImageData(0, 0, w, GH).data, o = new Uint8Array(w * GH); for (let i = 0; i < o.length; i++) o[i] = Math.round(d[i * 4 + 3] / 17); advance[c] = [Math.round(a * 10) / 10, w]; glyphs.push(o); }
      const parts = { pal: new Uint8Array(pal.flat()), tiles: tiles.map(index), over, logo: index(logoData), panels, glyphs };
      const head = { S, W, H, PW, PH, GH, LW, LH, ramps, squares: sqIdx, words, advance, at: {} }, blobs = []; let at = 0;
      for (const [k, v] of Object.entries(parts)) { head.at[k] = at; for (const x of Array.isArray(v) ? v : [v]) { blobs.push(x); at += x.length; } }
      const all = new Uint8Array(at); let o = 0; for (const x of blobs) { all.set(x, o); o += x.length; } let s = ''; for (let i = 0; i < all.length; i += 32768) s += String.fromCharCode.apply(null, all.subarray(i, i + 32768));
      return { head, data: btoa(s) };
    }, { S, Z, W, H, BX });
    const h = Buffer.from(JSON.stringify(out.head)), n = Buffer.alloc(4); n.writeUInt32LE(h.length);
    fs.writeFileSync(path.join(R, 'worker/src/card.bin'), Buffer.concat([n, h, Buffer.from(out.data, 'base64')]));
    console.log(out.head.words, fs.statSync(path.join(R, 'worker/src/card.bin')).size);
  } finally { await b.close(); srv.kill(); }
})();
