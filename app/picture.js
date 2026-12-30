// ================= A position from a picture (the explorer's Load a game, its camera) =================
// All on the device, nothing sent: the board found in the picture (picGrid), its 64 squares read by a small network
// (picture-net.bin, made by scripts/picture/), then shown to be checked and corrected (openPicture).
// --- The reading: plain functions on a grey picture { w, h, d } (0 to 255), used as they are by tests/picture_read.js.
const picGrey = (rgba, w, h)=>{ const d = new Float32Array(w * h); for(let i = 0, j = 0; i < d.length; i++, j += 4) d[i] = rgba[j] * .299 + rgba[j + 1] * .587 + rgba[j + 2] * .114; return { w, h, d }; };
function picSums(p){   // (sums over any rectangle at once)
  if(p.s) return p.s; const { w, h, d } = p, W = w + 1, s = p.s = new Float64Array(W * (h + 1));
  for(let y = 0; y < h; y++){ let r = 0; for(let x = 0; x < w; x++){ r += d[y * w + x]; s[(y + 1) * W + x + 1] = s[y * W + x + 1] + r; } }
  return s;
}
// a part of it, resized: each new pixel the average of what it covers
function picCrop(p, x0, y0, cw, ch, W, H){
  const s = picSums(p), w = p.w, h = p.h, o = new Float32Array(W * H), V = w + 1;
  const at = (x, y)=>{ x = Math.max(0, Math.min(w, x)); y = Math.max(0, Math.min(h, y)); const i = Math.min(w - 1, x | 0), j = Math.min(h - 1, y | 0), a = x - i, b = y - j, k = j * V + i;
    return (s[k] * (1 - a) + s[k + 1] * a) * (1 - b) + (s[k + V] * (1 - a) + s[k + V + 1] * a) * b; };
  for(let j = 0; j < H; j++) for(let i = 0; i < W; i++){
    let ax = x0 + cw * i / W, bx = x0 + cw * (i + 1) / W, ay = y0 + ch * j / H, by = y0 + ch * (j + 1) / H;
    if(bx - ax < 1){ const m = (ax + bx) / 2; ax = m - .5; bx = m + .5; } if(by - ay < 1){ const m = (ay + by) / 2; ay = m - .5; by = m + .5; }
    ax = Math.max(0, Math.min(w - 1, ax)); ay = Math.max(0, Math.min(h - 1, ay)); bx = Math.max(ax + .01, Math.min(w, bx)); by = Math.max(ay + .01, Math.min(h, by));
    o[j * W + i] = (at(bx, by) - at(ax, by) - at(bx, ay) + at(ax, ay)) / ((bx - ax) * (by - ay)); }
  return { w:W, h:H, d:o };
}
// The board: its 49 inner corners, where four squares meet, light and dark crosswise, the way they turn alternating from
// one to the next. Every strong corner is tried as a start, with the distances to its neighbours; the 7 by 7 set that
// fits best wins, then is adjusted to its corners. { x, y, sx, sy, score } in the picture's pixels, or null.
function picGrid(p0){
  const k = Math.min(1, 900 / Math.max(p0.w, p0.h)), p = k < 1 ? picCrop(p0, 0, 0, p0.w, p0.h, Math.round(p0.w * k), Math.round(p0.h * k)) : p0, { w, h } = p, s = picSums(p), V = w + 1;
  let best = null;
  for(const r of [3, 6]){
    const R = new Float32Array(w * h), n = r * r, g = r > 3 ? 2 : 1;   // (g: a gap left at the lines, blurred or drawn)
    const box = (x, y)=>(s[(y + r) * V + x + r] - s[y * V + x + r] - s[(y + r) * V + x] + s[y * V + x]) / n;
    for(let y = r + g; y < h - r - g; y++) for(let x = r + g; x < w - r - g; x++){
      const a = box(x - r - g + 1, y - r - g + 1), b = box(x + g, y - r - g + 1), c = box(x - r - g + 1, y + g), d = box(x + g, y + g), m = (a + d - b - c) / 2, q = Math.abs(m) - (Math.abs(a - d) + Math.abs(b - c)) * .6;
      if(q > 3) R[y * w + x] = Math.sign(m) * Math.min(40, q); }
    // the strongest corners, one a place
    const pk = []; for(let y = 4; y < h - 4; y++) for(let x = 4; x < w - 4; x++){ const v = Math.abs(R[y * w + x]); if(v < 5) continue; let top = true;
      for(let j = -3; j <= 3 && top; j++) for(let i = -3; i <= 3; i++){ const u = Math.abs(R[(y + j) * w + x + i]); if(u > v || u===v && (j < 0 || j===0 && i < 0)){ top = false; break; } } if(top) pk.push({ x, y, v:R[y * w + x] }); }
    pk.sort((a, b)=>Math.abs(b.v) - Math.abs(a.v)); const P = pk.slice(0, 700);
    const near = (x, y, e)=>{ let b = 0, bx = 0, by = 0; x = Math.round(x); y = Math.round(y); for(let j = -e; j <= e; j++) for(let i = -e; i <= e; i++){ const X = x + i, Y = y + j; if(X < 0 || Y < 0 || X >= w || Y >= h) continue; const v = R[Y * w + X]; if(Math.abs(v) > Math.abs(b)){ b = v; bx = X; by = Y; } } return [b, bx, by]; };
    const norm = v=>Math.sign(v) * Math.min(1, Math.abs(v) / 12), seen = new Set();
    const fit = (a, S)=>{   // (the lattice through a corner, 13 by 13 around it: its best 7 by 7)
      const M = [], tol = Math.max(1, Math.round(S * .04)); for(let j = -6; j <= 6; j++){ const row = []; for(let i = -6; i <= 6; i++) row.push(norm(near(a.x + i * S, a.y + j * S, tol + (Math.max(Math.abs(i), Math.abs(j)) > 3 ? 1 : 0))[0]) * ((i + j) % 2 ? -1 : 1)); M.push(row); }
      const sg = Math.sign(a.v); for(let j0 = 0; j0 <= 6; j0++) for(let i0 = 0; i0 <= 6; i0++){ let t = 0; for(let j = 0; j < 7; j++) for(let i = 0; i < 7; i++) t += M[j0 + j][i0 + i]; t *= sg;
        const x = a.x + (i0 - 6) * S, y = a.y + (j0 - 6) * S; if(x - S < -S * .2 || y - S < -S * .2 || x + 7 * S > w + S * .2 || y + 7 * S > h + S * .2) continue;   // (whole, in the picture; of two boards, the larger)
        const v = t + 3 * Math.log2(S); if(!best || v > best.v) best = { v, t, S, x, y, sg:sg * ((i0 + j0) % 2 ? -1 : 1), r, R }; } };
    for(const a of P.slice(0, 260)){ const D = new Map();
      for(const b of P){ const dx = b.x - a.x; if(Math.abs(b.y - a.y) > 1 || dx < 11 || dx > Math.min(w, h) / 7.6 || Math.sign(b.v)===Math.sign(a.v)) continue; D.set(dx, 1); }
      for(const S of D.keys()){ const key = S + '|' + Math.round((a.x % S) / 2) + '|' + Math.round((a.y % S) / 2); if(seen.has(key)) continue; seen.add(key); fit(a, S); } }
    if(best && best.t > 40) break;
  }
  if(!best || best.t < 17) return null;
  // adjusted: a straight line through the corners found, across and down
  { const R = best.R, X = [], Y = []; const tol = Math.max(2, Math.round(best.S * .08));
    for(let j = 0; j < 7; j++) for(let i = 0; i < 7; i++){ let b = 0, bx = 0, by = 0; const x = Math.round(best.x + i * best.S), y = Math.round(best.y + j * best.S), sg = best.sg * ((i + j) % 2 ? -1 : 1);
      for(let q = -tol; q <= tol; q++) for(let u = -tol; u <= tol; u++){ const v = (y + q >= 0 && y + q < h && x + u >= 0 && x + u < w ? R[(y + q) * w + x + u] : 0) * sg; if(v > b){ b = v; bx = x + u; by = y + q; } } if(b > 5){ X.push([i, bx]); Y.push([j, by]); } }
    const line = (A, z, S)=>{ let q = A; for(let t = 0; t < 3; t++){ const n = q.length; if(n < 6) return [z, S]; const mi = q.reduce((a, v)=>a + v[0], 0) / n, mv = q.reduce((a, v)=>a + v[1], 0) / n, vv = q.reduce((a, v)=>a + (v[0] - mi) ** 2, 0); if(vv < 4) return [z, S]; S = q.reduce((a, v)=>a + (v[0] - mi) * (v[1] - mv), 0) / vv; z = mv - mi * S; q = A.filter(v=>Math.abs(v[1] - z - v[0] * S) < Math.max(1.5, S * .04)); } return [z, S]; };
    const [x, sx] = line(X, best.x, best.S), [y, sy] = line(Y, best.y, best.S), c = .5;
    return { x:(x - sx + c) / k, y:(y - sy + c) / k, sx:sx / k, sy:sy / k, score:best.t / 49 }; }
}
// the 64 squares, 32 by 32 each, read one after the other from the top left: each one's 13 chances (empty, P N B R Q K, p n b r q k)
function picRead(p, g, net){
  const T = picCrop(p, g.x, g.y, g.sx * 8, g.sy * 8, 256, 256).d, out = [], t = new Float32Array(1024);
  for(let q = 0; q < 64; q++){ const X = (q % 8) * 32, Y = (q >> 3) * 32; for(let j = 0; j < 32; j++) for(let i = 0; i < 32; i++) t[j * 32 + i] = (T[(Y + j) * 256 + X + i] / 255 - .5) * 2; out.push(picNet(t, net)); }
  // (sure of the piece but not of its side, such as a dark grey queen on dark wood: the side of the pieces it is sure of, by the shade of their middle)
  const shade = q=>{ const S = []; for(let j = 13; j < 27; j++) for(let i = 11; i < 21; i++) S.push(T[((q >> 3) * 32 + j) * 256 + (q % 8) * 32 + i]); return S.sort((m, n)=>m - n)[70]; }, best = out.map(e=>e.indexOf(Math.max(...e))), other = c=>c > 6 ? c - 6 : c + 6;
  const usual = w=>{ const S = [...Array(64).keys()].filter(q=>best[q] && best[q] < 7===w && out[q][best[q]] > .93).map(shade).sort((m, n)=>m - n); return S.length > 2 ? S[S.length >> 1] : null; }, W = usual(true), B = usual(false);
  if(W!==null && B!==null && W - B > 60) out.forEach((e, q)=>{ const c = best[q], o = other(c); if(!c || e[c] > .93 || e[o] < .04 || e[c] + e[o] < .85) return; const v = shade(q); if(Math.abs(v - W) < Math.abs(v - B)===c > 6) [e[c], e[o]] = [e[o], e[c]]; });
  return out;
}
function picNet(t, N){
  let h = t, W = 32, C = 1;
  for(let l = 0; l < 5; l++){ const { k, b, o } = N[l], out = new Float32Array(W * W * o);   // (3 by 3, then what's below 0 dropped)
    for(let y = 0; y < W; y++) for(let x = 0; x < W; x++){ const z = (y * W + x) * o; for(let c = 0; c < o; c++) out[z + c] = b[c];
      for(let j = -1; j <= 1; j++){ if(y + j < 0 || y + j >= W) continue; for(let i = -1; i <= 1; i++){ if(x + i < 0 || x + i >= W) continue; const a = ((y + j) * W + x + i) * C, kk = ((j + 1) * 3 + i + 1) * C * o;
        for(let e = 0; e < C; e++){ const v = h[a + e]; if(!v) continue; const ke = kk + e * o; for(let c = 0; c < o; c++) out[z + c] += v * k[ke + c]; } } }
      for(let c = 0; c < o; c++) if(out[z + c] < 0) out[z + c] = 0; }
    h = out; C = o;
    if(l % 2===0){ const V = W / 2, m = new Float32Array(V * V * C); for(let y = 0; y < V; y++) for(let x = 0; x < V; x++) for(let c = 0; c < C; c++){ const a = (y * 2 * W + x * 2) * C + c; m[(y * V + x) * C + c] = Math.max(h[a], h[a + C], h[a + W * C], h[a + W * C + C]); } h = m; W = V; } }
  for(let l = 5; l < 7; l++){ const { k, b, o } = N[l], n = h.length, out = Float32Array.from(b); for(let e = 0; e < n; e++){ const v = h[e]; if(v) for(let c = 0; c < o; c++) out[c] += v * k[e * o + c]; } if(l===5) for(let c = 0; c < o; c++) if(out[c] < 0) out[c] = 0; h = out; }
  const mx = Math.max(...h), e = h.map(v=>Math.exp(v - mx)), sum = e.reduce((a, v)=>a + v, 0); return e.map(v=>v / sum);
}
// (the file: each layer's weights on 8 bits with a scale for each output, then its offsets)
function picWeights(buf){
  const S = [[9, 1, 16], [9, 16, 24], [9, 24, 32], [9, 32, 48], [9, 48, 64], [1, 1024, 64], [1, 64, 13]], N = []; let at = 0;
  for(const [a, i, o] of S){ const sc = new Float32Array(buf.slice(at, at + o * 4)); at += o * 4; const b = new Float32Array(buf.slice(at, at + o * 4)); at += o * 4; const n = a * i * o, q = new Int8Array(buf, at, n), k = new Float32Array(n); for(let z = 0; z < n; z++) k[z] = q[z] * sc[z % o]; at = (at + n + 3) & ~3; N.push({ k, b, o }); }
  return N;
}
// --- end of the reading
// --- The screen: the picture read, shown as a board to check. A square tapped, then its piece; who is to move and who can
// still castle asked only when they aren't plain from the picture (a king in check, the last move's two squares lit).
let picNetP = null;
const picLoadNet = ()=>picNetP = picNetP || fetch('picture-net.bin?v=1').then(r=>{ if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(picWeights).catch(e=>{ picNetP = null; throw e; });
const PIC_P = ['', 'P', 'N', 'B', 'R', 'Q', 'K', 'p', 'n', 'b', 'r', 'q', 'k'], PIC_MAX = 2200;
const PIC_CAMERA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/></svg>';
const PIC_EDIT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4.5L16.5 4a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19 4 20zM14 6.5l3.5 3.5"/></svg>';
// the two squares the last move left lit, if the picture shows them: the only two whose ground stands apart from the others of their colour
function picLit(rgba, w, h, g){
  const at = q=>{ const X = g.x + (q % 8) * g.sx, Y = g.y + (q >> 3) * g.sy, S = [];   // (its two sides, mostly clear of the piece: the middle value)
    for(const [u, v] of [[.06, .3], [.94, .3], [.06, .42], [.94, .42], [.06, .55], [.94, .55], [.06, .66], [.94, .66]]){ const x = Math.round(X + u * g.sx), y = Math.round(Y + v * g.sy); if(x < 0 || y < 0 || x >= w || y >= h) continue; const i = (y * w + x) * 4; S.push([rgba[i], rgba[i + 1], rgba[i + 2]]); }
    return [0, 1, 2].map(c=>{ const a = S.map(z=>z[c]).sort((m, n)=>m - n); return a[a.length >> 1]; }); };
  const A = [...Array(64).keys()].map(at), dist = (a, b)=>Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), out = [];
  for(const p of [0, 1]){ const Q = [...Array(64).keys()].filter(q=>((q >> 3) + q) % 2===p), md = [0, 1, 2].map(c=>Q.map(q=>A[q][c]).sort((m, n)=>m - n)[16]), D = Q.map(q=>[dist(A[q], md), q]).sort((m, n)=>m[0] - n[0]), usual = D[22][0];
    for(const [d, q] of D) if(d > Math.max(24, usual * 3)) out.push(q); }
  return out.length===2 ? out : null;
}
// The position as set: { sq: 64 pieces from the picture's top left, flip: Black at the bottom, turn, castle, ep }
const picName = (q, flip)=>flip ? 'hgfedcba'[q % 8] + ((q >> 3) + 1) : 'abcdefgh'[q % 8] + (8 - (q >> 3));
const picAt = (P, n)=>{ const f = 'abcdefgh'.indexOf(n[0]), r = +n[1]; return P.sq[P.flip ? (r - 1) * 8 + 7 - f : (8 - r) * 8 + f]; };
function picFen(P, turn){
  const S = P.flip ? P.sq.slice().reverse() : P.sq, rows = []; for(let r = 0; r < 8; r++){ let t = '', n = 0; for(let c = 0; c < 8; c++){ const p = S[r * 8 + c]; if(!p) n++; else { t += (n || '') + p; n = 0; } } rows.push(t + (n || '')); }
  const can = picCastles(P), c = ['K', 'Q', 'k', 'q'].filter(k=>can.includes(k) && !P.no.has(k)).join('') || '-';
  return `${rows.join('/')} ${turn} ${c} ${P.ep && P.ep.t===turn ? P.ep.s : '-'} 0 1`;
}
const picCastles = P=>[['K', 'e1', 'h1'], ['Q', 'e1', 'a1'], ['k', 'e8', 'h8'], ['q', 'e8', 'a8']].filter(([k, a, b])=>{ const w = k===k.toUpperCase(); return picAt(P, a)===(w ? 'K' : 'k') && picAt(P, b)===(w ? 'R' : 'r'); }).map(x=>x[0]);
// (what's wrong with it, or the side that must be to move: { err } or { must })
function picCheck(P){
  const n = c=>P.sq.filter(x=>x===c).length;
  if(n('K')!==1 || n('k')!==1) return { err:'One king per side.' };
  const inC = c=>{ const g = new Chess(); return g.load(picFen({ ...P, ep:null }, c)) && g.in_check(); }, w = inC('w'), b = inC('b');
  return w && b ? { err:'Both kings are in check.' } : w ? { must:'w' } : b ? { must:'b' } : {};
}
function picGuess(P, lit){
  // which side is at the bottom: the pawns, else the kings, else all the pieces
  const row = t=>{ const Q = P.sq.map((x, q)=>t.test(x) ? q >> 3 : -1).filter(x=>x >= 0); return Q.length ? Q.reduce((a, b)=>a + b, 0) / Q.length : null; };
  const d = (a, b, k)=>a==null || b==null ? 0 : (a - b) * k; P.flip = d(row(/P/), row(/p/), 2) + d(row(/K/), row(/k/), 1) + d(row(/[NBRQ]/), row(/[nbrq]/), 1) < 0;
  P.turn = null; P.ep = null;
  if(lit && !P.sq[lit[0]]!==!P.sq[lit[1]]){ const [from, to] = P.sq[lit[0]] ? [lit[1], lit[0]] : lit, x = P.sq[to], w = x===x.toUpperCase(); P.turn = w ? 'b' : 'w';
    const a = picName(from, P.flip), b = picName(to, P.flip);   // (a pawn's two steps: it can be taken in passing, by a pawn beside it)
    if(/p/i.test(x) && a[0]===b[0] && a[1]===(w ? '2' : '7') && b[1]===(w ? '4' : '5') && [to - 1, to + 1].some(q=>q >> 3===to >> 3 && P.sq[q]===(w ? 'p' : 'P'))) P.ep = { t:P.turn, s:a[0] + (w ? 3 : 6) }; }
}
// (what was read, made a possible position: one king a side, the likeliest; no pawn on the first or last rank.)
function picSettle(R){
  const E = R.map((e, q)=>{ const x = Array.from(e); if(q < 8 || q > 55) x[1] = x[7] = 0; return x; }), top = x=>x.indexOf(Math.max(...x));
  let w = -1; for(const k of [6, 12]){ let b = -1; E.forEach((x, q)=>{ if(q!==w && top(x)===k && (b < 0 || x[k] > E[b][k])) b = q; }); E.forEach((x, q)=>{ if(q!==b) x[k] = 0; }); if(k===6) w = b; }
  return E.map(x=>PIC_P[top(x)]);
}
async function openPicture(file){
  if(document.getElementById('ppModal')) return;
  const div = document.createElement('div'); div.className = 'modal-backdrop'; div.id = 'ppModal'; div.dataset.scr = screen;
  div.innerHTML = `<div class="modal-backdrop-inner"><div class="modal-box pp-box" role="dialog" aria-label="Position from a picture"><h3>Position from a picture</h3><div class="pp-in"><p class="pp-note">Reading the picture…</p></div></div></div>`;
  document.body.appendChild(div);
  const box = div.querySelector('.pp-in'), close = ()=>div.remove(), deep = on=>{ if(on) div.dataset.deep = 1; else delete div.dataset.deep; syncHistory(); }, alive = ()=>div.isConnected, act = (go, off)=>`<div class="modal-actions"><button class="btn secondary" id="ppClose">Cancel</button>${go ? `<button class="btn" id="ppGo"${off ? ' disabled' : ''}>${go}</button>` : ''}</div>`;
  const fail = t=>{ box.innerHTML = `<p class="pp-note">${t}</p>${act('')}`; document.getElementById('ppClose').onclick = close; };
  let cv, px, grey, net, back = close; div.onclick = e=>{ if(e.target===div && !e.isTrusted) back(); };   // (the phone's Back, as Cancel; a tap outside does nothing: it would lose what was corrected)
  try{
    const url = URL.createObjectURL(file), im = new Image(); im.src = url; await im.decode(); URL.revokeObjectURL(url);
    const k = Math.min(1, PIC_MAX / Math.max(im.naturalWidth, im.naturalHeight)); cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    const c = cv.getContext('2d', { willReadFrequently:true }); c.imageSmoothingQuality = 'high'; c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(im, 0, 0, cv.width, cv.height); px = c.getImageData(0, 0, cv.width, cv.height).data; grey = picGrey(px, cv.width, cv.height);
  }catch(e){ if(alive()) fail("That picture can't be opened."); return; }
  try{ net = await picLoadNet(); }catch(e){ if(alive()) fail('The reader could not be loaded: check your connection.'); return; }
  if(!alive()) return;
  // --- the frame placed by hand (no board found, or the wrong one)
  const frame = (g, undo)=>{   // (undo: back to the board as it was)
    back = undo ? ()=>{ deep(false); undo(); } : close; if(undo) deep(true);
    const m = Math.min(cv.width, cv.height) * .8; let f = g ? { x:g.x, y:g.y, w:g.sx * 8, h:g.sy * 8 } : { x:(cv.width - m) / 2, y:(cv.height - m) / 2, w:m, h:m };
    box.innerHTML = `<p class="pp-note">${undo ? '' : 'No board found. '}Drag the corners onto the board's.</p><div class="pp-pic"><div class="pp-fr"><i data-c="0"></i><i data-c="1"></i></div></div><div class="pp-end">${act('Read it')}</div>`;
    const pic = box.querySelector('.pp-pic'), fr = box.querySelector('.pp-fr'); pic.prepend(cv);
    const draw = ()=>{ fr.style.cssText = `left:${f.x / cv.width * 100}%; top:${f.y / cv.height * 100}%; width:${f.w / cv.width * 100}%; height:${f.h / cv.height * 100}%`; }; draw();
    pic.onpointerdown = e=>{ const r = cv.getBoundingClientRect(), s = cv.width / r.width, X = v=>(v.clientX - r.left) * s, Y = v=>(v.clientY - r.top) * s, x0 = X(e), y0 = Y(e), f0 = { ...f }, near = (a, b)=>Math.hypot(a - x0, b - y0) < 34 * s;
      const c = near(f.x, f.y) ? 0 : near(f.x + f.w, f.y + f.h) ? 1 : x0 > f.x && x0 < f.x + f.w && y0 > f.y && y0 < f.y + f.h ? 2 : -1; if(c < 0) return; e.preventDefault(); try{ pic.setPointerCapture(e.pointerId); }catch(z){}
      pic.onpointermove = v=>{ const dx = X(v) - x0, dy = Y(v) - y0, lim = (z, a, b)=>Math.max(a, Math.min(b, z));
        if(c===2) f = { ...f0, x:lim(f0.x + dx, 0, cv.width - f0.w), y:lim(f0.y + dy, 0, cv.height - f0.h) };
        else if(c) f = { ...f0, w:lim(f0.w + dx, 80, cv.width - f0.x), h:lim(f0.h + dy, 80, cv.height - f0.y) };
        else { const x = lim(f0.x + dx, 0, f0.x + f0.w - 80), y = lim(f0.y + dy, 0, f0.y + f0.h - 80); f = { x, y, w:f0.x + f0.w - x, h:f0.y + f0.h - y }; } draw(); };
      pic.onpointerup = pic.onpointercancel = ()=>{ pic.onpointermove = null; }; };
    document.getElementById('ppClose').onclick = ()=>back(); document.getElementById('ppGo').onclick = ()=>{ if(undo) deep(false); read({ x:f.x, y:f.y, sx:f.w / 8, sy:f.h / 8 }); };
  };
  // --- the board to check
  const read = g=>{
    const R = picRead(grey, g, net), sq0 = picSettle(R), P = { sq:sq0.slice(), no:new Set(), sel:null };
    picGuess(P, picLit(px, cv.width, cv.height, g));
    const crop = document.createElement('canvas'); crop.width = crop.height = 480; { const c = crop.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(cv, g.x, g.y, g.sx * 8, g.sy * 8, 0, 0, 480, 480); }
    const pc = p=>p ? `<span class="${p===p.toUpperCase() ? 'piece-w' : 'piece-b'} pc pc-${p===p.toUpperCase() ? 'w' : 'b'}${p.toUpperCase()}">${PIECES[p]}</span>` : '';
    // upright, anything still too tall (a bigger text size): the board gives up that much, and keeps the size it got
    let small = null;   // { w, at }: its width, for a screen this wide
    const fit = ()=>{ const c = box.querySelector('.pp-cols'), m = box.closest('.modal-box'); if(!c || !m || innerWidth > innerHeight) return;
      if(small && small.at===innerWidth) c.style.setProperty('--ppb', small.w + 'px');
      const over = m.scrollHeight - m.clientHeight; if(over < 1) return;
      small = { w: Math.max(160, Math.floor(c.querySelector('.pp-board').getBoundingClientRect().width - over)), at: innerWidth }; c.style.setProperty('--ppb', small.w + 'px'); };
    const draw = ()=>{ back = close;
      const ck = picCheck(P), turn = ck.must || P.turn, can = picCastles(P), edge = P.sel!=null && (P.sel < 8 || P.sel > 55);
      const tog = (id, c, t, cls)=>`<button class="btn secondary pp-tog${cls || ''}" id="${id}"${cls===' must' ? ' disabled' : ''}><i class="${c || 'none'}" aria-hidden="true"></i><span>${t}</span></button>`;   // (a tap: the other side)
      box.innerHTML = `<div class="pp-cols"><div class="board pp-board">${P.sq.map((p, q)=>{ const n = picName(q, P.flip); return `<button class="sq ${((q >> 3) + q) % 2 ? 'dark' : 'light'}${P.sel===q ? ' selected' : ''}" data-q="${q}" aria-label="${n}">${q > 55 ? `<span class="coord coord-f">${n[0]}</span>` : ''}${q % 8===7 ? `<span class="coord coord-r">${n[1]}</span>` : ''}${pc(p)}</button>`; }).join('')}</div>
        <div class="pp-pal${P.sel==null ? ' off' : ''}">${[...'KQRBNP', '', ...'kqrbnp'].map(p=>`<button data-p="${p}"${P.sel==null || edge && /p/i.test(p) ? ' disabled' : ''} aria-label="${p ? '' : 'Empty square'}">${pc(p) || '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'}</button>`).join('')}</div>
        <div class="pp-orig"><button id="ppFrame" aria-label="Adjust the frame" title="Adjust the frame"><span class="pp-edit">${PIC_EDIT}</span></button></div>
        <div class="pp-opts">${tog('ppFlip', P.flip ? 'b' : 'w', P.flip ? 'Seen from Black' : 'Seen from White')}${tog('ppTurn', turn, !turn ? "Who's to move?" : turn==='w' ? 'White to move' : 'Black to move', ck.must ? ' must' : turn || ck.err ? '' : ' ask')}${['K', 'k'].map(c=>{ return `<span class="pp-side" role="group" aria-label="Can castle">${pc(c)}${(c==='K' ? ['K', 'Q'] : ['k', 'q']).map(k=>{ const ok = can.includes(k), on = ok && !P.no.has(k); return `<button class="chip-btn${on ? ' on' : ''}" aria-pressed="${on}" data-k="${k}"${ok ? '' : ' disabled'} aria-label="${c==='K' ? 'White' : 'Black'} ${/k/i.test(k) ? 'O-O' : 'O-O-O'}" data-no-i18n>${/k/i.test(k) ? 'O-O' : 'O-O-O'}</button>`; }).join('')}</span>`; }).join('')}</div>
        <div class="pp-end"><p class="pp-err" role="status">${ck.err || ''}</p>${act('Load', ck.err || !turn)}</div></div>`;
      document.getElementById('ppFrame').prepend(crop); fit(); requestAnimationFrame(fit);   // (again once translated)
      box.querySelectorAll('[data-q]').forEach(b=>b.onclick = ()=>{ const q = +b.dataset.q; P.sel = P.sel===q ? null : q; draw(); });
      box.querySelectorAll('[data-p]').forEach(b=>b.onclick = ()=>{ const p = b.dataset.p; if(/k/i.test(p)) P.sq = P.sq.map(x=>x===p ? '' : x);   // (one king a side: it moves there)
        P.sq[P.sel] = p; P.sel = null; P.ep = null; draw(); });
      document.getElementById('ppFlip').onclick = ()=>{ P.flip = !P.flip; P.ep = null; draw(); };
      document.getElementById('ppTurn').onclick = ()=>{ P.turn = turn==='w' ? 'b' : 'w'; draw(); };
      box.querySelectorAll('[data-k]').forEach(b=>b.onclick = ()=>{ const k = b.dataset.k; P.no.has(k) ? P.no.delete(k) : P.no.add(k); draw(); });
      document.getElementById('ppFrame').onclick = ()=>frame(g, draw); document.getElementById('ppClose').onclick = close;
      document.getElementById('ppGo').onclick = ()=>{ const fen = picFen(P, turn); stat('pic', { a:'load', n1:P.sq.filter((x, q)=>x!==sq0[q]).length }); close();   // (usage: never the picture nor the position)
        const ret = explorer && explorer.ret; explorer = null; explorerInit(); Object.assign(explorer, { fens:[fen], flip:P.flip, ret:ret || null, source:'From a picture' }); helpVisible = false; selSquare = null; promoPending = null; screen = 'explorer'; render(); };
    };
    draw();
  };
  const g = picGrid(grey); stat('pic', { a:g ? 'read' : 'none' }); if(g) read(g); else frame(null);
}
