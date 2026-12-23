// ---- A starter repertoire (the beta): the common lines of one opening at once (the rules: repStarterLinesX).
const REP_STARTER_MAX = 20;
// (the common lines' rules, the wizard's file and Import alike: repStarterLinesX)
// (one short look a position, yours or theirs, as you'd do in the explorer: half a second while you wait, a second for the
// owner's builder. Three seconds chose no better, 59 positions against a 5 second search, 23 December 2026: 0.01 of a pawn
// lost on average either way)
const REP_LIVE_MS = 500, REP_BUILD_MS = 1000;
const REP_OWN_CLOSE = 20;   // (your move: the moves within 0.2 of a pawn of the engine's best, a close call: the most played)
const REP_LAYER_DEF = 1, REP_LAYER_NAMES = ['Core', 'Solid', 'Advanced'];
// (each depth's name in the language shown: "Advanced" is a pawn's elsewhere)
const repLayerNm = i=>L({ en:REP_LAYER_NAMES, fr:['Essentiel', 'Solide', 'Avancé'], de:['Kern', 'Solide', 'Erweitert'], es:['Esencial', 'Sólido', 'Avanzado'], it:['Base', 'Solido', 'Avanzato'] })[i];
// (the complete list, Advanced: their replies met in this share of the opening's games or more, 30 lines at most (22-23 on
// average for the wizard's 24, 21 December 2026); Core a third of it, Solid two thirds, whatever its size)
const REP_SHARE = 0.0195, REP_MID_LINES = 22, REP_MAX_LINES = 30;
// (how often a reply must be met to be the next line: more, the more lines the opening has already, so that one with few
// good replies and one with many come out about the same size)
const repShareAt = lines=>REP_SHARE * Math.pow(lines / REP_MID_LINES, 3);
const REP_PRIOR = 200, REP_END_PLY = 24;   // (the engine's view of their replies counts as this many games: it leads where few are played, the games where many are)
// (how deep at most, as in those studies: the main line 8 moves, the others 6; a few moves past an opening's own first
// moves when they're long; past it, only to finish an exchange or answer a check)
const repEndAt = (base, w)=>w >= 0.999 ? Math.max(16, base.length + 6) : Math.max(12, base.length + 4);
function repLoud(sans, g){   // (a check, or a capture that can be taken back at once: not a place to stop)
  const last = sans.length && sans[sans.length - 1]; if(!last) return false;
  if(/[+#]/.test(last)) return true;
  const to = (last.match(/x([a-h][1-8])/) || [])[1]; if(!to || !g) return !!to;
  return g.moves({ verbose:true }).some(m=>m.to===to && m.captured);
}
const repPopAt = fen=>opPop.get(fen.split(' ').slice(0, 4).join(' ')) || null;
// (the engine's top moves, a short search; with sound = true, those within 0.8 of a pawn of its best: a short search
// ranks theory's main moves close together)
async function repEngineTop(fen, n, sound, ms = 1500){
  if(sfState==='error') return [];
  if(sfState!=='ready') await repWait(()=>sfState==='ready' || sfState==='error' ? true : null, 30000);
  const r = await repEval(fen, { multipv:n, movetime:ms, depth:LIVE_DEPTH });
  if(evalFailed(r) || !r.lines || !r.lines.length) return [];
  const v = l=>l.mate!=null ? Math.sign(l.mate) * 1e4 : l.cp, best = v(r.lines[0]);
  // (sound: within 0.8 of a pawn of the best, or the margin given)
  return r.lines.slice(0, n).filter(l=>!sound || best - v(l) <= (sound===true ? 80 : sound)).map(l=>{ const m = new Chess(fen).move({ from:l.uci.slice(0, 2), to:l.uci.slice(2, 4), promotion:l.uci[4] || undefined }); return m && m.san; }).filter(Boolean);
}
// (the named lines from its first moves, by position: two move orders to the same place, one node (3. Nd2 and 3. Nc3
// both reach the Classical's 4... Bf5); each node: its moves on, and how many named lines go through it)
let repGraphAll = null;
function repNamedGraph(){   // (all of them, once: any opening's moves found from its position, whatever the move order)
  if(repGraphAll) return repGraphAll;
  const cat = openingCatalog(), nodes = new Map(), node = k=>{ if(!nodes.has(k)) nodes.set(k, { k:new Map(), w:0 }); return nodes.get(k); };
  for(const sans of cat.best.values()){
    const g = new Chess(), seen = new Set();
    for(const m of sans){ const a = repKey(g.fen()); if(!g.move(m)) break; const b = repKey(g.fen()), n = node(a); n.k.set(m, b); if(!seen.has(a)){ n.w++; seen.add(a); } }
    const e = repKey(g.fen()); if(!seen.has(e)) node(e).w++; }
  return repGraphAll = nodes;
}
// (a position's moves on through the named lines, the most played first, with their games: Lichess's, or as many per
// named line as the known moves here)
function repNamedMoves(nodes, fen){
  const n = nodes.get(repKey(fen)) || { k:new Map(), w:0 }, w = m=>{ const x = nodes.get(n.k.get(m)); return x ? x.w : 0; };
  const kids = [...n.k.keys()], pop = repPopAt(fen) || {}, known = kids.filter(m=>pop[m]);
  const per = known.length ? known.reduce((a, m)=>a + pop[m], 0) / Math.max(1, known.reduce((a, m)=>a + w(m), 0)) : 1, sc = m=>pop[m] || per * w(m);
  return { kids:kids.sort((a, b)=>sc(b) - sc(a)), sc };
}
// (an opening's common lines built here: signed in with Lichess, every move as played there; otherwise the engine's
// sound moves; either way the complete tree, kept on the device, and the depth asked)
const REP_TREE_V = 17;   // (a rule changed: the lines kept on devices worked out again)
async function repStarterLines(c, base, onStep, layer = REP_LAYER_DEF){
  const lich = !!(lichessAuth && lichessAuth.token), pre = Object.assign(await repStarterLinesX(c, repStarterBases(c, base), onStep, null, lich ? repMixMoves : async ()=>Object.assign([], { eng:true })), { eng:lich ? undefined : 1, v:REP_TREE_V });   // (without Lichess: the engine's moves, the same rules)
  repStarters = repStarters || {}; repStarters[c + '|' + base.join(' ')] = pre; repStarterN.clear();   // (its depths, as for the openings worked out ahead)
  try{ const T = JSON.parse(localStorage.getItem('cst.repTrees') || '{}'); T[c + '|' + base.join(' ')] = pre; localStorage.setItem('cst.repTrees', JSON.stringify(T)); }catch(e){}   // (kept on this device)
  return repStarterLayer(pre, layer);
}
// The same from Lichess's games, every move (not only the named ones): blitz, rapid and classical games from the
// position, asked one at a time (a pause when Lichess asks for one), kept (repXDb) so a build can go on where it
// stopped.
let repXPop = null, repXPause = 0;
// (kept in the browser's database, not in its small storage (5 MB for everything), which they filled: what was saved
// after them was lost at the next refresh)
const repXDb = (mode, f)=>new Promise((ok, no)=>{ const o = indexedDB.open('cst-figures', 1); o.onupgradeneeded = ()=>o.result.createObjectStore('kv'); o.onerror = ()=>no(o.error);
  o.onsuccess = ()=>{ const db = o.result, t = db.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = ()=>{ db.close(); ok(q.result); }; t.onerror = t.onabort = ()=>{ db.close(); no(t.error); }; }; });
let repXPopP = null;
function repXLoad(){ return repXPopP = repXPopP || (async()=>{ let d = null, old = null; try{ d = await repXDb('readonly', s=>s.get('stpop')); }catch(e){}
  try{ old = JSON.parse(localStorage.getItem('cst.stpop') || 'null'); }catch(e){}
  repXPop = new Map(Object.entries(Object.assign({}, old, d))); if(old){ try{ await repXDb('readwrite', s=>s.put(Object.fromEntries(repXPop), 'stpop')); localStorage.removeItem('cst.stpop'); repSave(); }catch(e){} }   // (moved there; the room it leaves: your repertoire saved again)
  return repXPop; })(); }
let repXSaveT = 0;
const repXSave = ()=>{ clearTimeout(repXSaveT); repXSaveT = setTimeout(()=>{ repXDb('readwrite', s=>s.put(Object.fromEntries(repXPop), 'stpop')).catch(()=>{}); }, 1000); };
async function repXMoves(fen, onWait){   // (its moves, the most played first: [san, games]; null: Lichess not reached)
  const P = await repXLoad(), k = fen.split(' ').slice(0, 4).join(' ');
  if(P.has(k)) return P.get(k);
  for(let tries = 0; tries < 6; tries++){
    const wait = repXPause - Date.now(); if(wait > 0){ onWait && onWait(Math.ceil(wait / 1000)); await new Promise(r=>setTimeout(r, wait)); }
    try{
      const r = await fetch(`https://explorer.lichess.ovh/lichess?variant=standard&fen=${encodeURIComponent(fen)}&speeds=blitz,rapid,classical&moves=12&topGames=0&recentGames=0`, { headers:{ Authorization:'Bearer ' + lichessAuth.token } });
      if(r.status===429){ repXPause = Date.now() + 61000; continue; }
      if(!r.ok){ await new Promise(r=>setTimeout(r, 3000)); continue; }
      const d = await r.json(), mv = (d.moves || []).filter(m=>m.san).map(m=>[m.san, (m.white || 0) + (m.draws || 0) + (m.black || 0)]).sort((a, b)=>b[1] - a[1]);
      P.set(k, mv); repXSave(); return mv;
    }catch(e){ await new Promise(r=>setTimeout(r, 3000)); }
  }
  return null;
}
// (a position's opening name, whatever the order of moves that reached it: the named line ending there, the shortest)
function repNameAtPos(fen){
  if(!repPosNames) repPosNamesBuild();
  return repPosNames.get(repKey(fen)) || null;
}
// (built once: the named openings' tree walked with one board, each move played once and taken back (not every line
// replayed from the start); the shortest line naming a position wins. Built in the page's quiet time after it opens, so
// opening the trainer doesn't wait for it)
let repPosJob = null;   // (the walk under way, piece by piece in quiet time: its board, what's left, what's found)
function repPosNamesStep(until){
  if(!repPosJob){ const root = openingRoot(); repPosJob = { g:new Chess(), m:new Map(), depth:new Map(), stack:[{ n:root, keys:Object.keys(root.k || {}), i:0, d:0 }] }; }
  const J = repPosJob, g = J.g;
  while(J.stack.length){
    if(until && performance.now() > until) return false;
    const top = J.stack[J.stack.length - 1];
    if(top.i >= top.keys.length){ J.stack.pop(); if(J.stack.length) g.undo(); continue; }
    const san = top.keys[top.i++], k = top.n.k[san]; if(!g.move(san)) continue;
    if(k.name){ const key = repKey(g.fen()); if(!J.m.has(key) || J.depth.get(key) > top.d + 1){ J.m.set(key, k.name); J.depth.set(key, top.d + 1); } }
    J.stack.push({ n:k, keys:Object.keys(k.k || {}), i:0, d:top.d + 1 });
  }
  repPosNames = J.m; repPosJob = null; return true;
}
function repPosNamesBuild(){ repPosNamesStep(0); }   // (needed now: the rest at once)
function repPosNamesIdle(){ if(repPosNames) return; const t0 = performance.now(); if(repPosNamesStep(t0 + 25)) return; (window.requestIdleCallback || setTimeout)(repPosNamesIdle); }
// (without Lichess, the engine's moves instead of the games': its sound moves (within 0.8 of a pawn of its best),
// weighted as if played, the better the more (each 0.3 of a pawn lost, about a third as often): the same rules, the
// same depths, without how often people play them)
const repEngMemo = new Map();
// Import's openings, worked out while you wait: Lichess's games never hold them up. A position it doesn't answer in 4
// seconds, or while it asks for a pause (a minute), goes on without its games: the engine alone decides there, as it does
// everywhere without Lichess (eng), left alone for 10 minutes after two such in a row.
let repXDown = 0, repXLate = 0, repXPatience = 4000;
async function repMixMoves(fen){
  const P = await repXLoad(), k = fen.split(' ').slice(0, 4).join(' '), none = ()=>Object.assign([], { eng:true });
  if(P.has(k)) return P.get(k);
  if(Date.now() - repXDown < 600000) return none();
  if(repXPause > Date.now()) return [];
  const mv = await Promise.race([repXMoves(fen), new Promise(r=>setTimeout(r, repXPatience, 'late'))]);
  if(mv && mv!=='late'){ repXLate = 0; return mv; }
  if(mv===null || repXPause <= Date.now() && ++repXLate >= 2){ repXDown = Date.now(); repXLate = 0; return none(); }
  return [];
}
async function repEngMoves(fen, ms = REP_LIVE_MS){
  const k = fen.split(' ').slice(0, 4).join(' '); if(repEngMemo.has(k)) return repEngMemo.get(k);
  if(sfState!=='ready') await repWait(()=>sfState==='ready' || sfState==='error' ? true : null, 30000);
  const ask = ()=>repEval(fen, { multipv:5, movetime:ms, depth:LIVE_DEPTH }), none = r=>evalFailed(r) || !r.lines || !r.lines.length; let r = await ask(); if(none(r)) r = await ask();   // (a search that failed: once more)
  if(none(r)){ return Object.assign([], { eng:true }); }
  const v = l=>l.mate!=null ? Math.sign(l.mate) * 1e4 : l.cp, best = v(r.lines[0]);
  const good = r.lines.filter(l=>best - v(l) <= 80).map(l=>{ const m = new Chess(fen).move({ from:l.uci.slice(0, 2), to:l.uci.slice(2, 4), promotion:l.uci[4] || undefined }); return m && [m.san, Math.exp(-(best - v(l)) / 30)]; }).filter(Boolean);
  const sum = good.reduce((a, m)=>a + m[1], 0), out = good.map(m=>[m[0], Math.round(1e6 * m[1] / sum)]);
  out.eng = true; out.best = best; out.sum = sum; repEngMemo.set(k, out); return out;
}
// (more replies than its 5 best can be good: those people play, asked about together in one more look; the good ones added)
async function repPlayedGood(fen, good, sans, ms){
  const uci = m=>{ const x = new Chess(fen).move(m); return x && x.from + x.to + (x.promotion || ''); }, by = new Map(sans.map(m=>[uci(m), m]));
  const r = await repEval(fen, { searchmoves:[...by.keys()].join(' '), movetime:ms, depth:LIVE_DEPTH }); if(evalFailed(r) || !r.lines) return good;
  const v = l=>l.mate!=null ? Math.sign(l.mate) * 1e4 : l.cp, more = r.lines.filter(l=>by.has(l.uci) && good.best - v(l) <= 80).map(l=>[by.get(l.uci), Math.round(1e6 * Math.exp(-Math.max(0, good.best - v(l)) / 30) / good.sum)]);
  return Object.assign(good.concat(more), { eng:true, best:good.best, sum:good.sum });
}
// An opening's common lines, one way for all: the wizard's file (the owner's builder) and Import; only where the moves'
// weights come from differs (moves: Lichess's games, or none when it isn't reached). Whatever your repertoire has already.
//  - yours: one move a position: the engine's best that stays in the opening, or the most played within 0.2 of a pawn;
//  - theirs (decided 22 December 2026): the good replies (within 0.8 of a pawn of the engine's best: its 5 best, and any
//    other played often: the Ruy Lopez's 3… d6), and the most
//    played one, good or not; no other. Between them, the games decide which come first, the engine where few are played
//    (REP_PRIOR); the engine's best weighed as half its position at least;
//  - the depths: those replies met often enough (repShareAt), about 22 lines, 30 at most: Advanced; the first third of them opened,
//    Core, two thirds, Solid, each depth going on from the one before;
//  - a line goes on through their first reply, however few the games, to move 8 for the main line, 6 for
//    the others (repEndAt), further to finish an exchange or answer a check; it ends at a position another line goes
//    on from already.
// bases: the first moves, one way or more (the London after 1… d5 and 1… Nf6). Gives { l:[[line, weight]] (Advanced),
// lv:[Core, Solid] }.
async function repStarterLinesX(c, bases, onStep, onWait, moves = repXMoves){
  if(typeof bases[0]==='string') bases = [bases];
  const chosen = new Map(), at = sans=>{ const g = new Chess(); for(const m of sans) if(!g.move(m)) return null; return g; };
  let asked = 0;
  // (the progress: the work done against the work left, in seconds of search: first estimated from the replies still to
  // open (fitted on 48 builds, common and rare openings, 21 December 2026), then from the lines left to finish and how
  // long this opening's take; shown a little ahead at first, slower near the end, never back)
  const ms = moves===repXMoves ? REP_BUILD_MS : REP_LIVE_MS, unit = ms / 2000;   // (unit: the estimates were fitted on longer searches)
  let work = 0, left = 200 * unit, leftAt = 0, prog = 0;
  const step = ()=>{ work += ms / 1000; const p = work / (work + Math.max(0.6 * unit, left - (work - leftAt))); prog = Math.max(prog, Math.min(0.99, 1 - Math.pow(1 - p, 1.35))); onStep && onStep(++asked, prog); };
  const toGo = s=>{ left = s; leftAt = work; };
  const count = async fen=>{ const mv = await moves(fen, onWait); if(mv===null) throw new Error('Lichess not reached'); return mv; };
  const sum = mv=>mv.reduce((a, m)=>a + m[1], 0);
    let engOnly = false;   // (Lichess and the engine asked at the same time; Lichess not reached: the engine alone, one after the other)
  const own = async (g, n)=>{ const k = repKey(g.fen()); if(chosen.has(k)) return chosen.get(k); if(!g.moves().length) return null;
    const best = close=>{ step(); return repEngineTop(g.fen(), 3, close, ms); }; let mv, top;
    if(engOnly) mv = await count(g.fen()); else [mv, top] = await Promise.all([count(g.fen()), best(REP_OWN_CLOSE)]);
    const close = mv.eng ? true : REP_OWN_CLOSE; if(mv.eng || !top) top = await best(close); engOnly = !!mv.eng;
    // (staying in the opening picked: not a move into another one by its position, the Slav's 4… e6 into the Semi-Slav)
    const stays = m=>{ if(!n.fam || !g.move(m)) return true; const nm = repNameAtPos(g.fen()); g.undo(); return !nm || openingFam(nm)===n.fam; };
    let ok = top.filter(stays); if(top.length && !ok.length){ step(); const more = await repEngineTop(g.fen(), 5, close, ms); ok = more.filter(stays); }   // (none of them stays in the opening: a wider look)
    const sound = ok.length ? ok : top, games = m=>(mv.find(x=>x[0]===m) || [0, 0])[1];
    const pick = (mv.eng ? sound[0] : sound.slice().sort((a, b)=>games(b) - games(a))[0]) || (mv[0] && mv[0][0]) || null;
    const legal = pick && g.move(pick) ? (g.undo(), pick) : null; chosen.set(k, legal); return legal; };
  // (their replies at a line's end, the most played first: how often met (r), how much each weighs (w))
  const replies = async n=>{ if(n.rep) return n.rep; const g = at(n.sans); if(!g.moves().length || g.turn()===c) return n.rep = [];   // (over, or no answer found for you: the line ends there)
   
    // (the engine's good replies, and the most played one whatever it's worth; between them, the games decide)
    step(); let [mv, good] = engOnly ? [await count(g.fen()), await repEngMoves(g.fen(), ms)] : await Promise.all([count(g.fen()), repEngMoves(g.fen(), ms)]), seen = mv.eng ? [] : mv, tot = sum(seen);
    const ask = good.best==null ? [] : seen.slice(1).filter(m=>!good.some(x=>x[0]===m[0]) && n.r * m[1] / tot >= REP_SHARE / 2).slice(0, 5).map(m=>m[0]);   // (met often enough to be a line of their own)
    if(ask.length){ step(); good = await repPlayedGood(g.fen(), good, ask, ms); }
    const eng = new Map(good.map(m=>[m[0], m[1] / 1e6]));
    const list = good.map(m=>m[0]); if(seen.length && !list.includes(seen[0][0])) list.push(seen[0][0]);
    const pts = list.map(m=>((seen.find(x=>x[0]===m) || [0, 0])[1]) + REP_PRIOR * (eng.get(m) || 0)), all = pts.reduce((a, x)=>a + x, 0);
    if(!all) return n.rep = [];
    return n.rep = list.map((m, i)=>{ const r = n.r * pts[i] / all; return { m, r, w:m===list[0] && good.length ? Math.max(r, n.r / 2) : r }; }).sort((a, b)=>b.r - a.r).map((x, i)=>Object.assign(x, { main:n.main && i===0 })); };
  const kid = async (n, r)=>{ n.kid = n.kid || {}; if(n.kid[r.m]) return n.kid[r.m]; const g = at(n.sans.concat(r.m)), a = await own(g, n);
    return n.kid[r.m] = { sans:n.sans.concat(r.m, a || []), r:r.r, w:r.w, main:r.main, fam:n.fam, base:n.base, kids:[] }; };
  // the opening's first moves (several ways: each by its games)
  const roots = [];
  for(const base of bases){ const g = at(base); if(!g) continue; const nm = repNameAtPos(g.fen()) || openingOf(base), mv = await count(g.fen()), n = { sans:base.slice(), main:true, base, kids:[], fam:nm ? openingFam(nm) : null, games:sum(mv) };
    if(g.turn()===c){ const a = await own(g, n); if(a) n.sans.push(a); } roots.push(n); }
  if(!roots.length) return { l:[], lv:[[], []] };
  roots.sort((a, b)=>b.games - a.games); const all = roots.reduce((a, n)=>a + n.games, 0); roots.forEach((n, i)=>{ n.r = n.w = all ? n.games / all : 1 / roots.length; n.main = i===0; });
  // the replies opened, the weightiest first, to the share or the number of lines
  const plyOf = n=>repEndAt(n.base, n.main ? 1 : 0), owner = new Map(), posOf = n=>repKey(at(n.sans).fen());
  const q = [], order = [], marks = [[0, roots.length]]; let lines = roots.length;
  const wait = async n=>{ if(n.sans.length >= plyOf(n)) return; const k = posOf(n); if(owner.has(k)) return; owner.set(k, n); for(const r of await replies(n)) if(r.w >= REP_SHARE / 8) q.push([n, r]); };
  for(const n of roots) await wait(n);
  while(q.length){
    q.sort((a, b)=>b[1].w - a[1].w); const [n, r] = q[0], often = q.filter(x=>x[1].w >= REP_SHARE); toGo(unit * Math.max(3, 4.1 * lines + 3.6 * often.length + 8.8 * often.reduce((z, x)=>z + Math.log(x[1].w / REP_SHARE), 0) - 34.7)); q.shift();
    if(r.w < repShareAt(lines)) break; if(n.kids.some(x=>x.m===r.m)) continue;
    // (a line branching: their most played reply too, always)
    const top = n.rep[0], add = n.kids.length || r===top ? [r] : [top, r], more = lines + add.length - (n.kids.length ? 0 : 1);
    if(more > REP_MAX_LINES) break;
    lines = more; for(const x of add){ const k = await kid(n, x); n.kids.push({ m:x.m, n:k, i:order.length }); order.push(k); }
    marks.push([order.length, lines]); for(const x of add) await wait(n.kid[x.m]); }
  const upTo = f=>marks.filter(m=>m[1] <= Math.max(roots.length, Math.round(lines * f))).pop()[0], closed = [upTo(1 / 3), upTo(2 / 3), order.length], last = 2;
  // each depth's lines: where nothing more is opened, on to its length
  owner.clear(); const out = [], endsAt = u=>{ const ends = []; const walk = n=>{ const ks = n.kids.filter(x=>x.i < u); ks.length ? ks.forEach(x=>walk(x.n)) : ends.push(n); }; roots.forEach(walk); return ends; };
  const fin = new Map(closed.flatMap(endsAt).map(n=>[n, Math.max(0, (plyOf(n) - n.sans.length) / 2)])), at0 = work; let moves0 = 0, moves1 = [...fin.values()].reduce((a, b)=>a + b, 0);   // (the lines to finish, all depths, each once: its moves to go)
  for(const upto of closed){ const ends = []; const walk = n=>{ const ks = n.kids.filter(x=>x.i < upto); if(!ks.length){ ends.push(n); return; } const k = posOf(n); if(!owner.has(k)) owner.set(k, n); ks.forEach(x=>walk(x.n)); };
    roots.forEach(walk); const ls = [];
    for(let n of ends.sort((a, b)=>b.w - a.w)){ const w = n.w; toGo((26 * unit + work - at0) / (6 + moves0) * moves1); const f = fin.get(n) || 0; moves0 += f; moves1 -= f; fin.set(n, 0);
      for(;;){ const g = at(n.sans), quiet = !repLoud(n.sans, g), k = repKey(g.fen()); if(n.sans.length >= REP_END_PLY || quiet && (n.sans.length >= plyOf(n) || owner.has(k) && owner.get(k)!==n)) break;
        if(!owner.has(k)) owner.set(k, n); const r = (await replies(n))[0]; if(!r) break; n = await kid(n, r); }
      ls.push([n.sans.join(' '), Math.round(w * 10000) / 10000]); }
    out.push(ls); }
  return { l:out[last], lv:out.slice(0, last).map(ls=>ls.map(l=>l[0])) };
}
// (an opening of the wizard's, by its first moves: every way there; any other: its own)
function repStarterBases(c, base){
  const t = base.join(' '); for(const k of REP_WIZ_STEPS) for(const [, sans,, also] of REP_WIZ[k].list) if(REP_WIZ[k].c===c && sans===t) return [base].concat((also || []).map(x=>x.split(' ')));
  return [base];
}
// (Import's line for one of the wizard's openings, where the list has it by other first moves (the London by 1… Nf6 2. Nf3
// g6): its common lines are the wizard's)
function repWizBase(c, line){
  const t = line.join(' '), best = openingCatalog().best;
  for(const k of REP_WIZ_STEPS) for(const [name, sans] of REP_WIZ[k].list) if(REP_WIZ[k].c===c && (best.get(name) || []).length > 2 && best.get(name).join(' ')===t) return sans.split(' ');
  return line;
}
// The owner's builder (Profile › Beta): the starter's lines for every opening of the wizard, from Lichess's games, in
// this browser (signed in with Lichess), on an empty repertoire's terms; saved as it goes (cst.stbuild), so it goes on
// where it stopped; then downloaded (rep-starters.json, for the site) and used here at once.
// (the lines saved under older rules (REP_TREE_V) aren't kept: never the two in one file)
let stb = null, stbPause = 60000;
function stbLoad(){ if(!stb){ stb = { lines:{}, run:false, now:'', prog:0, err:'' }; try{ if(+localStorage.getItem('cst.stbuildV')===REP_TREE_V) stb.lines = JSON.parse(localStorage.getItem('cst.stbuild') || '{}'); }catch(e){} } return stb; }
function stbKeep(){ try{ localStorage.setItem('cst.stbuild', JSON.stringify(stb.lines)); localStorage.setItem('cst.stbuildV', REP_TREE_V); }catch(e){} }
const stbList = ()=>REP_WIZ_STEPS.flatMap(k=>REP_WIZ[k].list.map(([name, sans])=>({ name, c:REP_WIZ[k].c, key:REP_WIZ[k].c + '|' + sans, sans:sans.split(' ') })));
// (id: one run at a time; a new one (Rebuild all, Go on after a pause) stops the one before at its next step)
async function stbRun(){
  const S = stbLoad(); if(S.run) return; const id = S.id = (S.id || 0) + 1, on = ()=>S.run && S.id===id; S.run = true; S.err = ''; keepAwake(true, true); render();
  const draw = ()=>{ if(screen==='repertoire' && rep && rep.view==='stbuild') render(); };
  try{
    const L = stbList();
    for(let j = 0; j < L.length && on(); j++){ const o = L[j]; if(S.lines[o.key]) continue;
      S.now = o.name; S.prog = 0; draw(); const t0 = performance.now(); let looks = 0, paused = 0;   // (kept with its lines, and in the file: seconds in all, positions looked at, seconds of pauses Lichess asked for)
      // (Lichess or the connection away for a while: the same opening again a minute later, for half an hour; what was
      // fetched is kept)
      for(let tries = 0; on(); tries++){
        try{ const t = await repStarterLinesX(o.c, repStarterBases(o.c, o.sans), (i, f)=>{ if(S.id!==id) throw new Error('replaced'); looks = i; S.now = `${o.name} · engine (${i})`; S.prog = f || 0; draw(); }, sec=>{ if(S.id!==id) return; paused += sec; S.now = `${o.name} · Lichess asks for a pause (${sec} s)`; draw(); });
          if(S.id!==id) return; if(sfState==='error') throw new Error('The engine stopped: refresh the page, then Go on'); S.lines[o.key] = Object.assign(t, { t:[Math.round((performance.now() - t0) / 1000), looks, paused] }); stbKeep(); break; }
        catch(e){ if(S.id!==id) return; if(sfState==='error' || tries >= 30) throw e; S.now = `${o.name} · ${e.message}, trying again`; draw(); await new Promise(r=>setTimeout(r, stbPause)); } }
    }
  }catch(e){ S.err = e.message; }
  if(S.id!==id) return;
  S.run = false; S.now = ''; keepAwake(false);
  if(Object.keys(S.lines).length===stbList().length){ repStarters = Object.assign({}, repStarters || {}, S.lines); repStarterN.clear(); }   // (used here at once)
  draw();
}
// (measuring the owner's own studies: Lichess's counts at each of their positions, rep-measure.json, downloaded, to
// set the starter's rules from them)
async function stbMeasure(){
  const S = stbLoad(); if(S.run) return; S.run = S.measure = true; S.err = ''; keepAwake(true, true);
  const draw = ()=>{ if(screen==='repertoire' && rep && rep.view==='stbuild') render(); };
  try{
    const d = await (await fetch('rep-measure.json', { cache:'no-store' })).json(), out = {};
    for(let i = 0; i < d.fens.length && S.run; i++){ S.now = `Your studies · ${i + 1} of ${d.fens.length}`; S.prog = i / d.fens.length; draw();
      const mv = await repXMoves(d.fens[i], sec=>{ S.now = `Your studies · Lichess asks for a pause (${sec} s)`; draw(); }); if(mv===null) throw new Error('Lichess not reached');
      out[d.fens[i].split(' ').slice(0, 4).join(' ')] = mv; }
    if(S.run) stbSave('rep-measure-counts.json', { v:1, at:new Date().toISOString().slice(0, 10), counts:out });
  }catch(e){ S.err = e.message; }
  S.run = S.measure = false; S.now = ''; keepAwake(false); draw();
}
function stbSave(name, data){
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type:'application/json' })), l = document.createElement('a');
  l.href = url; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(()=>URL.revokeObjectURL(url), 5000);
}
// (owner: the Lichess explorer figures this device fetched (the builder's and the trainer's), for tests on real figures)
async function lxDownload(){
  const get = k=>{ try{ return JSON.parse(localStorage.getItem(k) || '{}'); }catch(e){ return {}; } };
  const url = URL.createObjectURL(new Blob([JSON.stringify({ v:1, at:new Date().toISOString().slice(0, 10), stpop:Object.fromEntries(await repXLoad()), pop:get(POP_LS) })], { type:'application/json' })), l = document.createElement('a');
  l.href = url; l.download = 'lichess-figures.json'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(()=>URL.revokeObjectURL(url), 5000);
}
function stbDownload(){
  const S = stbLoad(), url = URL.createObjectURL(new Blob([JSON.stringify({ v:2, src:'lichess', at:new Date().toISOString().slice(0, 10), lines:S.lines })], { type:'application/json' })), l = document.createElement('a');
  l.href = url; l.download = 'rep-starters.json'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(()=>URL.revokeObjectURL(url), 5000);
}
function renderRepStarterBuild(){
  const app = document.getElementById('app'), S = stbLoad(), L = stbList(), n = L.filter(o=>S.lines[o.key]).length, signed = lichessAuth && lichessAuth.token;
  app.innerHTML = `<div class="title-row"><button class="icon-btn back keep" id="repBack" aria-label="Back">${BACK_ARROW}</button><h1>Starter lines</h1></div>
    <div class="rep-review rep-wiz">
      <p class="rep-sub">The starter's lines for the ${L.length} openings of the wizard, from Lichess's games (blitz, rapid, classical) and the engine, built in this browser. About an hour; it goes on where it stopped. Keep this page open.</p>
      ${S.run ? repProgHtml((n + S.prog) / L.length, S.now) : `<p class="rep-sub">${n} of ${L.length} done.${S.err ? ' Stopped: ' + escHtml(S.err) : ''}</p>`}
      <div class="actions-row">${!signed ? `<button class="btn" id="stbSign">Sign in with Lichess</button>` : S.run ? `<button class="btn secondary" id="stbStop">Pause</button>` : n < L.length ? `<button class="btn" id="stbGo">${n ? 'Go on' : 'Build'}</button>` : ''}
        ${signed && !S.run ? `<button class="btn secondary" id="stbMeasure">Measure my studies</button>` : ''}
        ${signed && (n || S.run) && !S.measure ? `<button class="btn secondary" id="stbRedo">${S.ask ? 'Confirm' : 'Rebuild all'}</button>` : ''}
        ${n===L.length && !S.run ? `<button class="btn" id="stbDl">Download rep-starters.json</button>` : ''}</div>
      <div class="cards">${L.map(o=>`<div class="card rep-wcard"><span><span class="card-title">${escHtml(o.name)}</span><span class="card-desc">${S.lines[o.key] ? REP_LAYER_NAMES.map((x, i)=>repStarterLayer(S.lines[o.key], i).length).join(' / ') + ' lines' + (S.lines[o.key].t ? ` · ${Math.floor(S.lines[o.key].t[0] / 60)}:${String(S.lines[o.key].t[0] % 60).padStart(2, '0')}` : '') : S.run && S.now.startsWith(o.name) ? 'Building…' : 'To do'}</span></span>${S.lines[o.key] && !S.run ? `<button class="btn secondary" data-stb-redo="${escHtml(o.key)}">Again</button>` : ''}</div>`).join('')}</div>
    </div>`;
  const on = (id, f)=>{ const el = document.getElementById(id); if(el) el.onclick = f; };
  on('repBack', ()=>{ screen = 'account'; rep.view = 'train'; render(); });
  on('stbSign', ()=>lichessLogin(!!googleAuth));
  on('stbGo', stbRun);
  on('stbStop', ()=>{ S.run = false; render(); });   // (stops after the opening being built)
  on('stbDl', stbDownload);
  on('stbMeasure', stbMeasure);
  app.querySelectorAll('[data-stb-redo]').forEach(b=>b.onclick = ()=>{ delete S.lines[b.dataset.stbRedo]; stbKeep(); stbRun(); });   // (one opening again)
  on('stbRedo', ()=>{ if(!S.ask){ S.ask = true; setTimeout(()=>{ if(S.ask){ S.ask = false; if(rep && rep.view==='stbuild') render(); } }, 5000); render(); return; }   // (all 24 from nothing, a build going on or not: Confirm first)
    S.ask = S.run = false; S.lines = {}; stbKeep(); stbRun(); });
}
// (an opening added with its common lines, and how deep: for Go deeper, in your repertoire)
function repStarterNote(c, sans, name, layer){ const st = repLoad(); st.sto = st.sto || {}; const k = c + '|' + sans.join(' '); st.sto[k] = { n:name, l:Math.max(layer, (st.sto[k] || {}).l ?? -1) }; const t = repStarters && repStarters[k]; if(t && !repFileKeys.has(k)) st.sto[k].t = t; }
// (an opening's lines at each depth, worked out on a device: kept with your repertoire (t), so in your account too: there
// after a refresh, on your other devices, after a rule changed, until you take the opening out. The wizard's: its file)
let repFileKeys = new Set();
function repTreesIn(){ if(!repStarters) return; for(const [k, v] of Object.entries(repLoad().sto || {})) if(v.t && !repStarters[k]){ repStarters[k] = v.t; repStarterN.clear(); } }
// (Import › Openings, on the beta: each opening added with its common lines, and how deep, as when picked: another
// depth, its lines added, or the ones past it taken out)
function repDepthHtml(){
  repTreesIn(); if(!repStarters) repStartersLoad();   // (the depths need the starter's lines: after a reload, fetched, then drawn)
  const st = repLoad(), rows = c0=>Object.entries(st.sto || {}).filter(([k])=>k[0]===c0).map(([k, v])=>{ const [c, b] = k.split('|'), n = repStarterCounts(c, b.split(' '));   // (its lines not here (worked out on another device): Remove only)
    const l = Math.min(v.l, REP_LAYER_NAMES.length - 1);
    const ask = rep.dropAsk===k;
    return `<div class="card rep-wcard rep-wiz-sum"><span><span class="rep-depth-top"><span class="card-title">${escHtml(v.n)}</span><button class="title-chip rep-rm" data-rep-drop="${escHtml(k)}">${ask ? 'Confirm' : 'Remove'}</button></span>
      ${n ? `<span class="rep-layers">${REP_LAYER_NAMES.map((nm, i)=>i && n[i]===n[i - 1] ? '' : `<button class="rep-layer${i===l ? ' on' : ''}" data-rep-depth="${escHtml(k)}|${i}" aria-pressed="${i===l}"><span data-no-i18n>${repLayerNm(i)}</span> <b>${n[i]}</b></button>`).join('')}</span>` : repStarters ? (m=>`<p class="rep-sub">${m} ${m===1 ? 'line' : 'lines'}</p>`)((st.lines || []).filter(x=>x.c===c && (x.line.join(' ') + ' ').startsWith(b + ' ')).length) : ''}</span></div>`; }).join('');
  const busy = c0=>repBuildsHtml(true, c0).replace(/^<div class="cards rep-builds">|<\/div>$/g, '');
  const out = ['w', 'b'].map(c0=>{ const h = busy(c0) + rows(c0); return h ? `<h3 class="rep-depth-c">${c0==='w' ? 'White' : 'Black'}</h3><div class="cards rep-depth">${h}</div>` : ''; }).join('');   // (by colour, as Repertoire)
  return out ? `<h2 class="rep-depth-h">Your openings</h2>${out}` : '';
}
// (an opening's lines at its depth, no other of its depths' (a shorter one a deeper goes on from): yours and other openings' kept)
function repDepthOnly(k){
  const st = repLoad(), c = k[0], at = k2=>{ const p = repStarters && repStarters[k2], v = st.sto[k2]; return p && v ? repStarterLayer(p, Math.min(v.l, REP_LAYER_NAMES.length - 1)).map(l=>l.join(' ')) : []; };
  const all = new Set([0, 1, 2].flatMap(i=>repStarterLayer(repStarters[k], i).map(l=>l.join(' ')))), keep = new Set(Object.keys(st.sto).filter(k2=>k2[0]===c).flatMap(at));
  st.lines = st.lines.filter(x=>{ const t = x.line.join(' '); return x.c!==c || x.own || !all.has(t) || keep.has(t); }); repSave();
}
function repSetDepth(k, to){
  const st = repLoad(), v = (st.sto || {})[k]; if(!v) return;
  const [c, b] = k.split('|'), base = b.split(' '), from = Math.min(v.l, REP_LAYER_NAMES.length - 1); if(to===from) return;
  const pre = repStarters && repStarters[k]; if(!pre && to >= 0) return;   // (out: no need of its worked-out lines, which another device may not have)
  const lay = i=>pre ? repStarterLayer(pre, i) : [];
  const size = i=>i < 0 ? 0 : lay(i).length, diff = Math.abs(size(to) - size(from));   // (said as the opening's lines: some may be in already, by another order of moves)
  if(to > from){ const lines = repStarterReady(c, base, to); if(!lines) return; v.l = to; repAddLinesBulk(c, lines, true); repDepthOnly(k); render(); flashNote(`${diff} ${diff===1 ? 'line' : 'lines'} added`); return; }
  // (less deep, or out (to -1): the lines past it out, each move only some other line of yours doesn't use)
  // (a line of this opening: one through its position, by any order of moves (the Slav by 1. d4 c6 2. c4 d5 too))
  const atBase = (()=>{ const g = repGame(); base.forEach(m=>g.move(m)); return repKey(g.fen()); })(), underM = new Map();
  const under = l=>{ const t = l.join(' '); if(underM.has(t)) return underM.get(t); const g = repGame(); let on = false; for(const m of l){ if(!g.move(m)) break; if(repKey(g.fen())===atBase){ on = true; break; } } underM.set(t, on); return on; };
  // (out: every line from the opening's first moves, whichever depth or device added it; less deep: the lines past the depth.
  // Kept: those you added yourself, line by line (Just this line, Edit, an answer), another opening's at its own depth
  // (the Semi-Slav's when the Slav goes; one whose worked-out lines aren't on this device: by its longer first moves), and your study's)
  const keepT = new Set(to < 0 ? [] : lay(to).map(l=>l.join(' '))), dropT = new Set([0, 1, 2].flatMap(i=>lay(i).map(l=>l.join(' '))).filter(t=>!keepT.has(t)));
  const others = new Set(Object.entries(st.sto || {}).filter(([k2])=>k2!==k && k2.startsWith(c + '|')).flatMap(([k2, v2])=>repStarters && repStarters[k2] ? repStarterLayer(repStarters[k2], Math.min(v2.l, REP_LAYER_NAMES.length - 1)).map(l=>l.join(' ')) : []));
  for(const k2 of Object.keys(st.sto || {})) if(k2!==k && k2.startsWith(c + '|') && !(repStarters && repStarters[k2]) && k2.length > k.length) for(const x of st.lines) if(x.c===c && (x.line.join(' ') + ' ').startsWith(k2.slice(2) + ' ')) others.add(x.line.join(' '));
  const nms = REPERTOIRE[c].ch.slice(), before = st.study ? nms.map((_, i)=>repChapterPgn(c, i)) : [], was = st.lines.filter(x=>x.c===c).map(x=>x.line), made0 = new Set(st.newCh.filter(x=>x.c===c).map(x=>x.name));
  const out = st.lines.filter(x=>x.c===c && !x.own && !others.has(x.line.join(' ')) && (dropT.has(x.line.join(' ')) || to < 0 && under(x.line)));
  st.lines = st.lines.filter(x=>!out.includes(x));
  // (a line cut back to this depth: the chapter this depth gives it, as when added at this depth (2. Nc3 d5: Other lines,
  // not the Exchange Variation a longer line of it reached))
  const tl = to >= 0 ? lay(to) : [], gn = tl.length ? repGroupNames(tl).map((n, i)=>repFileCh(c, repAppCh(c, n), tl[i])) : [];
  for(const t of keepT) if(!st.lines.some(x=>x.c===c && x.line.join(' ')===t)){ const i = tl.findIndex(l=>l.join(' ')===t), nm = i >= 0 ? gn[i] : null; if(nm) repEnsureCh(c, nm);
    st.lines.push({ c, line:t.split(' '), src:'open', ch:nm || undefined }); }   // (a line cut back: in again, shorter)
  repHideLeft(c, out.map(x=>x.line), was, (l, nm)=>to < 0 && under(l) && (REPERTOIRE[c].bi || made0.has(nm)) && !st.lines.some(x=>x.c===c && x.line.join(' ')===l.join(' ')));
  st.skipL = st.skipL.filter(x=>x.c!==c || !out.some(o=>o.line.join(' ')===x.p) || st.lines.some(l=>l.c===c && (l.line.join(' ') + ' ').startsWith(x.p + ' ')));
  if(to < 0){ delete st.sto[k]; if(pre && pre.v < REP_TREE_V){ delete repStarters[k]; repStarterN.clear(); } } else v.l = to;   // (from before a rule changed: worked out again when added)
  repSave(); repGames = null;
  const made = new Set((st.newCh || []).filter(x=>x.c===c).map(x=>x.name));   // (the app's chapters only: your study's own never rewritten by an opening's depth)
  const nm = !st.study ? [] : REPERTOIRE[c].ch.filter((n, i)=>made.has(n) && before[nms.indexOf(n)]!==repChapterPgn(c, i));   // (a chapter just made for a line back in: too)
  const gone = ((st.newCh || []).filter(x=>x.c===c).map(x=>x.name)).filter(n=>!(st.lines || []).some(x=>x.c===c && x.ch===n));   // (the app's chapters no line of yours is in now: emptied on Lichess too)
  if(st.study){ repUnsent(c, nm); repUnsent(c, gone, true); }
  if(st.study) (async()=>{ for(const t of nm) await repPushChapter(c, t); for(const t of new Set(nm.concat(gone))) await repDropEmptyChapter(c, t); })();
  render(); flashNote(to < 0 ? `${v.n}: out of your repertoire` : `${diff} ${diff===1 ? 'line' : 'lines'} taken out`);
}
// The lines into your repertoire, as Add does from the openings list (each in its opening's chapter; into your
// Lichess study too). How many were new.
// (an opening's lines in chapters by variation: "Caro-Kann Defense: Advance Variation";
// those of another opening (the King's Pawn Game's Ruy Lopez), by that opening; the others, the opening's own chapter)
// (a line the list names only by its opening, reaching a position a named line reaches too, in another order: that
// name (the Scotch's 4… Nxd4 5. Qxd4, the Lolli's position by 3… Nxd4 4. Nxd4 exd4 5. Qxd4). The named lines: those
// given, and the starter's)
function repTransNames(lines){
  const at = new Map(), all = lines.concat(Object.values(repStarters || {}).flatMap(p=>{ const P = repPre(p); return P ? P.ls.map(l=>l[0].split(' ')) : []; }));
  for(const l of all){ const n = openingOf(l); if(!n || n.indexOf(': ') < 0) continue;
    const g = repGame(); let named = false; for(let i = 0; i < l.length; i++){ if(!g.move(l[i])) break; if(!named){ const x = openingOf(l.slice(0, i + 1), true); if(x && x.startsWith(n.split(': ')[0] + ': ')) named = true; }   // (from where its variation is named)
      if(named){ const k = repKey(g.fen()); if(!at.has(k)) at.set(k, n); } } }
  return line=>{ const n = openingOf(line); if(n && n.indexOf(': ') >= 0) return n;
    const g = repGame(); let found = null; for(const m of line){ if(!g.move(m)) break; const t = at.get(repKey(g.fen())); if(t && (!n || t.startsWith(n.split(': ')[0]))) found = t; }
    return found || n; };
}
function repGroupNames(lines){
  const lv = n=>{ const i = n.indexOf(': '); return [i < 0 ? n : n.slice(0, i)].concat(i < 0 ? [] : n.slice(i + 2).split(', ')); };
  const names = lines.map(repTransNames(lines));
  const fam0 = (()=>{ const f = new Map(); for(const n of names) if(n){ const k = lv(n)[0]; f.set(k, (f.get(k) || 0) + 1); } return [...f].sort((a, b)=>b[1] - a[1])[0]; })();
  const base = fam0 ? fam0[0] : null;
  const raw = names.map(n=>{ if(!n) return null; const v = lv(n); return v[0]!==base ? v[0] : v.length > 1 ? v[0] + ': ' + v[1] : null; });
  // (lines no variation names, even by another order of moves: Other lines)
  const rest = raw.some(Boolean) ? base + ': Other lines' : base;   // (with variations: the rest under a heading of its own too)
  return raw.map(r=>r || rest);
}
// (a line's opening, as the explorer names it: the last named position it goes through, whatever the order of moves
// (the Caro-Kann's Classical by 3. Nc3), else its moves' own order)
const repLineName = line=>openingOf(line);
// (a chapter the app split by variation, past 10 lines: a line that comes later goes into its own variation's)
function repFileCh(c, name, line){
  const st = repLoad(), kids = (st.newCh || []).filter(x=>x.c===c && x.name!==name && x.name.startsWith(name + (name.includes(': ') ? ', ' : ': ')) && REPERTOIRE[c].ch.includes(x.name)).map(x=>x.name); if(!kids.length) return name;
  const n = openingOf(line) || ''; return kids.filter(k=>n===k || n.startsWith(k + ', ')).sort((a, b)=>b.length - a.length)[0] || name;
}
// (those filed in the chapter split before 23 December 2026: moved to their variation's, here and in your Lichess study)
let repRefiled = false;
function repRefile(){
  const st = repLoad(); for(const c of ['w', 'b']){ if(!REPERTOIRE[c]) continue;
    const made = new Set((st.newCh || []).filter(x=>x.c===c).map(x=>x.name)), mv = (st.lines || []).filter(x=>x.c===c && !x.own && x.ch && made.has(x.ch)).map(x=>[x, repFileCh(c, x.ch, x.line)]).filter(([x, n])=>n!==x.ch); if(!mv.length) continue;
    const names = [...new Set(mv.flatMap(([x, n])=>[x.ch, n]))]; for(const [x, n] of mv) x.ch = n;
    repDataVer++; delete repIdx[c]; delete repChunkIdx[c]; repSave(); repSendChapters(c, names); if(screen==='repertoire') render(); }
}
function repAddLinesBulk(c, lines, group = false){
  const st = repLoad(), chs = new Set(), sp = repStudyPaths(c).filter(([nm])=>!st.newCh.some(x=>x.c===c && x.name===nm)).map(([, l])=>l.join(' ') + ' '), inStudy = l=>sp.some(t=>t.startsWith(l.join(' ') + ' ')); let n = 0;
  const groups = group ? repGroupNames(lines).map((n, i)=>n && repFileCh(c, repAppCh(c, n), lines[i])) : null;
  // (the named variations' chapters made first, Other lines last: so in your study too)
  const order = lines.map((_, i)=>i); if(groups) order.sort((a, b)=>/: Other lines( \(\d+\))?$/.test(groups[a]) - /: Other lines( \(\d+\))?$/.test(groups[b]) || a - b);
  for(const li of order){ const line = lines[li];
    const g = repGame(); let firstNew = -1;
    line.forEach((m, i)=>{ if(firstNew < 0 && !repMoves(c, repKey(g.fen())).some(a=>a[0]===m)) firstNew = i; g.move(m); });
    if(firstNew < 0 && (!group || st.lines.some(x=>x.c===c && x.line.join(' ')===line.join(' ')))) continue;   // (in already; its moves all in by other orders: a line of yours all the same, in its chapter)
    const x = { c, kind:'open', name:openingOf(line) || openingOf(line.slice(0, firstNew + 1)) || 'Openings' };
    const pl = groups && groups[li] ? { i:-1, name:groups[li] } : repOpenPlace(x, line, firstNew), nm = pl.i >= 0 ? REPERTOIRE[c].ch[pl.i] : pl.name || undefined; if(pl.i < 0 && nm) repEnsureCh(c, nm);
    st.lines.push({ c, line:line.slice(), src:'open', ch:nm }); if(nm && !(firstNew < 0 && inStudy(line))) chs.add(nm); n++;   // (ch: its chapter; a line your study has already: not sent there twice)
  }
  repDataVer++; for(const x of ['w', 'b']){ delete repIdx[x]; delete repChunkIdx[x]; } repGames = null; repPopMemo = null;
  repSave(); stat('rep', { a:'add', src:'new' });
  if(st.study){ const nms = [...chs]; repUnsent(c, nms); (async()=>{ for(const t of nms) if(await repPushChapter(c, t)) await repSplitCheck(c, t); })(); }
  return n;
}
// The starter wizard's openings: the 8 most played for each step (then any from the openings list), each with a few
// words to help choose (badges: how often it's met, how much to learn, its kind of game)
const REP_WIZ = {
  w:{ title:'As White, what do you play?', c:'w', list:[["Italian Game", 'e4 e5 Nf3 Nc6 Bc4', ['Most played', 'Good for beginners']], ['Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5', ['Classical']],
    ['Scotch Game', 'e4 e5 Nf3 Nc6 d4', ['Open game']], ['Vienna Game', 'e4 e5 Nc3', ['Aggressive']], ["Queen's Gambit", 'd4 d5 c4', ['Classical', 'Safe']],
    ['London System', 'd4 d5 Bf4', ['Good for beginners'], ['d4 Nf6 Bf4']], ['English Opening', 'c4', ['Positional', 'Flexible']], ["King's Gambit", 'e4 e5 f4', ['Sharp', 'Gambit']]] },
  e4:{ title:'As Black, against 1. e4?', c:'b', list:[['Sicilian Defense', 'e4 c5', ['Most played', 'Sharp']], ['French Defense', 'e4 e6', ['Safe', 'Counterattack']],
    ['Caro-Kann Defense', 'e4 c6', ['Safe', 'Good for beginners']], ["King's Pawn Game", 'e4 e5', ['Classical', 'Good for beginners']], ['Scandinavian Defense', 'e4 d5', ['Good for beginners']],
    ['Pirc Defense', 'e4 d6', ['Flexible', 'Counterattack']], ['Alekhine Defense', 'e4 Nf6', ['Provocative', 'Less common']], ['Modern Defense', 'e4 g6', ['Flexible']]] },
  d4:{ title:'As Black, against 1. d4?', c:'b', list:[["Queen's Gambit Declined", 'd4 d5 c4 e6', ['Most played', 'Safe', 'Classical']], ['Slav Defense', 'd4 d5 c4 c6', ['Safe', 'Good for beginners']],
    ['Semi-Slav Defense', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6', ['Sharp']], ["Queen's Gambit Accepted", 'd4 d5 c4 dxc4', ['Open game']],
    ["King's Indian Defense", 'd4 Nf6 c4 g6 Nc3 Bg7', ['Sharp', 'Counterattack']], ['Nimzo-Indian Defense', 'd4 Nf6 c4 e6 Nc3 Bb4', ['Positional', 'Safe']],
    ['Grünfeld Defense', 'd4 Nf6 c4 g6 Nc3 d5', ['Sharp']], ['Dutch Defense', 'd4 f5', ['Aggressive', 'Less common']]] } };
const REP_WIZ_STEPS = ['w', 'e4', 'd4'];
// (badges: green, easier to start with; amber, more to learn or riskier; the others plain)
const REP_BADGE_EASY = new Set(['Good for beginners']), REP_BADGE_HARD = new Set(['Sharp', 'Gambit', 'Provocative']);
const repBadges = bs=>bs && bs.length ? `<span class="rep-badges">${bs.map(b=>`<span class="rep-badge${REP_BADGE_EASY.has(b) ? ' easy' : REP_BADGE_HARD.has(b) ? ' hard' : ''}"${b==='Classical' ? ' data-no-i18n' : ''}>${b==='Classical' ? L({ en:'Classical', fr:'Classique', de:'Klassisch', es:'Clásica', it:'Classica' }) : escHtml(b)}</span>`).join('')}</span>` : '';   // (Classical: an opening's, not a game's time control)
// The starter's lines worked out ahead (scripts/rep-starters.js, for an empty repertoire): colour|first moves -> its
// lines; used when your repertoire agrees with them (your own move kept wherever you have one), otherwise worked out here
let repStarters = null;
let repStartersP = null;
function repStartersLoad(){   // (a promise: the lines, or null)
  return repStartersP = repStartersP || fetch('rep-starters.json').then(r=>r.ok ? r.json() : null).then(d=>{ let T = {}; try{ T = JSON.parse(localStorage.getItem('cst.repTrees') || '{}'); }catch(e){} repFileKeys = new Set(Object.keys(d && d.lines || {})); const st = repLoad(); let had = false; for(const k in T){ const o = (st.sto || {})[k]; if(o && !o.t && !repFileKeys.has(k)){ o.t = T[k]; had = true; } if(!(T[k].v >= REP_TREE_V)) delete T[k]; } if(had) repSave(); if(localStorage.getItem('cst.stpop')) repXLoad(); repStarters = Object.assign(d && d.lines || {}, T, repStarters || {}); repTreesIn(); if(screen==='repertoire' && rep && (rep.view==='wizard' || rep.view==='import')) render(); return repStarters; }).catch(()=>repStarters);
}
// (the lines worked out ahead for these first moves: those that agree with your repertoire past them, your own move
// kept wherever you have one; none left, or none worked out: null, to work them out here)
function repStarterReady(c, base, layer = REP_LAYER_DEF){
  const pre = repStarters && repStarters[c + '|' + base.join(' ')]; if(!pre) return null;
  // (all its lines, whatever your other lines play from the same positions: each line yours by its own moves, your
  // study's and your own lines kept beside them, in either order)
  const lines = repStarterLayer(pre, layer).filter(l=>{ const g = repGame(); return l.every(m=>g.move(m)); });
  return lines.length ? lines : null;
}
// (the lines of the layers asked, the default one first: a line as text, or [text, weight])
// (an opening's line count per layer, from the lines worked out ahead with their weights; null: none, or no weights)
// (an opening's lines worked out ahead, whatever their form: lines alone; with their weights; the complete tree's
// lines and where it branches, br)
function repPre(pre){ if(!pre) return null; if(Array.isArray(pre)) return { ls:pre.map(l=>typeof l==='string' ? [l, 1] : l), br:null, old:typeof pre[0]==='string' }; return { ls:pre.l, br:pre.br || null, lv:pre.lv || null }; }
function repStarterCounts(c, base){ const P = repPre(repStarters && repStarters[c + '|' + base.join(' ')]); if(!P || !P.ls.length || P.old) return null; return [0, 1, 2].map(i=>repStarterLayer(P, i).length); }
// (the depths: in three, about a third, two thirds, all of the complete tree's lines (in two under 15). With where it
// branches: its branchings opened the most often met first, a line ending where its paths become several, not before
// (never only a castling cut off); then each depth goes on into those options. Without: the lines in thirds by weight)
function repLayerSizes(n){ return n >= 15 ? [Math.round(n / 3), Math.round(n * 2 / 3), n] : [Math.round(n / 2), n, n]; }
function repStarterLayer(pre, layer = REP_LAYER_DEF){
  const P = pre && pre.ls ? pre : repPre(pre); if(!P) return [];
  if(P.lv) return (P.lv[layer] || P.ls.map(l=>l[0])).map(l=>l.split(' '));   // (each depth's lines as built; what follows: the file from before 21 December 2026)
  const ls = P.ls.slice().sort((a, b)=>b[1] - a[1]);
  if(P.old) return ls.map(l=>l[0].split(' '));
  const want = repLayerSizes(ls.length)[layer];
  if(!P.br || want >= ls.length) return ls.slice(0, want).map(l=>l[0].split(' '));
  return repStarterCut(ls.map(l=>l[0]), P.br, want).map(l=>l.split(' '));
}
const repCutMemo = new Map();
function repStarterCut(lines, br, want){
  const key = lines.join('/') + '#' + want; if(repCutMemo.has(key)) return repCutMemo.get(key);
  const pts = Object.keys(br).sort((a, b)=>br[b] - br[a] || a.length - b.length), open = new Set();
  const cut = ()=>{ const out = new Set(); for(const l of lines){ let end = l;
      for(const p of pts) if(!open.has(p) && (l===p || l.startsWith(p + ' ')) && p.length < end.length) end = p;   // (its first branching not opened: the line ends there)
      out.add(end); } return [...out]; };
  let cur = cut(); const skip = new Set();
  // (the most often met branching a line ends at, opened, again and again; one giving far too many lines at once, left)
  while(cur.length < want){ const p = pts.find(x=>!open.has(x) && !skip.has(x) && cur.includes(x)); if(!p) break;
    open.add(p); const next = cut();
    if(next.length > want && next.length - want > want - cur.length){ open.delete(p); skip.add(p); continue; }
    cur = next; }
  repCutMemo.set(key, cur); return cur;
}
// (how many lines adding an opening's common lines would give, about: its named lines walked without the engine)
const repStarterN = new Map();
function repStarterCount(c, base){
  const key = c + '|' + base.join(' '); if(repStarterN.has(key)) return repStarterN.get(key);
  const pre = repStarters && repStarters[key]; if(pre){ const n = repStarterLayer(pre).length; repStarterN.set(key, n); return n; }
  const nodes = repNamedGraph(), g = new Chess(), on = new Set(); let n = 0;
  for(const m of base) if(!g.move(m)) return 0;
  const walk = depth=>{
    if(n > REP_STARTER_MAX) return;
    const k = repKey(g.fen()), nm = repNamedMoves(nodes, g.fen()), kids = depth >= 24 || on.has(k) ? [] : nm.kids;
    if(!kids.length){ n++; return; }
    on.add(k);
    const keep = g.turn()===c ? [(repMain(c, k) || [kids[0]])[0]] : kids.filter((m, i)=>i===0 || i < 4 && nm.sc(m) * 10 >= nm.sc(kids[0]));
    for(const m of keep){ if(!g.move(m)){ n++; continue; } walk(depth + 1); g.undo(); }
    on.delete(k);
  };
  walk(base.length);
  n = Math.min(n, REP_STARTER_MAX); repStarterN.set(key, n); return n;
}
const repSansText = sans=>sans.map((m, i)=>(i % 2 ? '' : (i / 2 + 1) + '. ') + sanIn(m, i % 2 ? 'b' : 'w')).join(' ');
// (a progress bar: 0 to 1)
const repProgHtml = (f, label)=>`<div class="rep-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(f * 100)}"><span style="width:${Math.max(2, Math.round(f * 100))}%"></span></div><p class="rep-sub">${escHtml(label)}</p>`;
// The wizard: one step per colour (White; Black against 1. e4; against 1. d4), each skippable; the openings of the
// step, or More: any of the list that this side chooses (as White, White's own openings: not White's answers inside a
// defence, the Sicilian's Alapin, which depend on what Black plays; as Black, Black's own defences). The back button and
// the arrow: a step back, your pick shown. On the beta, an empty repertoire opens on it, the other ways to start below.
function renderRepWizard(){
  const app = document.getElementById('app'), wz = rep.wz = rep.wz || { i:0, pick:{}, layer:{}, q:'', more:false }; wz.layer = wz.layer || {};
  repStartersLoad();
  const empty = !repChunks('w').length && !repChunks('b').length, home = empty && wz.i===0 && !wz.more;
  const done = wz.i >= REP_WIZ_STEPS.length, step = REP_WIZ[REP_WIZ_STEPS[wz.i]];
  const head = `<div class="title-row"><button class="icon-btn back keep" id="wzBack" aria-label="Back">${BACK_ARROW}</button><h1>${done ? 'Your starter repertoire' : empty ? 'Opening trainer' : 'Starter repertoire'}</h1></div>`;
  const on = (id, f)=>{ const el = document.getElementById(id); if(el) el.onclick = f; };
  const back = ()=>{ if(wz.more){ wz.more = false; wz.q = ''; render(); return; } if(wz.i){ wz.i--; render(); window.scrollTo(0, 0); return; } rep.wz = null; if(empty){ screen = 'home'; rep.view = 'train'; } else rep.view = 'train'; render(); };
  if(done){
    const picks = REP_WIZ_STEPS.filter(k=>wz.pick[k]);
    app.innerHTML = `${head}<div class="rep-review rep-wiz">
      ${picks.length ? `<div class="cards">${picks.map(k=>{ const pk = wz.pick[k], n = repStarterCounts(REP_WIZ[k].c, pk.sans), lay = wz.layer[k] ?? REP_LAYER_DEF;
        return `<div class="card rep-wcard rep-wiz-sum"><span><span class="card-title">${escHtml(pk.name)}</span><span class="card-desc">${k==='w' ? 'As White' : k==='e4' ? 'As Black, against 1. e4' : 'As Black, against 1. d4'}</span>
          ${n ? `<span class="rep-layers">${REP_LAYER_NAMES.map((nm, i)=>i && n[i]===n[i - 1] ? '' : `<button class="rep-layer${i===lay ? ' on' : ''}" data-wz-layer="${k}|${i}" aria-pressed="${i===lay}"><span data-no-i18n>${repLayerNm(i)}</span> <b>${n[i]}</b></button>`).join('')}</span>` : `<span class="rep-sub rep-wiz-later">With its common lines (${REP_BUILD_WAIT}).</span>`}</span></div>`; }).join('')}</div>
      <p class="rep-sub">How deep for each, you can change it later from Import.</p>
      <div class="actions-row"><button class="btn" id="wzBuild">Create my repertoire</button></div>` : `<p class="rep-sub">Nothing picked yet.</p>`}
    </div>`;
    on('wzBack', back);
    on('wzBuild', ()=>repWizardBuild(wz));
    app.querySelectorAll('[data-wz-layer]').forEach(b=>b.onclick = ()=>{ const [k, i] = b.dataset.wzLayer.split('|'); wz.layer[k] = +i; render(); });
    return;
  }
  const cat = openingCatalog(), first = REP_WIZ_STEPS[wz.i]==='w' ? null : REP_WIZ_STEPS[wz.i], picked = wz.pick[REP_WIZ_STEPS[wz.i]];
  const games = sans=>{ const g = repGame(); sans.slice(0, -1).forEach(m=>g.move(m)); const d = repPopAt(g.fen()); return d ? d[sans[sans.length - 1]] || 0 : 0; };
  const card = (name, sans, bs)=>{ const sel = picked && picked.sans.join(' ')===sans.join(' ');
    const n = repStarterCounts(step.c, sans);   // (how many lines, at the default depth: what there is to learn)
    return `<button class="card rep-wcard rep-wiz-op${sel ? ' picked' : ''}" data-wz="${escHtml(name)}" data-sans="${escHtml(sans.join(' '))}"${sel ? ' aria-current="true"' : ''}><span><span class="card-title">${escHtml(name)}${sel ? '<span class="rep-wiz-yours">Your pick</span>' : ''}</span>${repBadges(bs)}<span class="card-desc">${escHtml(repSansText(sans))}${n ? ` · ${n[REP_LAYER_DEF]} lines` : ''}</span></span></button>`; };
  let body;
  if(wz.more){   // (any opening of the list this side chooses, the most played first; a search)
    const words = repFold(wz.q.trim()).split(/\s+/).filter(Boolean);
    const own = n=>{ const f = cat.root.kids.get(openingFam(n.name)); return (f && f.side ? f.side : n.side)===step.c; };
    const all = [...cat.byName.values()].filter(n=>n.sans && n.side===step.c && own(n) && (!first || n.sans[0]===first) && (!words.length || words.every(w=>repFold(n.name).includes(w))))
      .map(n=>[n, games(n.sans)]).sort((a, b)=>b[1] - a[1]).slice(0, 60);
    body = `      <input class="cc-field rep-op-q" id="wzQ" type="search" autocomplete="off" spellcheck="false" placeholder="Search openings" aria-label="Search openings" value="${escHtml(wz.q)}">
      <div class="cards">${all.map(([n])=>card(n.name, n.sans)).join('') || '<p class="rep-sub">No opening of that name here.</p>'}</div>`;
  } else body = `<div class="cards">${step.list.map(([name, sans, bs])=>card(name, sans.split(' '), bs)).join('')}${picked && !step.list.some(x=>x[1]===picked.sans.join(' ')) ? card(picked.name, picked.sans) : ''}</div>
      <div class="actions-row rep-wiz-more"><button class="btn secondary" id="wzMore">More openings</button>${step.c==='b' ? '<button class="btn secondary" id="wzSkip">Skip for now</button>' : ''}</div>`;
  app.innerHTML = `${head}<div class="rep-review rep-wiz">
    ${home ? '<p class="rep-wintro">No repertoire yet. A starter one in a few taps: your openings, with their most common lines.</p>' : ''}
    <p class="rep-wiz-step">${wz.i + 1} / ${REP_WIZ_STEPS.length}</p><h2 class="rep-wiz-q">${step.title}</h2>
    ${body}
    ${step.c==='b' && wz.more ? `<div class="actions-row"><button class="btn secondary" id="wzSkip">Skip for now</button></div>` : ''}
    <p class="rep-sub">Your repertoire can be completed later.</p></div>`;
  on('wzBack', back);
  on('wzMore', ()=>{ wz.more = true; render(); window.scrollTo(0, 0); });
  on('wzSkip', ()=>{ delete wz.pick[REP_WIZ_STEPS[wz.i]]; wz.i++; wz.more = false; wz.q = ''; render(); window.scrollTo(0, 0); });   // (skipped: no pick for it, even one made before)
  const q = document.getElementById('wzQ'); if(q){ q.oninput = ()=>{ wz.q = q.value; const pos = q.selectionStart; render(); const q2 = document.getElementById('wzQ'); if(q2){ q2.focus(); q2.setSelectionRange(pos, pos); } }; }
  app.querySelectorAll('[data-wz]').forEach(b=>b.onclick = ()=>{ wz.pick[REP_WIZ_STEPS[wz.i]] = { name:b.dataset.wz, sans:b.dataset.sans.split(' ') }; wz.i++; wz.more = false; wz.q = ''; render(); window.scrollTo(0, 0); });
}
async function repWizardBuild(wz){
  repLoad(); let n = 0;
  await Promise.race([repStartersLoad(), new Promise(r=>setTimeout(r, 8000))]);   // (the lines worked out ahead: waited for, a few seconds at most)
  for(const k of REP_WIZ_STEPS.filter(k=>wz.pick[k])){ const pk = wz.pick[k], c = REP_WIZ[k].c, lay = wz.layer[k] ?? REP_LAYER_DEF;
    const lines = repStarterReady(c, pk.sans, lay);
    if(lines){ repStarterNote(c, pk.sans, pk.name, lay); n += repAddLinesBulk(c, lines, true); } else repQueueBuild(c, pk.sans, pk.name, REP_LAYER_DEF); }
  stat('rep', { a:'import', src:'starter' });
  rep.wz = null; rep.view = 'train'; rep.drill = null; render(); if(n) flashNote(`${n} ${n===1 ? 'line' : 'lines'} in your repertoire`);
}
// An opening's common lines worked out and added, in the background (the wizard's openings not worked out ahead, and
// Import › Openings, a line's Add: "With its common lines"): one at a time, the others waiting; each shown, with its
// progress, at the top of the trainer, Repertoire and Import › Openings, wherever you go meanwhile; its lines added when
// it's done, with the same note from the wizard or Import
const REP_BUILD_WAIT = 'takes a few minutes';
let repBuilds = [];
// (the openings being added, kept on this device: a refresh, or the page closed, and they start again when the trainer opens)
const repBuildsKeep = ()=>{ try{ const L = repBuilds.filter(b=>!b.cancel).map(b=>({ c:b.c, sans:b.sans, name:b.name, layer:b.layer })); if(L.length) localStorage.setItem('cst.repBuilds', JSON.stringify(L)); else localStorage.removeItem('cst.repBuilds'); }catch(e){} };
let repBuildsBack = false;
function repBuildsResume(){ if(repBuildsBack) return; repBuildsBack = true; let L = []; try{ L = JSON.parse(localStorage.getItem('cst.repBuilds') || '[]'); }catch(e){}
  if(L.length) setTimeout(()=>L.forEach(b=>repQueueBuild(b.c, b.sans, b.name, b.layer)), 0); }
const repBuildDraw = ()=>{ if(screen==='repertoire' && rep && rep.view!=='wizard') render(); };
function repQueueBuild(c, sans, name, layer = REP_LAYER_DEF){
  const key = c + '|' + sans.join(' '); if(repBuilds.some(b=>b.key===key)) return;
  // (its lines worked out already, ahead or on this device before: in at once, not waiting behind another opening)
  const ready = repStarters && repStarterReady(c, sans, layer);
  if(ready){ repStarterNote(c, sans, name, layer); const n = repAddLinesBulk(c, ready, true); flashNote(n ? `${name}: ${n} ${n===1 ? 'line' : 'lines'} added` : `${name}: in your repertoire already`); repBuildDraw(); return; }
  repBuilds.push({ key, c, sans:sans.slice(), name, layer, prog:0 }); repBuildsKeep(); if(!repBuildRun) repRunBuilds(); repBuildDraw();
}
let repBuildRun = false;
async function repRunBuilds(){
  repBuildRun = true;
  await Promise.race([repStartersLoad(), new Promise(r=>setTimeout(r, 8000))]);
  while(repBuilds.length){ const b = repBuilds[0];
    try{
      const lines = repStarterReady(b.c, b.sans, b.layer) || await repStarterLines(b.c, b.sans, (i, f)=>{ if(b.cancel) throw new Error('cancelled'); b.prog = f || 0; repBuildDraw(); }, b.layer);
      if(b.cancel) throw new Error('cancelled');
      repStarterNote(b.c, b.sans, b.name, b.layer); const n = repAddLinesBulk(b.c, lines || [], true);
      flashNote(n ? `${b.name}: ${n} ${n===1 ? 'line' : 'lines'} added` : `${b.name}: in your repertoire already`);
    } catch(e){ if(!b.cancel) flashNote(`${b.name}: its lines couldn't be worked out`); }
    repBuilds = repBuilds.filter(x=>x!==b); repBuildsKeep(); repBuildDraw(); }
  repBuildRun = false;
}
// (the openings being worked out: name, what happens, progress; the next ones waiting)
const repBuildsHtml = (cancel, c0)=>repBuilds.some(b=>!c0 || b.c===c0) ? `<div class="cards rep-builds">${repBuilds.map((b, i)=>c0 && b.c!==c0 ? '' : `<div class="card rep-wcard rep-wiz-sum"><span>${cancel ? `<span class="rep-depth-top"><span class="card-title">${escHtml(b.name)}</span><button class="title-chip rep-rm" data-rep-cancel="${escHtml(b.key)}">${rep && rep.cancelAsk===b.key ? 'Confirm' : 'Cancel'}</button></span>` : `<span class="card-title">${escHtml(b.name)}</span>`}${i ? `<p class="rep-sub">Its common lines next, once ${escHtml(repBuilds[0].name)} is done.</p>` : repProgHtml(b.prog, `Adding its common lines (${REP_BUILD_WAIT}).`)}</span></div>`).join('')}</div>` : '';
// (Cancel, then Confirm: one waiting, out of the queue; the one being worked out, stopped at its next step)
function repCancelBuild(key){ const i = repBuilds.findIndex(b=>b.key===key); if(i < 0) return; rep.cancelAsk = null;
  if(i) repBuilds.splice(i, 1); else repBuilds[0].cancel = true; repBuildsKeep(); repBuildDraw(); }
// (an opening added: back to Your openings, its card in view, being worked out or in already)
function repShowAdded(){ rep.view = 'import'; rep.im = { path:[], q:'', src:'open' }; render(); pageTop(); }
function repCommonAdd(c, sans, layer){ repQueueBuild(c, sans, (openingOf(sans) || 'Openings').replace(': ', ' · '), layer); }
// Reset: your repertoire emptied (lines, progress, skips). Your Lichess study: its chapters deleted, the study kept and
// still linked, so what you add next goes straight into it (Lichess keeps one chapter at least: an empty one is made
// first, then removed once new chapters are in); without the right to edit it, unlinked, left as it is.
async function repResetStudy(st){
  const tok = lichessAuth && lichessAuth.studyToken; if(!st.study || !tok) return false;
  const H = { Authorization:'Bearer ' + tok }, F = Object.assign({ 'Content-Type':'application/x-www-form-urlencoded' }, H);
  try{
    for(const [sid, c] of [[st.study, 'w'], [st.studyB, 'b']]){ if(!sid) continue;
      const r = await fetch(LICHESS + `/api/study/${sid}.pgn`, { headers:H, cache:'no-store' }); if(!r.ok) return false;
      const ids = [...(await r.text()).matchAll(/\[ChapterURL "[^"]*\/([A-Za-z0-9]{8})"\]/g)].map(m=>m[1]);
      const im = await fetch(LICHESS + `/api/study/${sid}/import-pgn`, { method:'POST', headers:F, body:new URLSearchParams({ pgn:'[Event "Empty"]\n\n*', name:'Empty', orientation:c==='b' ? 'black' : 'white', variant:'standard' }) });
      if(!im.ok) return false;
      for(const id of ids){ const d = await fetch(LICHESS + `/api/study/${sid}/${id}`, { method:'DELETE', headers:H }); if(!d.ok) return false; } }
    return true;
  }catch(e){ return false; }
}
// (done at once: your repertoire emptied, the starter's first step; your Lichess study emptied meanwhile, its sync held
// until then, so nothing comes back from it and what you add next goes in after)
let repResetting = null;
function repReset(){
  const st = repLoad(), ids = { study:st.study, studyB:st.studyB };
  rep.resetAsk = false;
  for(const f of ['skip', 'skipL', 'rm', 'rmL', 'newCh', 'lines', 'unsent']) st[f] = [];
  for(const f of ['s', 'l', 'alt', 'prop', 'chk', 'eng', 'vg', 'sto']) st[f] = {};
  st.rz = Date.now();   // (the reset, for your other devices: what they have from before is gone too)
  if(st.study){ st.studyPgn = ''; if(st.studyB) st.studyPgnB = ''; st.studyAt = Date.now(); st.blank = [st.study, st.studyB].filter(Boolean); }   // (blank: the studies with their empty chapter, removed once a new one is in)
  st.nb = 1;   // (nb: no built-in repertoire, the owner's own studies)
  repBuilds.forEach(b=>b.cancel = true); repBuilds = []; repBuildsKeep();   // (openings being added: dropped too, the one being worked out stopped)
  repSave();   // (saved as a change: each removal stamped, so your account and other devices take it)
  repStore = null; repLoad();   // (loaded again: the repertoire rebuilt without them)
  rep = { c:repStore.c, drill:null, view:'train' }; render();
  if(!ids.study) return;
  repResetting = repResetStudy(ids).then(kept=>{ repResetting = null; const s2 = repLoad();
    if(!kept && s2.study===ids.study){ s2.study = null; s2.studyB = null; s2.studyPgn = null; s2.studyPgnB = null; repSave(); flashNote('Your Lichess study is no longer linked: it stays on Lichess as it was'); }
    repSyncStudy(true); });
}
// The chapter a proposal belongs to: the one your study's own moves take from its position (3. c5 after 1. d4 c6 2. c4
// d5: the Slav's Main Line, where 3. Nc3 and 3. Nf3 are); otherwise the first line of yours through it. Its index in
// the study's chapters (-1: none), and as shown ("Slav Defense · Main Line").
function repGapChIdx(c, k){
  const base = (REPERTOIRE[c] && REPERTOIRE[c].n[k]) || [], m = base.find(m=>m[3] >= 0);
  if(m) return m[3];
  for(const ch of repChunks(c, true)){
    if(!ch.keys){ ch.keys = new Set(); const g = repGame(); ch.sans.forEach((mv, i)=>{ if(i >= Math.max(0, ch.start - 1)) ch.keys.add(repKey(g.fen())); g.move(mv); }); }
    if(ch.keys.has(k)) return REPERTOIRE[c].ch.indexOf(ch.ch);
  }
  return -1;
}
function repGapChapter(x){
  const pl = repPropPlace(x), t = pl.i >= 0 ? REPERTOIRE[x.c].ch[pl.i] : pl.name || '', j = t.indexOf(': ');
  return !t ? 'Your repertoire' : escHtml(j < 0 ? t : t.slice(0, j) + ' · ' + t.slice(j + 2));
}
// A chapter's lines as a tree: the moves they share once, then each branch on its own line, indented where it
// differs (a black move starting a line: "5… Nf6"); a proposal as a branch of its own, in its box, where it leaves
// your lines; "Added" after a branch holding moves you added
let repViewLines = [];
function repTreeHtml(gr, st, propRow){
  const root = { kids:[] };
  const put = (sans, prop)=>{ let n = root; const g = repGame();
    sans.forEach((m, i)=>{ const k = repKey(g.fen()); g.move(m);
      let c = !prop && n.kids.find(x=>x.m===m && !x.prop);
      if(!c){ c = { m, i, kids:[], prop:null, path:sans.slice(0, i + 1), key:repKey(g.fen()), added: (repAdds(gr.c).at.get(k) || []).some(a=>a[0]===m) }; n.kids.push(c); }
      n = c; });
    return n; };
  // (grey: the moves every line through them starts after, on the board already in its drill; a row of their own, what's
  // drilled as a branch under it, even a single one)
  for(const r of gr.rows){ { put(r.ch.sans); const g = r.grey || 0, p = r.ch.sans; let c = root; for(let i = 0; i < p.length; i++){ c = c.kids.find(x=>x.m===p[i] && !x.prop); c.g = (c.g===undefined || c.g) && i < g; } }
    for(const x of r.props){ let n = root, i = 0; const pre = x.sans.slice(0, -1);   // (the proposal hangs where it leaves your line)
      for(; i < pre.length; i++){ const c = n.kids.find(k=>k.m===pre[i] && !k.prop); if(!c) break; n = c; }
      // (reached in your games by another move order: under your line's node of that same position)
      if(i < pre.length){ const find = nd=>{ for(const c of nd.kids){ if(c.prop) continue; if(c.key===x.k) return c; const f = find(c); if(f) return f; } return null; }; const f = find(root); if(f){ n = f; i = f.i + 1; } }
      n.kids.push({ prop:x, i }); } }
  const out = [], setup = gr.first ? gr.s.sans.join(' ') : null;
  const chain = (n, depth)=>{   // n: the first node of a line
    if(n.prop){ out.push(`<div class="rep-branch" style="--d:${depth}">${propRow(n.prop)}</div>`); return; }
    const sans = [], from = n.i; let cur = n;
    let grey = 0; for(;;){ sans[cur.i] = cur.m; if(cur.g) grey = cur.i + 1; if(cur.kids.length!==1 || cur.kids[0].prop || cur.g && !cur.kids[0].g || setup && cur.i===gr.s.ply - 1 && cur.path.join(' ')===setup) break; cur = cur.kids[0]; }
    // (a row: the line on the board from where the row starts, followed to its end)
    let end = cur; while(end.kids.some(k=>!k.prop)) end = end.kids.find(k=>!k.prop);
    // (the first moves alone: opened on the first line that goes on from them)
    if(setup && end.path.join(' ')===setup){ const x = [...repSetups(gr.c).of].find(([, h])=>h.s===gr.s && h.n===gr.s.ply); if(x) end = Object.assign({}, end, { path:x[0].sans }); }
    const p = end.path.join(' ');   // (the line a row opens: skipped as a whole)
    const realCh = ((gr.rows.find(r=>r.ch.key===p) || gr.rows.find(r=>(r.ch.key + ' ').startsWith(p + ' ')) || gr.rows[0] || {}).ch || {}).ch || gr.ch;   // (its own chapter, not the heading it's shown under)
    repViewLines.push({ c:gr.c, ch:realCh, line:end.path, from:cur===end && grey > from ? grey : from, p, leaf:cur===end });
    const skip = cur===end && repSkippedAt(gr.c, p);   // (greyed out)
    out.push(`<p class="rep-moves rep-branch rep-view${skip ? ' rep-skipped' : ''}" style="--d:${depth}" data-vline="${repViewLines.length - 1}">${repMoveHtml(sans, from, -1, 1e9, grey)}</p>`);
    for(const k of cur.kids) chain(k, depth + 1);
  };
  for(const k of root.kids) chain(k, 0);
  return out.join('');
}
// A new line, built on the board from their move your study has no answer to: the engine's top answer proposed (its
// move shown at every step, with the evaluation bar), your answers in your games graded under it; play your own
// moves (either side) to change or extend the line, step through it, then add it or skip it (offered again once
// more games meet it)
function renderRepLine(){
  // (Edit: one of your lines, changed from any of their moves; nothing kept until you add it)
  const app = document.getElementById('app'), gs = repGameStats(), st = repLoad(), lv = rep.lv, ed = lv && lv.edit;
  const x = ed ? { id:'edit', c:ed.c, sans:[], replies:{} } : lv && (lv.op || repPropById(lv.id));
  const opn = !!x && x.kind==='open';   // (an opening from Import's list: its moves, yours to take on)
  const yours = !ed && !!x && (x.kind==='dev' || x.kind==='var');   // (a move of yours: from your games, or your study's move to avoid)
  if(x && x.kind==='dev'){ const ck = st.chk[x.id]; if(ck && ck.label){ x.label = ck.label; x.info = ck.info; } }   // (its latest grade: the one on screen)
  const bad = yours && BAD_GRADES.includes(x.label);   // (Off your line: a weaker move of yours, not to add; Skip only)
  if(!x){ rep.view = 'review'; return renderRepReview(); }
  let pr = ed ? lv.pr : st.prop[x.id];
  if(!ed && (!pr || !Array.isArray(pr.line) || 'done' in pr || pr.line.slice(0, x.sans.length).join(' ')!==x.sans.join(' '))) pr = st.prop[x.id] = { line:x.sans.slice(), auto:false };   // (an opening from the list: its moves as they are, your answer yours to play)   // (their move: your answer proposed; yours: their answer is yours to play)
  const gapN = x.sans.length;
  // (no answer of the engine's added for you (it was, once): your own, played on the board)
  if(!ed && pr.auto){ pr = st.prop[x.id] = { line:x.sans.slice(), auto:false }; repSave(); }
  // (what's new in it: the moves not in your study; one of yours where your study has another: an alternative)
  let firstNew = -1;
  { const g3 = repGame(); pr.line.forEach((m, i)=>{ const k = repKey(g3.fen()), ms = repMoves(x.c, k);
      if(i >= (opn ? 0 : gapN - 1) && !ms.some(a=>a[0]===m && a[1]!==2)){ if(firstNew < 0) firstNew = i; }
      g3.move(m); }); }
  // (Edit: the line as you entered it; its moves no other line has (from the last one it shares), yours to cut; Save
  // for the line cut or continued, Add for another line from it, which keeps it)
  let edDiv = 0, edFloor = 0, edMode = '';
  if(ed){ const o = ed.line; while(edDiv < o.length && edDiv < pr.line.length && o[edDiv]===pr.line[edDiv]) edDiv++;
    for(const ch of repChunks(ed.c)){ const t = ch.sans; let i = 0; while(i < t.length && i < o.length && t[i]===o[i]) i++; if(i < t.length && i > edFloor) edFloor = i; }   // (a line that leaves this one after i moves, or goes on from it (another chapter's): those i shared)
    edFloor = Math.max(edFloor, Math.min(ed.from, o.length));
    edMode = edDiv===o.length && edDiv===pr.line.length ? '' : edDiv===pr.line.length ? 'cut' : edDiv===o.length ? 'more' : 'add'; }
  // (Remove: the row's moves, from where its chapter starts (a new opening's row shows the moves before it, other
  // chapters'); its own, or the lines going on from them all skipped: those go with it)
  const rmFrom = ed ? Math.max(ed.from, ((repChunks(ed.c).find(x=>x.key===ed.line.join(' ')) || {}).from) || 0) : 0;
  const rmKids = ed ? (()=>{ const o = ed.line, all = repChunks(ed.c), ends = all.filter(x=>!all.some(y=>y!==x && y.sans.length > x.sans.length && x.sans.every((m, i)=>y.sans[i]===m)));
    return ends.filter(e=>{ if(e.key===o.join(' ')) return false; let i = 0; while(i < e.sans.length && i < o.length && e.sans[i]===o[i]) i++; return i > rmFrom; }); })() : [];
  const rmOk = !!ed && rmKids.every(e=>repSkippedAt(ed.c, e.key));
  const hasNew = ed ? edMode==='more' || edMode==='add' : opn ? firstNew >= 0 : yours ? !(bad && x.kind==='dev') : pr.line.length > gapN;   // (a move of yours: added as it is; an error from your games: not to add)
  const skipped = ed ? repSkippedAt(ed.c, ed.p) : opn ? false : st.skip.some(k=>k.id===x.id && k.n >= x.n);   // (a proposal: until more games against it)   // (skipped: Unskip; not to add, a line of yours to remove)
  const line = pr.line, ply = lv.ply = Math.max(0, Math.min(lv.ply, line.length));
  const yourTurn = opn && (line.length % 2 ? 'w' : 'b')!==x.c;   // (a new line stopping on your own turn: nothing to add before you pick your move)
  const canCut = ed ? ply > 0 && (ply - 1 >= edDiv || ply - 1 >= edFloor) : ply > gapN;   // (Edit: a new move, or one of the line's own)
  const g = new Chess(); let last = null; line.slice(0, ply).forEach(m=>{ last = g.move(m); });
  const fen = g.fen(), top = x.c==='b' ? 'w' : 'b';
  // the position shown: searched as the explorer searches it (1.5 s, three lines, its reading shown as it deepens)
  const ev = explorerEval(fen, EXPLORER_MS), failed = evalFailed(ev), done = ev && !failed && ev.lines.length ? ev.lines[0] : null, live = !ev ? explorerLive[fen] : null;
  const cur = done || live, info = cur ? Object.assign(toWhitePerspective(cur, fen), { uci:cur.uci, san:(()=>{ const m = cur.uci && new Chess(fen).move({ from:cur.uci.slice(0, 2), to:cur.uci.slice(2, 4), promotion:cur.uci[4] }); return m && m.san; })(),
    alts:done ? goodAlts(ev.lines) : live.alts || [] }) : null;
  const mine = v=>v && (v.mate!=null ? { mate:v.mate * (x.c==='w' ? 1 : -1) } : { cp:v.cp * (x.c==='w' ? 1 : -1) });
  const no = i=>Math.floor(i / 2) + 1 + (i % 2 ? '… ' : '. ');
  // the bar as the explorer's: it stays where it was until the new reading, then eases there
  if(info){ lv.lastPct = info.mate===0 ? (fen.split(' ')[1]==='b' ? 99 : 1) : cpToPct(info.cp, info.mate); lv.lastInfo = info; }
  const pct = lv.lastPct ?? 50;
  const sansL = line.slice(0, ply);
  const lichess = `https://lichess.org/analysis/pgn/${sansL.map(m=>encodeURIComponent(m.replace(/[+#]/g, ''))).join('_')}?color=${x.c==='b' ? 'black' : 'white'}#${ply}`;
  // how often their move is played (Lichess, every level), and the most played moves here
  const preG = new Chess(); x.sans.slice(0, -1).forEach(m=>preG.move(m)); const gapPct = popPct(movePopularity(preG.fen()), x.san);
  const popOn = !!st.o.pop, pop = movePopularity(fen), popTop = pop && pop.top ? pop.top.slice(0, 3) : [];
  const mostG = popOn && popTop.length && done ? repMoveGrade(fen, popTop[0], ev.lines) : null;   // (the most played move, graded against the top one)
  // (another move of yours where your line has one: that move's reading, to compare the new line with)
  let altMain = null, altFen = null, altIdx = -1;
  if(yours){ altMain = x.main; altFen = preG.fen(); altIdx = gapN - 1; }
  else if(ed && edMode==='add' && edDiv < ed.line.length){ const g5 = new Chess(); line.slice(0, edDiv).forEach(m=>g5.move(m));   // (Edit: the line you entered, where you left it with a move of yours)
    if(g5.turn()===x.c){ altMain = ed.line[edDiv]; altFen = g5.fen(); altIdx = edDiv; } }
  // (one search of the position where you choose, the explorer's, shown as its top move there: your move, your line's
  // move and a new line ending on your move all read from it, so the numbers agree)
  // (a move of yours from your games: searched as long as its check was (depth 20), so its grade doesn't change with a
  // quicker look and the case stays put: Alternative or Off your line)
  const altEv = altFen ? explorerEval(altFen, yours && x.kind==='dev' ? REVIEW_CAP_MS : EXPLORER_MS, altFen!==fen) : null, altLines = altEv && !evalFailed(altEv) && altEv.lines.length ? altEv.lines : null;
  const gMine = altLines ? repMoveGrade(altFen, line[altIdx], altLines) : null, gMain = altLines && altMain ? repMoveGrade(altFen, altMain, altLines) : null;
  const altInfo = gMain && gMain.info;
  if(gMine && x.kind==='dev' && st.chk[x.id] && st.chk[x.id].label!==gMine.label){ Object.assign(st.chk[x.id], { label:gMine.label, info:gMine.info }); repSave(); setTimeout(render, 0); }   // (the grade on screen decides: Add or not, and the tree's)
  const myG = gMine || (yours && x.label ? { label:x.label, info:x.info } : null);
  // (the top move here, or the most played)
  const topTxt = popOn ? (pop ? (popTop.length ? `Most played: ${escHtml(sanIn(popTop[0], fen.split(' ')[1]))} (${mostG ? `${fmtSigned(mostG.info)} · ` : '… · '}${popPct(pop, popTop[0])}).` : 'No games recorded from this position.') : lichessAuth && lichessAuth.token ? 'Most played: …' : 'Most played: sign in with Lichess.')
    : info && info.san ? `Top move: ${escHtml(sanIn(info.san, fen.split(' ')[1]))} (${fmtSigned(info)}${popPct(pop, info.san) ? ' · ' + popPct(pop, info.san) : ''}).` : '';
  // What the panel says, the same on every line screen: before the decision (and on Import line, before its end), the
  // next move as Your line says it; at the decision (a proposal opens there: after their move, or before yours), the
  // question in grey, the top move, your games' or study's move and your repertoire's; past it, the top move.
  const grade = (san, extra, lab)=>{ const r = (done && ev.lines.length ? repMoveGrade(fen, san, ev.lines) : null) || (yours && ply===gapN - 1 && san===x.san ? myG : null);   // (your proposed move: its grade so far, until this reading's)
    return `${escHtml(sanIn(san, fen.split(' ')[1]))} (${r ? (lab ? `<span style="color:${labelColor(r.label)}">${r.label}</span> ` : '') + fmtSigned(r.info) : '…'}${extra ? ' · ' + extra : ''})`; };   // (lab: the move proposed, with its grade)
  const games = n=>n + (n > 1 ? ' games' : ' game');
  const list = (what, ms)=>`${what} move${ms.length > 1 ? 's' : ''}: ${ms.join(', ')}.`;
  const dil = ed ? -1 : opn ? line.length : yours ? gapN - 1 : gapN, nx = line[ply];
  const atDil = ()=>{
    const sd = (gapN - 1) % 2 ? 'b' : 'w', mv = no(gapN - 1) + sanIn(x.san, sd), alt = yours ? repMoves(x.c, repKey(fen)).filter(m=>m[1]!==2 && m[0]!==x.san) : [];
    const out = [escHtml(bad && x.kind==='dev' && alt.length ? `${mv} instead of ${no(gapN - 1)}${sanIn(alt[0][0], sd)}: your line is better.` : yours ? (alt.length ? `${mv} instead of ${no(gapN - 1)}${sanIn(alt[0][0], sd)}: keep both?` : `Keep ${mv}?`) : `${mv}: what's your answer?`)];   // (then your games' or study's move, your repertoire's, the top move)
    if(x.kind==='var') out.push(list('Study', [grade(x.san, popPct(pop, x.san), true)]));
    else if(yours) out.push(list('Game', [grade(x.san, x.n ? games(x.n) : '', true)]));
    else { const rs = Object.entries(x.replies).sort((a, b)=>b[1] - a[1]); out.push(rs.length ? list('Game', rs.map(([m, n])=>grade(m, games(n), true))) : x.popTop ? 'Not met in your games yet.' : 'Not answered in your games.');
      const why = (!rs.length || repGamesInImport) && x.kind!=='var' && repWhy(x);   // (why it's proposed: not met, or met and never answered; the beta: met and answered well too)
      if(why && why!=='weak'){ const sh = x.pop ?? (st.chk[x.id] || {}).pct, pc = sh==null ? '' : ` (${sh < 1 ? '<1' : Math.round(sh)}%)`;   // (without Lichess: no share)
        out.push(why==='both' ? `The engine's best move and the most played here${pc}.` : why==='best' ? `The engine's best move here${pc}.` : `The most played here${pc}.`); } }   // (a popular reply: from Import › Games)
    const mine = yours ? repMoves(x.c, repKey(fen)).filter(m=>m[1]!==2 && m[0]!==x.san) : [];
    if(mine.length) out.push(list('Repertoire', mine.map(m=>grade(m[0]))));   // (its evaluation; not how often it's played)
    return out.map((t, i)=>i ? `<span class="rep-q">${t}</span>` : t).join('<br>'); };   // (the question in white, what we know in grey)
  const opNow = ()=>escHtml((openingOf(line.slice(0, ply)) || (ply ? '' : 'Starting position')).replace(': ', ' · '));   // (the opening of the position shown)
  const promptHtml = !ed && !opn ? (ply===dil ? atDil() : opNow())   // (New answer, Alternative: the question at the decision; before and after it, the opening, as New line)
    : opn ? [opNow(), ply===dil && firstNew < 0 ? '<span class="rep-q">In your repertoire already: play on to extend it.</span>' : ''].filter(Boolean).join('<br>')   // (Import line, as Your line: the opening of the position shown)
    : (()=>{   // (Edit, Import line's end: what the new line gives; Edit, changed: the line as it was)
      const cmp = altMain && !ed ? `<br>With ${escHtml(sanIn(altMain, altFen ? altFen.split(' ')[1] : 'w'))}, your existing line is at ${altInfo ? fmtSigned(altInfo) : '…'}.` : '';
      // (Edit: its question, or, changed (cut too), the line as it was, in grey; then the top move)
      if(ed) return opNow() + '<br>' + (!edMode ? '<span class="rep-q">Extend, reduce or branch off this line.</span>'
        : `<span class="rep-q">The initial line ended at ${(()=>{ const h = new Chess(); ed.line.forEach(m=>h.move(m)); const f = h.fen(), r = (explorerEval(f, EXPLORER_MS, true), repReading(f)); return r ? fmtSigned(toWhitePerspective(r, f)) : '…'; })()}.</span><br><span class="rep-q">${repMoveHtml(ed.line, Math.min(edFloor < ed.line.length ? edFloor : ed.from, edDiv))}</span>`);   // (grey: it's the line as it was)   // (the position its last move leaves, searched too)
      return hasNew ? (topTxt || '…') + cmp : 'In your repertoire already: play on to extend it.'; })();
  const noteHtml = '';
  app.innerHTML = `
    <div class="title-row rep-tr">
      <button class="icon-btn back keep" id="repLineBack" aria-label="Back">${BACK_ARROW}</button>
      <h1>${ed ? 'Edit line' : opn ? 'New line' : repGamesInImport && x.kind!=='var' ? REP_CAUSE[repCause(x)] : bad && x.kind==='dev' ? 'Off your line' : yours ? 'Alternative' : 'New answer'}</h1>
      ${ed && edMode ? `<button class="title-chip" id="repEdCancel">Cancel</button>${edMode==='add' ? `<button class="title-chip rep-add" id="repAddLine">Add</button>` : `<button class="title-chip rep-add" id="repSaveLine">Save</button>`}`   /* (Edit, the line changed: Cancel, then Save or Add) */
       : `${skipped && (ed || x.kind==='var') ? (ed ? `<button class="title-chip rep-rm${rmOk ? '' : ' rep-off'}" id="repRmLine" ${rmOk ? '' : 'aria-disabled="true"'}>${lv.rmAsk ? 'Confirm' : 'Remove'}</button>` : x.kind==='var' ? `<button class="title-chip rep-rm" id="repRmVar">${lv.rmAsk ? 'Confirm' : 'Remove'}</button>` : '') : bad && x.kind==='dev' || ed ? '' : `<button class="title-chip rep-add${yourTurn ? ' rep-off' : ''}" id="repAddLine" ${yourTurn ? 'aria-disabled="true"' : (hasNew || opn && !lv.back && !repBuilds.some(b=>b.key===x.c + '|' + line.join(' '))) ? '' : 'disabled'} aria-label="Add"><svg class="xl-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span class="xl-t">Add</span></button>`}${opn || lv.from==='import' && !repGamesInImport ? '' : `<button class="title-chip rep-skipc" id="repSkipLine" aria-label="${skipped ? 'Unskip' : 'Skip'}"><svg class="xl-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${skipped ? 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3' : 'M6 5l9 7-9 7zM19 5v14'}"/></svg><span class="xl-t">${skipped ? 'Unskip' : 'Skip'}</span></button>`}`}
    ${lv.rmWhy ? '<p class="depth-note rep-why">Other lines go on from this one: remove or skip them first.</p>' : ''}${lv.addWhy && yourTurn ? `<p class="depth-note rep-why">Can't add for ${x.c==='w' ? 'White' : 'Black'} on ${x.c==='w' ? 'White' : 'Black'}'s turn. Pick your move first.</p>` : ''}
    </div>
    ${repBuilds.some(b=>b.key===x.c + '|' + line.join(' ')) ? `<div class="rep-add-busy">${repProgHtml(repBuilds[0].key===x.c + '|' + line.join(' ') ? repBuilds[0].prog : 0, `Adding its common lines (${REP_BUILD_WAIT}).`)}</div>` : ''}
    <div class="posbar"><div class="pos-title">${ed ? repSeeChapter(ed) : opn ? `${escHtml((openingOf(line) || x.name).replace(': ', ' · '))}<br>${(()=>{ const pl = repOpenPlace(x, line, firstNew); const nm = repChName(x.c, pl); return firstNew < 0 ? 'In your repertoire already' : pl.i >= 0 ? 'Into ' + escHtml(nm) : nm===(openingOf(line) || x.name).replace(': ', ' · ') ? 'Into a new chapter' : 'Into a new chapter: ' + escHtml(nm); })()}` : `${escHtml((openingOf(x.sans) || '').replace(': ', ' · ')) || repGapChapter(x)}<br>${(()=>{ const pl = repPropPlace(x), nm = repChName(x.c, pl); return bad && x.kind==='dev' ? 'In ' + escHtml(nm) : pl.i >= 0 ? 'Into ' + escHtml(nm) : nm===(openingOf(x.sans) || '').replace(': ', ' · ') || !nm ? 'Into a new chapter' : 'Into a new chapter: ' + escHtml(nm); })()}`}</div></div>
    <div class="stage"><div class="board-col">${explorerHbarHtml(info || lv.lastInfo, pct, x.c==='b', false)}${repPlayer(fen, top)}<div class="board-outer"><div class="board" id="board"></div><svg class="arrows" id="arrows" viewBox="0 0 480 480"></svg></div>${repPlayer(fen, top==='w' ? 'b' : 'w')}</div></div>
    ${REP_SIDES_ROOM}
    ${stackedPanel(`
      ${repMvIn(repMoveHtml(line, 0, ply - 1, ed ? Math.min(ed.from, firstNew < 0 ? ed.from : firstNew) : repFresh(x, line, opn ? firstNew : gapN - 1)))}
      ${repTxtHtml(String(promptHtml).split('<br>').concat(noteHtml ? [`<span class="rep-q">${noteHtml}</span>`] : []), lv.open)}
      <div class="actions-row xp-nav">
        <a class="btn secondary lichess-open icon-only xp-li" href="${lichess}" target="_blank" rel="noopener" aria-label="Analyze on Lichess" title="Analyze on Lichess">${LICHESS_LOGO}</a>${opn ? `<button class="icon-btn" id="repLineFlip" aria-label="Add it for the other side" title="Add it for the other side">${FLIP_ICON}</button>` : ed || repGamesInImport ? `<button class="icon-btn" id="repEdFlip" aria-label="Flip the board" title="Flip the board">${FLIP_ICON}</button>` : `<button class="icon-btn" id="repLineXp" aria-label="Explore" title="Explore">${SIDE_ICONS.explorer}</button>`}${(ps=>`<button class="icon-btn rep-pop${popOn ? ' on' : ''}${ps.cls}" id="repPop" aria-pressed="${popOn}" aria-label="${ps.label}" title="${ps.label}">${ps.badge}`)(popBtnState(popOn, fen))}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V12M12 20V5M19 20v-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
        <span class="xp-steps"><button class="icon-btn" id="repCut" aria-label="Remove the last move" title="Remove the last move" ${canCut ? '' : 'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z M12 9l6 6 M18 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg></button><button class="icon-btn" id="repPrev" aria-label="Previous move" ${ply ? '' : 'disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 3L5 8l6 5z" fill="currentColor"/></svg></button><button class="icon-btn" id="repNextMv" aria-label="Next move" ${ply < line.length ? '' : 'disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l6 5-6 5z" fill="currentColor"/></svg></button></span>
      </div>`, [])}`;
  repTxtWire(lv);
  // the board: from their move on, play a move (either side) to change the line there or go on with it
  const bs = boardObjFromGame(g), canPlay = ply >= gapN && !g.game_over();
  const dest = canPlay && lv.sel ? g.moves({ square:lv.sel, verbose:true }).map(m=>m.to) : [];
  const playMv = mv=>{ pr.line = line[ply]===mv.san ? line : line.slice(0, ply).concat(mv.san); pr.auto = false; lv.ply = ply + 1; lv.sel = null; lv.rmWhy = false; repSave(); repSlide(mv); render(); };   // (the line's own move: the line goes on)
  // (the move that came here, an error: its badge on its square, as in your games)
  if(last && ply > 0) queueMicrotask(()=>repMoveBadge(last.before || (()=>{ const h = new Chess(); line.slice(0, ply - 1).forEach(m=>h.move(m)); return h.fen(); })(), last));
  renderBoard(document.getElementById('board'), bs, last ? { squares:[last.from, last.to] } : null, { selectedSq:lv.sel, destSquares:dest, onSquareClick: sq=>{
    if(!canPlay) return;
    if(lv.sel && dest.includes(sq)){
      const legal = g.moves({ square:lv.sel, verbose:true }).filter(m=>m.to===sq);
      if(legal.some(m=>m.promotion)){ promoPending = { from:lv.sel, to:sq }; render(); return; }
      playMv(legal[0]); return;
    }
    const pc = bs[sq]; lv.sel = pc && colorOf(pc)===g.turn() && sq!==lv.sel ? sq : null; render();
  } });
  if(promoPending && canPlay) showPromotionPicker(g, mv=>{ promoPending = null; playMv(mv); });
  // arrows: the engine's top move and other good ones; or, Most played on, the three most played moves with how often
  if(popOn && popTop.length){ const ms = popTop.map(m=>new Chess(fen).move(m)).filter(Boolean);   // (no games recorded: the engine's moves instead)
    drawArrows(document.getElementById('arrows'), ms.slice().reverse().map((m, i, a)=>({ from:m.from, to:m.to, color:'var(--system)', opacity:i===a.length - 1 ? .8 : .5, label:popPct(pop, m.san) })), 'rl_'); }
  else if(info && info.uci) drawArrows(document.getElementById('arrows'), (info.alts || []).map(u=>({ from:u.slice(0, 2), to:u.slice(2, 4), color:'var(--system)', opacity:.5 }))
    .concat({ from:info.uci.slice(0, 2), to:info.uci.slice(2, 4), color:'var(--system)' }), 'rl_');   // (other good moves fainter, under the top one)
  const li = app.querySelector('.layer:not(.ghost) .xp-li') || app.querySelector('.xp-li'); if(li && li.offsetHeight) app.style.setProperty('--xp-btn-h', li.offsetHeight + 'px');   // (the row's buttons as tall as Lichess's, as in the explorer)
  xpBarEase(pct);
  const mvEl = document.getElementById('repMv');
  if(mvEl){ const cur = mvEl.querySelector('.rep-cur'); if(cur) repMvTo(mvEl, cur); repMvFade(mvEl);
    mvEl.querySelectorAll('[data-ply]').forEach(b=>b.onclick = ()=>{ lv.ply = +b.dataset.ply; lv.sel = null; lv.rmWhy = false; render(); }); }
  const on = (id, f)=>{ const el = document.getElementById(id); if(el) el.onclick = f; };
  const step = dl=>{ const n = Math.max(0, Math.min(line.length, ply + dl)); if(n===ply) return; lv.ply = n; lv.sel = null; lv.rmWhy = false;
    if(dl > 0){ const mv = new Chess(fen).move(line[ply]); if(mv) repSlide(mv); } render(); };
  on('repLineBack', ()=>{ if(lv.back) delete st.prop[x.id]; rep.view = lv.back && lv.back.edit ? 'see' : ed ? 'see' : opn || lv.from==='import' ? 'import' : 'review'; render(); });
  on('repPrev', ()=>step(-1)); on('repNextMv', ()=>step(1));
  // a step back, the line cut there (their move stays)
  on('repCut', ()=>{ if(!canCut) return; pr.line = line.slice(0, ply - 1); pr.auto = false; lv.ply = ply - 1; lv.sel = null; repSave(); render(); });
  on('repPop', ()=>{ st.o.pop = !popOn; repSave(); render(); });
  on('repLineXp', ()=>exploreFrom({ fen, sans:sansL, ply, flip:x.c==='b' }));
  // (an opening from Import's list: added for White or Black, the board turned to that side)
  // (Edit, and the beta's lines from your games: flipped, the line for your other side, a new line there (as the openings
  // list's); flipped again, back to it as it was, with the moves you played)
  on('repEdFlip', ()=>{ const c = x.c==='w' ? 'b' : 'w', op = repOpOf(c, { name:openingOf(pr.line) || 'New line', sans:pr.line.slice(0, 1) }); op.id = 'o|' + c + '|flip';
    st.prop[op.id] = { line:pr.line.slice(), auto:false }; rep.lv = { id:op.id, op, ply, from:lv.from, back:lv }; repSave(); render(); });
  on('repLineFlip', ()=>{ const c = x.c==='w' ? 'b' : 'w';
    if(lv.back){ const b = lv.back; delete st.prop[x.id];   // (flipped back: the line or Edit it came from, with these moves)
      if(b.edit) b.pr = Object.assign({}, b.pr, { line:pr.line.slice() }); else st.prop[b.id] = { line:pr.line.slice(), auto:false };
      rep.lv = Object.assign({}, b, { ply }); repSave(); render(); return; }
    const op = Object.assign({}, x, { c, id:'o|' + c + '|' + x.name }); st.prop[op.id] = { line:pr.line.slice(), auto:false }; delete st.prop[x.id];
    rep.c = c; rep.lv = Object.assign({}, lv, { id:op.id, op }); repSave(); render(); });
  repLineKeys.step = step;
  on('repSkipLine', ()=>{
    if(ed){ const was = repSkippedAt(ed.c, ed.p); st.skipL = (st.skipL || []).filter(k=>!(k.c===ed.c && k.p===ed.p)); if(!was) st.skipL.push({ c:ed.c, p:ed.p }); }   // (this line out of the drills)
    else { const was = skipped; st.skip = st.skip.filter(k=>k.id!==x.id); if(!was) st.skip.push({ id:x.id, n:x.n }); }   // (Unskip: proposed again)
    lv.rmAsk = lv.rmWhy = false; repSave(); render(); });   // (you stay on the line)
  // Remove (a line with nothing branching from it): its own moves out of your study, here and in its Lichess chapter
  on('repRmLine', ()=>{
    if(!rmOk){ lv.rmWhy = !lv.rmWhy; render(); if(lv.rmWhy) setTimeout(()=>document.addEventListener('click', ()=>{ if(lv.rmWhy){ lv.rmWhy = false; render(); } }, { once:true }), 0); return; }   // (off: why, in a note under it; a tap anywhere closes it)
    if(!lv.rmAsk){ lv.rmAsk = true; render(); return; }
    repActRemove(ed.c, [ed.p].concat(rmKids.map(e=>e.key)));   // (this line, and the skipped ones going on from it)
    rep.view = 'review'; render(); });
  // Remove (a study's example, skipped): out of your study, here and in the Lichess chapters holding it
  on('repRmVar', ()=>{
    if(!lv.rmAsk){ lv.rmAsk = true; render(); return; }
    repActRemoveVar(x);
    rep.view = 'review'; render(); });
  on('repEdCancel', ()=>{ pr.line = ed.line.slice(); lv.ply = lv.ply0; lv.sel = null; lv.rmAsk = lv.rmWhy = false; render(); });   // (as you entered it)
  on('repSaveLine', ()=>{
    if(edMode!=='cut' && edMode!=='more') return;
    repActSave(ed, line, edMode==='cut');
    // (back to your line as it is now; cut to nothing of its own: the tree)
    if(line.length <= ed.from){ rep.view = 'review'; render(); return; }
    rep.vw = Object.assign({}, ed, { line:line.slice(), p:line.join(' '), ply:Math.min(ply, line.length) }); rep.view = 'see'; render(); });
  const common = opn && !lv.back && !repBuilds.some(b=>b.key===x.c + '|' + repWizBase(x.c, line).join(' '));   // (the beta, from the openings list: this line alone, or with its common lines)
  on('repAddLine', ()=>{
    if(yourTurn){ lv.addWhy = !lv.addWhy; render(); if(lv.addWhy) setTimeout(()=>document.addEventListener('click', ()=>{ if(lv.addWhy){ lv.addWhy = false; render(); } }, { once:true }), 0); return; }   // (off: why, as Remove's note)
    if(common){ const wb = repWizBase(x.c, line); repAddChoice(repStarterCounts(x.c, wb), hasNew, addOne, layer=>{ repCommonAdd(x.c, wb.slice(), layer); repShowAdded(); }); return; }
    addOne();
  });
  function addOne(){
    if(!hasNew) return;
    stat('rep', { a:'add', src:ed ? 'edit' : opn ? 'new' : yours ? 'alt' : 'answer' });   // (usage: a line added, by its case)
    if(x.kind==='var') st.alt[x.c + '|' + x.k + '|' + x.san] = true;   // (your study's move to avoid: one of yours now)
    // (its chapter: as a proposal's; Edit, a branch naming another opening (3. Bc4 off a Ruy Lopez: the Italian) goes to that
    // opening's chapter, otherwise the line's own)
    const edK = ed ? (()=>{ const g7 = new Chess(); line.slice(0, edDiv).forEach(m=>g7.move(m)); return repKey(g7.fen()); })() : null;
    const pl = ed ? repPropPlace({ c:x.c, k:edK, sans:line.slice(0, edDiv + 1) }) : opn ? repOpenPlace(x, line, firstNew) : repPropPlace(x);
    const nm = (ed && !pl.name && (pl.i < 0 || openingOf(line.slice(0, edDiv + 1), true)===null) ? ed.ch : pl.i >= 0 ? REPERTOIRE[x.c].ch[pl.i] : pl.name) || openingFam(openingOf(line)) || 'Openings'; 
    repActAdd(x.c, line, nm, ed ? 'edit' : opn ? 'open' : undefined);
    if(!ed) delete st.prop[x.id]; repSave(); repGames = null; rep.view = lv.back ? (lv.back.edit ? 'see' : 'import') : opn || lv.from==='import' ? 'import' : 'review'; render();   // (an opening: back to the list, where you were)
  }
}
// (Add, from the openings list: this line alone, or with its common lines)
function repAddChoice(counts, hasNew, one, common){   // (counts: each depth's lines, when worked out already; else built first)
  if(document.getElementById('raModal')) return;
  const div = document.createElement('div'); div.className = 'modal-backdrop'; div.id = 'raModal'; div.dataset.scr = screen;
  const close = ()=>div.remove();
  const opts = `<button class="btn ra-opt" data-ra-layer="${REP_LAYER_DEF}" id="raCommon"><span class="ra-t">With its common lines</span><span class="ra-d">${counts ? 'Already worked out.' : REP_BUILD_WAIT[0].toUpperCase() + REP_BUILD_WAIT.slice(1) + '.'}</span></button>`;   // (Solid, its depth changed afterwards in Import; worked out ahead or not, the same button)
  div.innerHTML = `<div class="modal-backdrop-inner"><div class="modal-box ra-box" role="dialog" aria-label="Add"><h3>Add</h3>
    <button class="btn secondary ra-opt" id="raOne" ${hasNew ? '' : 'disabled'}><span class="ra-t">Just this line</span><span class="ra-d">${hasNew ? 'The moves shown, as they are.' : 'In your repertoire already.'}</span></button>
    ${opts}
    <div class="modal-actions"><button class="btn secondary" id="raClose">Cancel</button></div></div></div>`;
  document.body.appendChild(div);
  document.getElementById('raClose').onclick = close;
  document.getElementById('raOne').onclick = ()=>{ close(); one(); };
  div.querySelectorAll('[data-ra-layer]').forEach(b=>b.onclick = ()=>{ close(); common(+b.dataset.raLayer); });
  div.addEventListener('click', e=>{ if(e.target===div || e.target.classList.contains('modal-backdrop-inner')) close(); });
}
// One of your lines on the board (from the Review's tree): step through it, the engine's top move and other good ones
// (or the most played), the study's comment on each move; Lichess, Explore
// (where a line of yours comes from: your Lichess study, a proposal from your games, or your own edit)
// (a line in your study too (one of your own chapters, the same, longer or shorter): from your study, whatever else has it)
const repInMyStudy = v=>{ const st = repLoad(), made = new Set((st.newCh || []).filter(x=>x.c===v.c).map(x=>x.name)), recs = new Set((st.lines || []).filter(x=>x.c===v.c && x.ch && !x.own).map(x=>x.ch));
  return repStudyPaths(v.c).some(([nm, l])=>{ if(made.has(nm) || recs.has(nm)) return false; const k = l.join(' '); return k===v.p || k.startsWith(v.p + ' ') || v.p.startsWith(k + ' '); }); };
const repLineSrc = v=>{ if(repInMyStudy(v)) return 'From your study';
  const l = (repLoad().lines || []).find(l=>l.c===v.c && (v.p===l.line.join(' ') || v.p.startsWith(l.line.join(' ') + ' ') || l.line.join(' ').startsWith(v.p + ' ')) && l.line.length > v.from);
  return !l ? 'From your study' : l.src==='edit' ? 'From your edits' : l.src==='open' ? 'From the openings list' : 'From your games'; };
const repSeeChapter = v=>{ const sh = repShownCh({ ch:v.ch, sans:v.line, key:(v.line || []).join(' ') }) || v.ch, t = sh.indexOf(': ');   // (as Repertoire shows it)
  return escHtml(t < 0 ? sh : sh.slice(0, t) + ' · ' + sh.slice(t + 2)) + `<br>${repLineSrc(v)}`; };
