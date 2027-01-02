// A shared link's picture (916 x 480 PNG): the board from the side to play, Move selection's four arrows, the title
// and its question in the sharer's language, who is to play, the players and the date. Put together from ready-made
// parts (card.bin, made by scripts/share-card.js) in 256 colours, so it takes a few milliseconds.
let parts = null;
export function readParts(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const at = k => 4 + n + head.at[k], glyphs = {}; let o = at('glyphs');
  for (const c of Object.keys(head.advance).map(Number).sort((a, b) => a - b)) { const [a, w] = head.advance[c]; glyphs[c] = { a, w, d: new Uint8Array(buf, o, w * head.GH) }; o += w * head.GH; }
  return { ...head, pal: new Uint8Array(buf, at('pal'), 768), tiles: new Uint8Array(buf, at('tiles'), 48 * head.S * head.S), over: new Uint8Array(buf, at('over'), 8192),
    logo: new Uint8Array(buf, at('logo'), head.LW * head.LH), panels: new Uint8Array(buf, at('panels'), 15 * head.PW * head.PH), glyphs };
}
const loadParts = async () => parts || (parts = readParts((await import('./card.bin')).default));

// What a picture shows, as the app sends it: k (daily, candidates, final), g its language, f the position, l the last
// move's squares, m Move selection's moves, t the players, w the date. Anything else is refused.
const KINDS = ['daily', 'candidates', 'final'], LANGS = ['en', 'fr', 'de', 'es', 'it'], MOVE = /^[a-h][1-8][a-h][1-8]$/;
export function cleanPic(x) {
  if (!x || typeof x !== 'object' || !KINDS.includes(x.k) || !LANGS.includes(x.g)) return null;
  const rows = String(x.f || '').split(' ')[0].split('/');
  if (rows.length !== 8 || !/ [wb]$/.test(x.f) || !rows.every(r => /^[1-8pnbrqkPNBRQK]+$/.test(r) && [...r].reduce((n, c) => n + (+c || 1), 0) === 8)) return null;
  const text = v => String(v || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 80), m = Array.isArray(x.m) ? x.m.map(String) : [];
  if (m.length > 4 || !m.every(u => MOVE.test(u)) || x.l && !MOVE.test(x.l)) return null;
  return { k: x.k, g: x.g, f: rows.join('/') + x.f.slice(-2), l: x.l ? String(x.l) : '', m, t: text(x.t), w: text(x.w).slice(0, 30) };
}
export async function cardWords(pic) { const p = await loadParts(), w = p.words[pic.g]; return { title: w.t[KINDS.indexOf(pic.k)][0], question: w.t[KINDS.indexOf(pic.k)][1], side: w.side[pic.f.endsWith('b') ? 1 : 0] }; }

export function drawCard(p, pic) {
  const { S, W, H } = p, px = new Uint8Array((W + 1) * H), at = (x, y) => y * (W + 1) + 1 + x;   // (each row starts with PNG's filter byte, 0)
  const put = (d, from, w, h, x, y) => { for (let r = 0; r < h; r++) px.set(d.subarray(from + r * w, from + (r + 1) * w), at(x, y + r)); };
  // the board
  const flip = pic.f.endsWith('b'), spot = s => { const f = s.charCodeAt(0) - 97, r = 8 - +s[1]; return flip ? [7 - f, 7 - r] : [f, r]; };
  const last = pic.l ? [pic.l.slice(0, 2), pic.l.slice(2)] : [];
  pic.f.split(' ')[0].split('/').forEach((row, r) => { let f = 0;
    for (const c of row) for (let n = +c || 1; n--; f++) {
      const sq = String.fromCharCode(97 + f) + (8 - r), [x, y] = spot(sq), kind = (r + f) % 2 + (last.includes(sq) ? 2 : 0);
      if (+c) for (let i = 0; i < S; i++) px.fill(p.squares[kind], at(x * S, y * S + i), at(x * S + S, y * S + i));
      else put(p.tiles, (('PNBRQK'.indexOf(c.toUpperCase()) + (c > 'Z' ? 6 : 0)) * 4 + kind) * S * S, S, S, x * S, y * S);
    } });
  // the arrows, the longest first (a short one going the same way stays visible on it): a shaft, then a head a little
  // past the middle of its square
  const long = u => Math.hypot(u.charCodeAt(2) - u.charCodeAt(0), u[3] - u[1]);
  pic.m.map((u, k) => [u, k]).sort((a, b) => long(b[0]) - long(a[0])).forEach(([u, k]) => {
    const [a, b] = [spot(u.slice(0, 2)), spot(u.slice(2, 4))].map(q => q.map(v => (v + .5) * S)), len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!len) return;
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, tip = len + .1 * S, neck = tip - .66 * S, half = .11 * S, wide = .33 * S, from = .25 * S, pad = wide + 2;
    for (let y = Math.max(0, Math.min(a[1], b[1]) - pad | 0); y < Math.min(H, Math.max(a[1], b[1]) + pad); y++) for (let x = Math.max(0, Math.min(a[0], b[0]) - pad | 0); x < Math.min(8 * S, Math.max(a[0], b[0]) + pad); x++) {
      const dx = x + .5 - a[0], dy = y + .5 - a[1], along = dx * ux + dy * uy, off = Math.abs(dy * ux - dx * uy);
      const inside = along < neck ? Math.min(half - off, along - from) : Math.min(((tip - along) * .5 - off) * .894, along - neck + .5);
      if (inside > -.5) { const i = at(x, y), c = inside >= .5 ? 7 : Math.round((inside + .5) * 7); px[i] = p.over[(k * 8 + c) * 256 + px[i]]; }
    }
  });
  // the words
  const Z = S / 75, X = Math.round(H + 38 * Z); put(p.logo, 0, p.LW, p.LH, X, Math.round(40 * Z));
  put(p.panels, (LANGS.indexOf(pic.g) * 3 + KINDS.indexOf(pic.k)) * p.PW * p.PH, p.PW, p.PH, X, Math.round(122 * Z));
  const spell = s => { const g = []; let w = 0; for (const c of s.replace(/\u00a0/g, ' ').normalize('NFC')) { const q = p.glyphs[c.codePointAt(0)] || p.glyphs[c.normalize('NFD').codePointAt(0)]; if (q) { g.push(q); w += q.a; } } return [g, w]; };
  const line = (s, y) => {
    let [g, w] = spell(s);
    const dots = p.glyphs[0x2026]; if (w > p.PW) { while (w + dots.a > p.PW) w -= g.pop().a; g.push(dots); }
    let x = X - 2; for (const q of g) { const x0 = Math.round(x); for (let r = 0; r < p.GH; r++) for (let i = 0; i < q.w; i++) { const v = q.d[r * q.w + i]; if (v) px[at(x0 + i, y + r)] = p.ramps[2][v]; } x += q.a; }
  };
  const names = spell(pic.t)[1] > p.PW ? pic.t.replace(' – ', ' –\n').split('\n') : [pic.t];   // (two long names: a line each)
  const rows = [p.words[pic.g].side[flip ? 1 : 0], ...names, pic.w].filter(Boolean); rows.forEach((s, i) => line(s, Math.round(H - (34 + (rows.length - i) * 42) * Z)));
  return px;
}
let crcs = null;
function crc(list) {
  if (!crcs) { crcs = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; crcs[n] = c >>> 0; } }
  let c = 0xffffffff; for (const d of list) for (let i = 0; i < d.length; i++) c = crcs[(c ^ d[i]) & 255] ^ c >>> 8; return (c ^ 0xffffffff) >>> 0;
}
// A light zlib for these flat pictures: each run copies the pixel before or the row above, whichever goes further
// (fixed codes). About ten times quicker than the built-in one, for a file twice as big (the free plan counts time).
let codes = null;
function pack(px, row) {
  if (!codes) {
    const rev = (v, n) => { let r = 0; while (n--) { r = r << 1 | v & 1; v >>= 1; } return r; }, lit = i => i < 144 ? [48 + i, 8] : i < 256 ? [256 + i, 9] : i < 280 ? [i - 256, 7] : [i - 88, 8];
    const L = new Uint32Array(288), N = new Uint8Array(288); for (let i = 0; i < 288; i++) { const [v, n] = lit(i); L[i] = rev(v, n); N[i] = n; }
    const M = new Uint32Array(259), K = new Uint8Array(259); let c = 257, base = 3;   // (a length's code with its extra bits)
    for (let e = 0; e < 6; e++) for (let j = 0; j < (e ? 4 : 8); j++, c++) for (let x = 0; x < 1 << e; x++, base++) if (base < 258) { M[base] = L[c] | x << N[c]; K[base] = N[c] + e; }
    M[258] = L[285]; K[258] = N[285]; codes = { L, N, M, K, rev };
  }
  const { L, N, M, K, rev } = codes, out = new Uint8Array(px.length * 9 / 8 + 64 | 0), end = px.length; let o = 2, hold = 0, n = 0, i = 0;
  let dc = 0, db = 1, de = 0; for (let b = 1, c = 0; c < 30; c++) { const e = c < 4 ? 0 : (c >> 1) - 1; if (row < b + (1 << e)) { dc = c; db = b; de = e; break; } b += 1 << e; }   // (the distance to the row above)
  const up = rev(dc, 5) | row - db << 5, upN = 5 + de, put = (v, k) => { hold |= v << n; n += k; while (n >= 8) { out[o++] = hold & 255; hold >>>= 8; n -= 8; } };
  out[0] = 0x78; out[1] = 1; put(3, 3);   // (one last block, fixed codes)
  while (i < end) {
    const v = px[i], top = Math.min(end, i + 258); let a = i, b = i;
    if (i >= row) while (a < top && px[a] === px[a - row]) a++;
    if (a < top && i && px[i - 1] === v) while (b < top && px[b] === v) b++;
    const m = Math.max(a, b) - i; if (m < 3) { put(L[v], N[v]); i++; continue; }
    put(M[m], K[m]); if (a >= b) put(up, upN); else put(0, 5); i += m;
  }
  put(L[256], N[256]); if (n) out[o++] = hold & 255;
  let s1 = 1, s2 = 0; for (let q = 0; q < end;) { const t = Math.min(end, q + 3800); for (; q < t; q++) { s1 += px[q]; s2 += s1; } s1 %= 65521; s2 %= 65521; }
  out[o++] = s2 >> 8; out[o++] = s2 & 255; out[o++] = s1 >> 8; out[o++] = s1 & 255;
  return out.subarray(0, o);
}
export async function cardPng(pic, p) {
  p = p || await loadParts(); const px = drawCard(p, pic);
  const z = pack(px, p.W + 1);
  const u32 = v => new Uint8Array([v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255]), chunk = (t, d) => { const n = new TextEncoder().encode(t); return [u32(d.length), n, d, u32(crc([n, d]))]; };
  const all = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), ...chunk('IHDR', new Uint8Array([...u32(p.W), ...u32(p.H), 8, 3, 0, 0, 0])), ...chunk('PLTE', p.pal), ...chunk('IDAT', z), ...chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(all.reduce((n, a) => n + a.length, 0)); let o = 0; for (const a of all) { out.set(a, o); o += a.length; } return out;
}
