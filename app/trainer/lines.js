// ================= Repertoire (beta; the owner's own repertoire for now) =================
// Your openings, from your Lichess studies (scripts/repertoire.py: one tree per colour, positions keyed so that
// transpositions meet). A drill is a line: a path through the study cut where its chapter changes (setup chapters
// their own), from your first move in it to its end, the moves before skipped (the one just before played on the
// board). A wrong move stays on the board, graded by the engine against the study's move (or the study's answer to
// it), until Try again; Show move draws your move. A line played to its end is checked as a whole: all found first
// time, for longer each time in a row (1, 3, 7, 14, 30, 60, 150 days, up to a fifth of a day per position in the
// repertoire: about 3 weeks for 100 positions, 14 days at least); a retry or a move shown anywhere, for today only.
// The pile: due lines first (most missed, then longest not played, shuffled; your games' lines ahead), then the
// checked ones not played yet in this round, then the ones played in it (the earliest first): every line once
// before one comes back; never the same chapter twice in a row if another is as much in need. A round ends with a
// new day, or once every line has been played in it: a new shuffle, nothing unchecked. Status: lines, checked today,
// due. Your games: a Review lists the replies you have no line for (with a move to add) and where you left your line.
const REPERTOIRE = /*REPERTOIRE*//*END REPERTOIRE*/;
const repOn = ()=>true;
// The repertoire built into the app is the owner's (and the tests'): anyone else starts with none, theirs to build
const REP_BUILTIN = JSON.parse(JSON.stringify(REPERTOIRE));
const repBuiltinOn = ()=>!(repStore && repStore.nb) && (isOwner() || (()=>{ try{ return localStorage.getItem('cst.repBuiltin')==='1'; }catch(e){ return false; } })());   // (nb: reset, the built-in one gone too)
const REP_LADDER = [1, 3, 7, 14, 30, 60, 150], REP_DAY = 864e5;   // days checked by box (1 on)
// The gaps for this repertoire: up to a fifth of a day per position (14 to 150 days: about 3 weeks for 100 positions)
function repGaps(){
  let n = 0; for(const c of ['w', 'b']) n += repIndex(c).items.length;
  const cap = Math.max(14, Math.min(150, Math.round(n / 5)));
  return REP_LADDER.filter(g=>g < cap).concat(cap);
}
const repMidnight = t=>new Date(t).setHours(0, 0, 0, 0);
// a position's place in a shuffle: the same through the round
const repJitter = (seed, k)=>{ let h = seed >>> 0; for(let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 2654435761) >>> 0; return (h % 1000) / 1000; };
// (a game only replayed, move by move (fen, turn, move as chess.js): each step worked out once, then remembered: the same
// openings are gone through thousands of times)
const repSteps = new Map();
function repGame(fen = EXPLORER_START){
  let f = fen; return { fen:()=>f, turn:()=>f.split(' ')[1], move(m, o){
    const k = f + '|' + m + (o ? '~' : ''); let r = repSteps.get(k);
    if(r===undefined){ const g = new Chess(f), mv = g.move(m, o); r = mv ? { fen:g.fen(), mv } : null; if(repSteps.size > 30000) repSteps.clear(); repSteps.set(k, r); }
    if(!r) return null; f = r.fen; return r.mv; } };
}
const repKey = fen=>fen.split(' ').slice(0, 3).join(' ');
let repDataVer = 0;   // (the repertoire's data changed: synced from its Lichess study)
let rep = null;          // { c: 'w' | 'b' | 'both', drill, view: 'train' | 'review' }
let repStore = null;     // { s: { 'w|key': [box, due, seen] }, add: [{ c, k, san, flag }], skip: ['w|key|san'] }
function repLoad(){
  if(repStore) return repStore;
  try{ repStore = JSON.parse(localStorage.getItem('cst.rep') || 'null'); }catch(e){}
  repStore = Object.assign({ s:{}, l:{}, skip:[], skipL:[], rm:[], rmL:[], vg:{}, alt:{}, newCh:[], prop:{}, lines:[], chk:{}, c:'both', o:{ comment:false } }, repStore || {});
  // (from before your lines were the only record (22 December 2026): the moves kept beside them, a line of yours each if in none)
  if(repStore.add){ if(repStore.add.length) repStore.addOld = repStore.add; delete repStore.add; }
  repSnap = repItems(repStore);   // (changes from here on are stamped)
  if(!repStore.lt) repStore.lt = Date.now();
  for(const c of ['w', 'b']) REPERTOIRE[c] = repBuiltinOn() ? Object.assign(JSON.parse(JSON.stringify(REP_BUILTIN[c])), { bi:1 }) : { n:{}, c:[], ch:[], mk:{} };
  repDataVer++; for(const c of ['w', 'b']){ delete repIdx[c]; delete repChunkIdx[c]; } repGames = null;   // (loaded again: nothing kept from before)
  if(repStore.study && repStore.studyPgn) try{ repApplyData(repReadStudy()); }catch(e){}   // (the study as last read)
  repTidy();
  // (from before the gaps followed the repertoire's size: checked no longer than its longest gap; boxes past it at it)
  try{ const gaps = repGaps(), lim = repMidnight(Date.now()) + gaps[gaps.length - 1] * REP_DAY;
    for(const x of Object.values(repStore.s)){ if(x[1] > lim) x[1] = lim; if(x[0] > gaps.length) x[0] = gaps.length; } }catch(e){}
  repStore.o = Object.assign({ comment:false }, repStore.o);   // (the panel's toggle: the study's comment and marks)
  repStamp();
  return repStore;
}
function repSave(){ repTidy(); repStamp(); repKeep(); repPushLater(); }
function repKeep(){   // (the browser's storage full: what can be asked again makes room, your repertoire comes first)
  const t = JSON.stringify(repStore);
  try{ localStorage.setItem('cst.rep', t); }catch(e){ try{ ['cst.pop', 'cst.stpop', 'cst.stbuild'].forEach(k=>localStorage.removeItem(k)); localStorage.setItem('cst.rep', t); }catch(e2){} } }
// ---- What's in your repertoire, kept once: your study's chapters as last read from Lichess, and st.lines, the lines the
// app added, whole, each with its chapter's name. Everything else is worked out from these two (repAdds, the chapters),
// so nothing is left behind when a line goes. st.rm: moves of your study taken out, until Lichess has them no more; st.rmL:
// its lines taken out ({ c, ch, p }: other lines may have all their moves), until then too.
// The rules, after every change (repTidy; fresh: your study just read from Lichess, so what's missing there is gone):
// 1. a line once, its moves legal; 2. a move one of your lines has is never hidden (rm); 3. rm only for moves your study
// has; 4. every line in a chapter that exists; 5. no chapter made by the app without a line, or its deletion on Lichess
// to come; 6. a line a longer one of yours goes on from is in that one's chapter
// (an opening's never in a chapter of yours, nor a line of your study's chapter in an opening's).
let repLinesVer = 0, repLinesSig = '';
function repTidy(fresh){
  const st = repStore; if(!st) return; const sure = fresh || !st.study, sending = !!st.study && (repPushN > 0 || (st.unsent || []).length > 0);   // (sending: Lichess may still get what was written before a change)
  const at = new Map();
  st.lines = st.lines.filter(x=>{ if(!x || !REPERTOIRE[x.c] || !Array.isArray(x.line) || !x.line.length || repPairs(x.line).length!==x.line.length) return false;
    const k = x.c + '|' + x.line.join(' '), y = at.get(k); if(y){ if(x.own) y.own = 1; return false; } at.set(k, x); return true; });
  const made = (c, n)=>st.newCh.some(x=>x.c===c && x.name===n), read = (c, n)=>repStudyNames(c).has(n) || !!REPERTOIRE[c].bi && REPERTOIRE[c].ch.includes(n);
  if(!(st.dv >= 2) && (sure ? st.lines.length || st.addOld || st.study : repPgnAll(st))){   // (once: from before)
    if(st.addOld) repFromAdds(st.addOld); delete st.addOld; st.dv = 2;
    for(const c of ['w', 'b']){ const mine = new Set(repStudyPaths(c).filter(([n])=>!made(c, n)).flatMap(([, l])=>repPairs(l))); st.rm = st.rm.filter(x=>x.c!==c || !mine.has(x.k + ' ' + x.san)); } }
  const used = { w:new Set(), b:new Set() }; for(const x of st.lines) for(const p of repPairs(x.line)) used[x.c].add(p);
  st.rm = st.rm.filter(x=>!used[x.c].has(x.k + ' ' + x.san) && (!sure || sending || ((REPERTOIRE[x.c].n || {})[x.k] || []).some(m=>m[0]===x.san)));
  for(const x of st.lines){ const t = x.line.join(' ') + ' ', on = st.lines.filter(y=>y!==x && y.c===x.c && y.ch && (x.own || made(y.c, y.ch)) && !(made(y.c, y.ch) && x.ch && !made(x.c, x.ch) && read(x.c, x.ch)) && (y.line.join(' ') + ' ').startsWith(t)); if(on.length && !on.some(y=>y.ch===x.ch)) x.ch = on[0].ch; }
  st.rmL = st.rmL.filter(x=>!st.lines.some(l=>l.c===x.c && l.ch===x.ch && l.line.join(' ')===x.p));   // (in that chapter again)
  if(sure && !sending) st.rmL = !st.study ? [] : st.rmL.filter(x=>repStudyPaths(x.c, true).some(([n, l])=>n===x.ch && l.join(' ')===x.p));
  if(sure){
    for(const x of st.lines){ if(!x.ch){ const p = repStudyPaths(x.c).find(([, l])=>l.join(' ')===x.line.join(' ')); x.ch = p ? p[0] : openingFam(openingOf(x.line)) || 'Openings'; if(x.src!=='open') x.own = 1; }
      if(!read(x.c, x.ch) && !made(x.c, x.ch)){ st.newCh.push({ c:x.c, name:x.ch }); if(st.study) (st.unsent = st.unsent || []).push({ c:x.c, name:x.ch }); } }
    st.newCh = st.newCh.filter((x, i)=>st.newCh.findIndex(y=>y.c===x.c && y.name===x.name)===i && (st.lines.some(l=>l.c===x.c && l.ch===x.name) || !!st.study && (sending || read(x.c, x.name))));
    if(!st.study) st.unsent = []; }
  repNewChapters();
  if(fresh && st.study) for(const x of st.newCh) if(!st.lines.some(l=>l.c===x.c && l.ch===x.name) && !(st.unsent || []).some(y=>y.c===x.c && y.name===x.name) && repChOnlyShared(x.c, x.name)) (st.unsent = st.unsent || []).push({ c:x.c, name:x.name, drop:1 });
  st.rmL = st.rmL.filter((x, i, l)=>l.findIndex(y=>y.c===x.c && y.ch===x.ch && y.p===x.p)===i);
  const sig = JSON.stringify([st.lines.map(x=>[x.c, x.line, x.ch]), st.rm, st.rmL, st.newCh]);
  if(sig!==repLinesSig){ repLinesSig = sig; repLinesVer++; repGames = null; }
}
// (a line's moves, each with its position: 'position move'; read once)
const repPairMemo = new Map();
function repPairs(l){
  const t = l.join(' '); let out = repPairMemo.get(t); if(out) return out;
  const g = repGame(); out = []; for(const m of l){ const k = repKey(g.fen()); if(!g.move(m)) break; out.push(k + ' ' + m); }
  if(repPairMemo.size > 4000) repPairMemo.clear(); repPairMemo.set(t, out); return out;
}
// The moves of your lines that your study doesn't have (at: by position, as repMoves gives them; a line's first new one with its chapter, the rest
// follow it), and all of them (used)
const repAddMemo = {};
function repAdds(c){
  const st = repLoad(), m = repAddMemo[c], sig = repDataVer + '|' + repLinesVer + '|' + st.lines.length + '|' + st.rm.length;
  if(m && m.sig===sig && m.lines===st.lines) return m;
  const at = new Map(), used = new Set(), R = REPERTOIRE[c] || { n:{}, ch:[] }, rm = new Set(st.rm.filter(x=>x.c===c).map(x=>x.k + ' ' + x.san));
  for(const x of st.lines) if(x.c===c){ let first = true;
    for(const p of repPairs(x.line)){ if(used.has(p)) continue; used.add(p); const i = p.lastIndexOf(' '), k = p.slice(0, i), san = p.slice(i + 1);
      if(!rm.has(p) && (R.n[k] || []).some(b=>b[0]===san)) continue;
      if(!at.has(k)) at.set(k, []); at.get(k).push([san, k.split(' ')[1]===c ? 1 : 0, -1, first && x.ch ? R.ch.indexOf(x.ch) : -1]); first = false; } }
  return repAddMemo[c] = { sig, lines:st.lines, at, used };
}
// (moves kept by an earlier version that no line has: each with the way to it and what follows it, a line of yours)
function repFromAdds(adds){
  const st = repStore;
  for(const c of ['w', 'b']){ const have = new Set(st.lines.filter(x=>x.c===c).flatMap(x=>repPairs(x.line))), left = adds.filter(a=>a.c===c && !have.has(a.k + ' ' + a.san)); if(!left.length) continue;
    const way = new Map([[repKey(EXPLORER_START), []]]), q = [repKey(EXPLORER_START)];
    while(q.length){ const k = q.shift(), l = way.get(k); if(l.length > 60) continue; const ms = (REPERTOIRE[c].n[k] || []).filter(m=>m[1]!==2).map(m=>m[0]).concat([...have].filter(p=>p.startsWith(k + ' ')).map(p=>p.slice(k.length + 1)), adds.filter(a=>a.c===c && a.k===k).map(a=>a.san));
      for(const m of ms){ const g = repGame(k + ' - 0 1'); if(!g.move(m)) continue; const t = repKey(g.fen()); if(!way.has(t)){ way.set(t, l.concat(m)); q.push(t); } } }
    for(const a of left){ if(have.has(a.k + ' ' + a.san) || !way.has(a.k)) continue; const l = way.get(a.k).concat(a.san);
      for(;;){ const g = repGame(); l.forEach(m=>g.move(m)); const k = repKey(g.fen()), nx = left.find(b=>b.k===k && !have.has(b.k + ' ' + b.san)); if(!nx || l.length > 60) break; l.push(nx.san); }
      repPairs(l).forEach(p=>have.add(p)); st.lines.push({ c, line:l, src:'edit', own:1 }); } }
}
// ---- The trainer's state with your account, on every device (logged in; otherwise this browser only): your drill
// progress (s, l: each position's and line's, with the time it was last played), skips, decisions and lines added,
// colour and options. Merged item by item, the latest change winning: each item's last change is stamped (tm, a
// removal too), found by comparing with what was last saved. Not synced: the engine's checks (chk, vg: each device
// makes its own) and the study as last read (Lichess has it).
const REP_SYNC_LISTS = { skip:x=>typeof x==='string' ? x : x.id,   // (a skip from before November: its id alone)
  skipL:x=>x.c + '|' + x.p, rm:x=>x.c + '|' + x.k + '|' + x.san, rmL:x=>x.c + '|' + x.ch + '|' + x.p, lines:x=>x.c + '|' + x.line.join(' '), newCh:x=>x.c + '|' + x.name };
const REP_SYNC_MAPS = ['alt', 'prop', 'sto'], REP_SYNC_ONE = ['c', 'o', 'r', 'nb', 'rz'], REP_SYNC_TIMED = ['s', 'l'];   // (timed: by their own time, [3])
let repSnap = null, repPushTimer = null, repPullAt = 0, repPulling = null;
function repItems(st){   // every stamped item: key -> its value as text
  const m = new Map();
  for(const [f, key] of Object.entries(REP_SYNC_LISTS)) for(const x of st[f] || []) m.set(f + '|' + key(x), JSON.stringify(x));
  for(const f of REP_SYNC_MAPS) for(const [k, v] of Object.entries(st[f] || {})) m.set(f + '|' + k, JSON.stringify(v));
  for(const f of REP_SYNC_ONE) if(st[f]!==undefined) m.set(f, JSON.stringify(st[f]));
  return m;
}
function repStamp(){
  const st = repStore; if(!st) return; st.tm = st.tm || {};
  const now = Date.now(), cur = repItems(st);
  if(repSnap){ for(const [k, v] of cur) if(repSnap.get(k)!==v) st.tm[k] = now; for(const k of repSnap.keys()) if(!cur.has(k)) st.tm[k] = now; }
  for(const k of Object.keys(st.tm)) if(k.startsWith('add|')) delete st.tm[k];   // (kept by an earlier version)
  repSnap = cur;
}
// (merged with your account's: from an earlier version, on a browser that had nothing yet, its moves kept beside its lines too)
function repMerged(o){ const st = repStore; if(o && !(st.dv >= 2)){ if(o.dv >= 2){ if(!st.addOld) st.dv = 2; } else if(o.add) st.addOld = (st.addOld || []).concat(o.add); } repTidy(); }
function repMerge(st, o){   // o (from your account) into st
  if(!o || o.v!==1) return false;
  const before = JSON.stringify([REP_SYNC_TIMED.map(f=>st[f]), [...repItems(st)]]);
  // (rz: the last reset, on any device: what's older is gone, here and in what comes from your account)
  const rz = Math.max(st.rz || 0, o.rz || 0);
  for(const f of REP_SYNC_TIMED){ st[f] = st[f] || {}; for(const [k, v] of Object.entries(o[f] || {})){ const mine = st[f][k]; if(!mine || ((v && v[3]) || 0) > ((mine && mine[3]) || 0)) st[f][k] = v; }
    if(rz) for(const [k, v] of Object.entries(st[f])) if(((v && v[3]) || 0) < rz) delete st[f][k]; }
  st.tm = st.tm || {}; const tm = o.tm || {};
  const pick = k=>(tm[k] || 0) > (st.tm[k] || 0);   // (theirs newer)
  const live = k=>!rz || Math.max(tm[k] || 0, st.tm[k] || 0) >= rz;   // (changed since the last reset)
  for(const [f, key] of Object.entries(REP_SYNC_LISTS)){
    const mine = st[f] || [], theirs = o[f] || [], keys = new Set([...mine, ...theirs].map(x=>f + '|' + key(x)).concat(Object.keys(tm).filter(k=>k.startsWith(f + '|'))));
    const out = [];
    for(const k of keys){ const a = mine.find(x=>f + '|' + key(x)===k), b = theirs.find(x=>f + '|' + key(x)===k), x = pick(k) ? b : a || (!(k in st.tm) && !(k in tm) ? b : a); if(x && live(k)) out.push(x); }
    st[f] = out;
  }
  for(const f of REP_SYNC_MAPS){ const mine = st[f] || {}, theirs = o[f] || {}, out = {};
    for(const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])){ const kk = f + '|' + k, v = pick(kk) ? theirs[k] : k in mine ? mine[k] : !(kk in st.tm) ? theirs[k] : undefined; if(v!==undefined && live(kk)) out[k] = v; }
    for(const kk of Object.keys(tm)) if(kk.startsWith(f + '|') && pick(kk)){ const k = kk.slice(f.length + 1); if(!(k in theirs)) delete out[k]; }
    st[f] = out; }
  for(const f of REP_SYNC_ONE) if(pick(f) && o[f]!==undefined) st[f] = o[f];
  for(const [k, t] of Object.entries(tm)) if(t > (st.tm[k] || 0)) st.tm[k] = t;
  repSnap = repItems(st);   // (what came from your account isn't a change made here)
  return JSON.stringify([REP_SYNC_TIMED.map(f=>st[f]), [...repItems(st)]])!==before;
}
const repSyncDoc = st=>{ const d = { v:1, dv:st.dv, study:st.study || null, studyB:st.studyB || null, tm:st.tm || {} }; for(const f of [...REP_SYNC_TIMED, ...Object.keys(REP_SYNC_LISTS), ...REP_SYNC_MAPS, ...REP_SYNC_ONE]) if(st[f]!==undefined) d[f] = st[f]; return d; };
// From your account (the trainer opened, the app back on screen; at most every 30 s), merged, and sent back if this
// device had newer; your study's id too when this browser has none
async function repPull(force){
  if(!metaCol || (!force && Date.now() - repPullAt < 30000)) return repPulling;
  repPullAt = Date.now();
  return repPulling = (async()=>{ try{
    const st = repLoad(), d = await metaCol.doc('repertoire').get(), v = d.exists && d.data();
    if(v && v.study && !st.study){ st.study = v.study; st.studyAt = 0; }
    const split = repAdoptB(st, v), changed = repMerge(st, v) || split; repMerged(v); repStamp();
    repKeep();
    if(JSON.stringify(repSyncDoc(st))!==JSON.stringify(v ? { ...v } : null)) repPushLater(0);
    if(changed || (v && v.study && st.study===v.study && !st.studyPgn)){ repGames = null; if(v && v.study && !st.studyPgn) repSyncStudy(true); if(screen==='repertoire'){ if(rep && (!rep.drill || rep.drill.done)) repStart(); render(); } }   // (a line you're playing: left as it is)
  }catch(e){} finally{ repPulling = null; } })();
}
// (Black's own study, once split: taken from your account when this browser doesn't have it yet)
function repAdoptB(st, v){ if(!v || !v.studyB || v.study!==st.study || st.studyB===v.studyB) return false; st.studyB = v.studyB; st.studyPgnB = ''; st.studyAt = 0; return true; }
// To your account, a few seconds after a change (read first: what another device saved meanwhile is kept)
function repPushLater(ms = 4000){
  if(!metaCol) return; clearTimeout(repPushTimer);
  repPushTimer = setTimeout(async()=>{ try{
    const st = repLoad(), d = await metaCol.doc('repertoire').get(), v = d.exists && d.data();
    if(v && (repAdoptB(st, v) | repMerge(st, v))){ repMerged(v); repStamp(); repKeep(); if(screen==='repertoire') render(); }
    await metaCol.doc('repertoire').set(repSyncDoc(st));
  }catch(e){} }, ms);
}
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible' && repStore) repPull(); });
// the moves at a position: [san, flag (0 opponent, 1 your move, 2 your sideline), comment, chapter]; your additions too
// (your study's other moves where it's your move: moves to avoid, unless Stockfish grades them Best or Good, or you
// added them: then alternatives, yours too; Ok or worse: yours to decide, as a proposal)
const REP_ALT_OK = ['Best', 'Good'];
const repAltOn = (c, k, san)=>{ const st = repLoad(), id = c + '|' + k + '|' + san, g = st.vg && st.vg[id]; return !!(st.alt && st.alt[id]) || !!(g && REP_ALT_OK.includes(g.label)); };
function repMoves(c, k){
  const rm = repLoad().rm || [], base1 = (REPERTOIRE[c] && REPERTOIRE[c].n[k]) || [];
  const adds = repAdds(c), base0 = base1.some(m=>m[1]===2) ? base1.map(m=>m[1]===2 && (repAltOn(c, k, m[0]) || adds.used.has(k + ' ' + m[0])) ? [m[0], 1, m[2], m[3]] : m) : base1;
  const base = rm.some(x=>x.c===c && x.k===k) ? base0.filter(m=>!rm.some(x=>x.c===c && x.k===k && x.san===m[0])) : base0;   // (less the moves you removed, until your study has them no more)
  const add = adds.at.get(k); return add ? base.concat(add) : base;
}
const repMain = (c, k)=>repMoves(c, k).find(m=>m[1]===1);
const repComment = (c, m)=>m && m[2] >= 0 ? REPERTOIRE[c].c[m[2]] : '';
const repChapter = (c, m)=>m && m[3] >= 0 ? REPERTOIRE[c].ch[m[3]] : '';
// every position of a colour, from the start: the shortest way there (fens, sans, the chapter of each move)
const repIdx = {};
function repIndex(c){
  const st0 = repLoad(), sig = repLinesVer + '|' + st0.lines.length + '|' + (st0.rm || []).length + '|' + Object.values(st0.vg || {}).filter(g=>REP_ALT_OK.includes(g.label)).length + '|' + Object.keys(st0.alt || {}).length + '|' + repDataVer; if(repIdx[c] && repIdx[c].sig===sig && repIdx[c].lines===st0.lines) return repIdx[c];
  const at = {}, q = [{ fen:EXPLORER_START, sans:[], fens:[EXPLORER_START], moves:[], ch:'' }];
  at[repKey(EXPLORER_START)] = q[0];
  while(q.length){
    const p = q.shift();
    for(const m of repMoves(c, repKey(p.fen))){
      if(m[1]===2) continue;   // (not after a move to avoid: the lines past it are only its explanation, not yours to drill)
      const g = repGame(p.fen), mv = g.move(m[0]); if(!mv) continue;
      const k = repKey(g.fen()); if(at[k]) continue;
      at[k] = { fen:g.fen(), sans:p.sans.concat(mv.san), fens:p.fens.concat(g.fen()), moves:p.moves.concat({ from:mv.from, to:mv.to }), ch:repChapter(c, m) || p.ch };
      q.push(at[k]);
    }
  }
  const mine = c==='w' ? 'w' : 'b';
  const items = Object.keys(at).filter(k=>k.split(' ')[1]===mine && repMain(c, k));
  return repIdx[c] = { sig, lines:st0.lines, at, items };
}
// how often your games reach a position (your move), and leave your line there: a boost in the pile
let repGames = null;
function repGameStats(){ const t0 = performance.now(); try{ return repGameStats_(); } finally{ const ms = performance.now() - t0; if(ms > 5) diagJob('trainer: repGameStats', ms); } }   // (timed, for the Timing log)
function repGameStats_(){
  if(repGames && repGames.n===myGames.length) return repGames;
  const reach = {}, gaps = {}, devs = {}, dm = {}, oreach = {};
  for(const g of myGames){
    const c = g.me; if(c!=='w' && c!=='b' || !REPERTOIRE[c] || !g.sans) continue;
    const ch = new Chess();
    for(let i = 0; i < g.sans.length; i++){
      const fen = ch.fen(), k = repKey(fen), moves = repMoves(c, k), san = g.sans[i];
      if(!moves.length) break;   // (the end of your line: what follows is the middlegame)
      if(fen.split(' ')[1]!==c){ const o = oreach[c + '|' + k] = oreach[c + '|' + k] || { c, k, fen, sans:g.sans.slice(0, i), n:0, faced:{} }; o.n++; o.faced[san] = (o.faced[san] || 0) + 1; }   // (their turn, in your line: what you faced, for popular replies)
      if(fen.split(' ')[1]===c){
        reach[c + '|' + k] = (reach[c + '|' + k] || 0) + 1;
        const mains = moves.filter(m=>m[1]===1), main = mains[0];
        if(!main) break;
        if(!mains.some(m=>m[0]===san)){   // (one of your alternatives: still your line)
          if(i > 1){ const d = devs[c + '|' + k] = devs[c + '|' + k] || { c, k, sans:g.sans.slice(0, i), main:main[0], played:{}, n:0 }; d.n++; d.played[san] = (d.played[san] || 0) + 1; }   // (your very first move: another opening, not a forgotten line)
          if(i > 1 || repGamesInImport){ const id = 'd|' + c + '|' + k + '|' + san, y = dm[id] = dm[id] || { id, kind:'dev', c, k, san, sans:g.sans.slice(0, i + 1), main:main[0], replies:{}, n:0 }; y.n++; }   // (the beta: your first move too, Off your line as any other)
          break;
        }
      } else if(!moves.some(m=>m[0]===san)){
        const id = c + '|' + k + '|' + san, x = gaps[id] = gaps[id] || { id, c, k, san, sans:g.sans.slice(0, i + 1), replies:{}, n:0 };
        x.n++;
        if(g.sans[i + 1]) x.replies[g.sans[i + 1]] = (x.replies[g.sans[i + 1]] || 0) + 1;
        break;
      }
      if(!ch.move(san)) break;
    }
  }
  return repGames = { n:myGames.length, reach, gaps, devs, dm, oreach };
}
// The pile: due first (shown ones first of all, then the most overdue), then the new ones (closest to the start
// Your games' weight on a position: how often they reach it, and leave your line there
function repBoost(c, k){
  const gs = repGameStats();
  return Math.min(20, (gs.reach[c + '|' + k] || 0) + 5 * ((gs.devs[c + '|' + k] || {}).n || 0)) / 4;
}
// (a position, graded on its own too: [box, checked until, times played, last played, misses])
// The round: a new one with a new day, or once every line (of the colours drilled) has been played in it
function repRound(){
  const st = repLoad(), now = Date.now();
  if(!st.r || repMidnight(st.r.t) !== repMidnight(now)){ st.r = { t:now, seed:Math.floor(Math.random() * 1e9) }; repSave(); }
  return st.r;
}
// Lines in the drills: your study's, less the ones you skipped (a whole line, to its end: the moves it shares with
// another line stay in the drills with it)
const repSkippedAt = (c, line)=>(repLoad().skipL || []).some(x=>x.c===c && x.p===line);
// ---- An opening's first moves (those picked in the wizard or Import: 1. e4 e5 2. Nf3 Nc6 3. Nc3 Nf6 4. Bb5), decided 23
// December 2026: a drill line of their own; its other lines are played from the reply to them, their moves up to there on
// the board already, whatever the chapter they're kept in. Your study's own lines: as its chapters cut them.
// (each: { k: its opening (st.sto), sans, at: its position, ply }, your answer added when they end on their move)
const repSetupMemo = {};
function repSetups(c){
  const st = repLoad(), list = repChunks(c), ks = Object.keys(st.sto || {}).filter(k=>k.startsWith(c + '|')).sort().join('/'), m = repSetupMemo[c];
  if(m && m.list===list && m.ks===ks) return m;
  const at = new Map();
  for(const k of ks ? ks.split('/') : []) for(const [, b, all] of repStarterBases(c, k.slice(2).split(' ')).map((b, i, all)=>[i, b, all])){
    const g = repGame(), sans = []; let ok = true; for(const x of b){ if(!g.move(x)){ ok = false; break; } sans.push(x); } if(!ok) continue;
    const name = repNameAtPos(g.fen()) || openingOf(sans) || '';
    if(g.turn()===c){ const a = repMoves(c, repKey(g.fen())).find(x=>x[1]===1); if(!a || !g.move(a[0])) continue; sans.push(a[0]); }
    const p = repKey(g.fen()); if(!at.has(p)) at.set(p, { k, sans, at:p, ply:sans.length, name, shown:all.length > 1 ? String(st.sto[k].n || '').split(' · ')[0] : '' }); }   // (shown: the opening's own name, when it has several first ways: the London)
  // (each line the app keeps: the last such position it goes on from, and after how many moves of its own)
  const recs = new Set((st.lines || []).filter(x=>x.c===c).map(x=>x.line.join(' '))), of = new Map(), used = new Set();
  if(at.size) for(const x of list){ if(!recs.has(x.key)) continue; const g = repGame(); let hit = null;
    x.sans.forEach((mv, i)=>{ g.move(mv); const s = at.get(repKey(g.fen())); if(s && i + 1 < x.sans.length) hit = { s, n:i + 1 }; });
    if(hit){ of.set(x, hit); used.add(hit.s); } }
  return repSetupMemo[c] = { list, ks, all:[...at.values()].filter(s=>used.has(s)), of };
}
function repFromSetups(c){
  const S = repSetups(c); if(!S.all.length) return S.list; if(S.drill) return S.drill;
  const cut = (x, sans, n)=>{ const g = repGame(), pos = [], plan = {}; let start = -1;
    sans.forEach((mv, i)=>{ const k = repKey(g.fen()), mine = k.split(' ')[1]===c; if(i >= n){ if(mine){ if(start < 0) start = i; pos.push(k); } else if(start >= 0){ const m = repMoves(c, k).find(a=>a[0]===mv); if(m) plan[k] = m; } } g.move(mv); });
    return start < 0 ? null : Object.assign({}, x, { start, from:n, pos, plan }); };
  const has = new Set(S.list.map(x=>x.key)), out = [];
  for(const s of S.all){ const key = s.sans.join(' '); if(has.has(key)) continue; has.add(key); const x = [...S.of].find(([, h])=>h.s===s)[0], y = cut({ c, key, ch:x.ch, sans:s.sans, mv:[], setup:true }, s.sans, 0); if(y) out.push(y); }
  for(const x of S.list){ const h = S.of.get(x); out.push(h && cut(x, x.sans, h.n) || x); }
  return S.drill = out;
}
function repDrillChunks(c){ const t0 = performance.now(); try{ return repDrillChunks_(c); } finally{ const ms = performance.now() - t0; if(ms > 5) diagJob('trainer: repDrillChunks', ms); } }   // (timed, for the Timing log)
function repDrillChunks_(c){
  const list = repFromSetups(c), sk = new Set((repLoad().skipL || []).filter(x=>x.c===c).map(x=>x.p)); if(!sk.size) return list;
  const on = (x, y)=>y.key===x.key || y.key.startsWith(x.key + ' ');
  const ends = list.filter(x=>!list.some(y=>y!==x && on(x, y)));
  return list.filter(ch=>{ const ls = ends.filter(e=>on(ch, e)); return !ls.length || !ls.every(e=>sk.has(e.key)); });
}
function repRoundCheck(){
  const st = repLoad(), rd = repRound();
  const done = repColours().every(c=>repDrillChunks(c).every(ch=>{ const x = repLineSt(ch); return x && (x[3] || 0) >= rd.t; }));
  if(done){ st.r = { t:Date.now(), seed:Math.floor(Math.random() * 1e9) }; repSave(); }
}
// A line's own state, as a position's: [step, checked until, times played, last played, misses]. A line is checked
// or due as a whole: a retry or a move shown anywhere in it, the whole line again tomorrow. (From before lines: taken
// from its positions, if all of them played.)
function repLineSt(ch){
  const st = repLoad(), id = ch.c + '|' + ch.key;
  if(!st.l[id]){
    const ps = ch.pos.map(k=>st.s[ch.c + '|' + k]); if(!ps.length || ps.some(x=>!x || (x[3] || 0) >= st.lt)) return null;
    st.l[id] = [Math.min(...ps.map(x=>x[0])), Math.min(...ps.map(x=>x[1])), 1, Math.min(...ps.map(x=>x[3] || 0)), Math.max(...ps.map(x=>x[4] || 0))];
  }
  return st.l[id];
}
function repLineScore(ch, now){
  const st = repLineSt(ch), rd = repRound(), last = st && st[3] || 0;
  const stale = st ? Math.min(30, (now - last) / REP_DAY) : 30 - ch.start / 10;
  const mix = -(st && st[4] || 0) * 10 - stale - Math.max(...ch.pos.map(k=>repBoost(ch.c, k))) + repJitter(rd.seed, ch.c + ch.key) * 3;
  if(!st || st[1] <= now) return -1000 + mix;   // due
  if(last < rd.t) return mix;                   // checked, not played yet in this round
  return 1000 + (last - rd.t) / REP_DAY;        // played in this round: the earliest first
}
// The line played to its end: graded as a whole (all found first time: the next step; otherwise checked for today,
// back to the first step, one more miss)
function repLineGrade(d){
  const ch = d.chunk; if(!ch || d.graded) return; d.graded = true;
  stat('rep', { a:'line', src:d.c, n1:repSummary(d) ? 0 : 1 });   // (usage: a line drilled to its end, clean or not)
  const st = repLineSt(ch) || [0, 0, 0, 0, 0], now = Date.now(), checked = st[2] && st[1] > now, gaps = repGaps(), day = repMidnight(now);
  const clean = d.marks.length && d.marks.every(x=>x===2);
  repStore.l[ch.c + '|' + ch.key] = clean
    ? (()=>{ const box = checked ? Math.max(1, Math.min(gaps.length, st[0])) : Math.min(gaps.length, st[0] + 1);
        return [box, Math.max(checked ? st[1] : 0, day + gaps[box - 1] * REP_DAY), st[2] + 1, now, (st[4] || 0) / 2]; })()
    : [0, day + REP_DAY, st[2] + 1, now, (st[4] || 0) + 1];
  repSave();
}
const repColours = ()=>rep.c==='both' ? ['w', 'b'] : [rep.c];
// Lines: every way through your study (your move where it's yours, each of the opponent's replies), cut where its
// chapter changes; a chunk, one of those pieces, is what a drill plays: from your first move in it to its end (the
// moves before it skipped, the one just before it played on the board). Checked: all your positions in it checked.
const repChunkIdx = {};
// (timed, for the owner's Timing log: its longest is a first working out)
function repChunks(c, every){ const t0 = performance.now(); try{ return repChunks_(c, every); } finally{ const ms = performance.now() - t0; if(ms > 2) diagJob('trainer: lines worked out', ms); } }
function repChunks_(c, every){   // (every: no transposition cut, every path, for a chapter's size)
  const mk = every ? c + '*' : c, idx = repIndex(c); if(repChunkIdx[mk] && repChunkIdx[mk].idx===idx) return repChunkIdx[mk].list;
  const list = [], seenChunk = new Set(), done = new Map();
  // (the beta: a position already gone on from by another order of moves in the same chapter ends this way there, a
  // line of its own, its continuation drilled once, by the first order: as many lines as the starter gave)
  let sk = null; const studyKeys = ()=>sk || (sk = repStudyPaths(c).map(x=>x[1].join(' ') + ' '));
  const walk = (fen, path, seen)=>{
    const k = repKey(fen), mine = k.split(' ')[1]===c;
    let chNow = ''; for(const x of path){ const n = repChapter(c, x.m); if(n) chNow = n; }
    const ms = seen.has(k) || path.length > 80 || !every && done.get(k)===chNow ? [] : repMoves(c, k).filter(m=>mine ? m[1]===1 : m[1]===0);
    if(ms.length && !done.has(k)) done.set(k, chNow);
    if(!ms.length){
      // (ended there on your turn, your study going on: with your move, never one move short)
      if(mine && !every && path.length && !seen.has(k) && done.get(k)===chNow){ const key = path.map(x=>x.san).join(' ') + ' ', a = repMoves(c, k).find(m=>m[1]===1 && studyKeys().some(t=>t.startsWith(key + m[0] + ' '))); if(a) path = path.concat({ m:a, san:a[0], fen, mine }); }
      cut(path); return; }
    const seen2 = new Set(seen); seen2.add(k);
    for(const m of ms){ const g = repGame(fen), mv = g.move(m[0]); if(mv) walk(g.fen(), path.concat({ m, san:mv.san, fen, mine }), seen2); }
  };
  const cut = (path, whole)=>{   // (whole: a line of yours ending on their move, its last of yours in another chapter: from there)
    let ch = '', a = 0;
    const chs = path.map(x=>ch = repChapter(c, x.m) || ch);
    for(let i = 1; i <= path.length; i++){
      if(i < path.length && chs[i]===chs[i - 1]) continue;
      let start = path.findIndex((x, j)=>j >= a && j < i && x.mine); if(start < 0 && whole && i===path.length) start = path.reduce((b, x, j)=>x.mine ? j : b, -1);
      const key = path.slice(0, i).map(x=>x.san).join(' ');
      if(start >= 0 && !seenChunk.has(key)){ seenChunk.add(key);
        list.push({ c, key, ch:chs[i - 1], sans:path.slice(0, i).map(x=>x.san), start, from:a,
          plan:Object.fromEntries(path.slice(start, i).filter(x=>!x.mine).map(x=>[repKey(x.fen), x.m])),
          pos:path.slice(start, i).filter(x=>x.mine).map(x=>repKey(x.fen)), mv:path.slice(start, i).filter(x=>x.mine).map(x=>repKey(x.fen) + ' ' + x.san) }); }
      a = i;
    }
  };
  walk(EXPLORER_START, [], new Set());
  // (the lines you added, each by its own order of moves: a position another line reaches too (the Panov's 5. Nc3 Nc6,
  // the Slav's by 1. d4) doesn't merge them. A path going on by another line's moves from there isn't a line of yours;
  // each line you added is, in its own chapter. Paths with moves of your study only: as found)
  const recs = (repStore && repStore.lines || []).filter(x=>x.c===c);
  if(recs.length){
    const recK = recs.map(x=>({ k:x.line.join(' ') + ' ', ch:x.ch && REPERTOIRE[c].ch.includes(x.ch) ? x.ch : null })), pairs = new Set();
    for(const r of recs){ const g = repGame(); for(const m of r.line){ const k = repKey(g.fen()); if(!g.move(m)) break; pairs.add(k + ' ' + m); } }
    const allRec = x=>{ const g = repGame(); return x.sans.every(m=>{ const k = repKey(g.fen()); g.move(m); return pairs.has(k + ' ' + m); }); };
    for(const r of recs){ const key = r.line.join(' '); if(list.some(x=>x.key===key)) continue;
      const g = repGame(), path = []; let ok = true;
      for(const san of r.line){ const fen = g.fen(), k = repKey(fen), m = repMoves(c, k).find(x=>x[0]===san); if(!m || !g.move(san)){ ok = false; break; } path.push({ m, san, fen, mine:k.split(' ')[1]===c }); }
      if(ok) cut(path, true); }
    // (a path all of whose moves are your added lines' but isn't one of them (a piece of one, or one going on by another's
    // moves): not a line)
    const recSetK = new Set(recs.map(x=>x.line.join(' ')).filter((k, i, a)=>!a.some(y=>y.startsWith(k + ' ')))); 
    // (your study's own chapter ending there (its Setup), gone on from by an edited line of another of your chapters: still a line)
    const ends = new Set(repStudyPaths(c).map(([n, l])=>n + '|' + l.join(' '))), setup = x=>{ const on = recs.filter(r=>r.line.join(' ').startsWith(x.key + ' ')); return ends.has(x.ch + '|' + x.key) && on.length && on.every(r=>r.own && r.ch!==x.ch); };
    for(let i = list.length - 1; i >= 0; i--) if(!recSetK.has(list[i].key) && allRec(list[i]) && !setup(list[i])) list.splice(i, 1);
    for(const x of list){ const k = x.key + ' ', same = recK.find(r=>r.k===k && r.ch); if(same){ x.ch = same.ch; continue; }
      const on = new Set(recK.filter(r=>r.ch && r.k.startsWith(k)).map(r=>r.ch)); if(on.size===1) x.ch = [...on][0]; }
  }
  // (a way found by mixing two lines, through a position both reach: not a line of yours; each of your lines with a move
  // only such a mix had: whole)
  if(REPERTOIRE[c] && !REPERTOIRE[c].bi && !every){ const rm = new Set(repStore.rm.filter(x=>x.c===c).map(x=>x.k + ' ' + x.san)), madeCh = repStore.newCh.filter(x=>x.c===c).map(x=>x.name), own = repStudyPaths(c).filter(x=>!madeCh.includes(x[0])).map(x=>x[1]).filter(l=>!repPairs(l).some(p=>rm.has(p))).concat(madeCh.flatMap(n=>repExtras(c, n))), real = own.map(l=>l.join(' ') + ' ').concat(recs.map(x=>x.line.join(' ') + ' '));
    const n0 = list.length; for(let i = list.length - 1; i >= 0; i--) if(!real.some(t=>t.startsWith(list[i].key + ' '))) list.splice(i, 1);
    if(list.length < n0){ const has = new Set(list.flatMap(x=>x.mv));
      for(const l of own){ const g = repGame(), path = [];
        for(const san of l){ const fen = g.fen(), k = repKey(fen), m = repMoves(c, k).find(x=>x[0]===san); if(!m || m[1]===2 || !g.move(san)) break; path.push({ m, san, fen, mine:k.split(' ')[1]===c }); }
        const at = path.map((x, i)=>x.mine && !has.has(repKey(x.fen) + ' ' + x.san) ? i : -1).filter(i=>i >= 0); if(!at.length) continue;
        cut(path); for(const x of path) if(x.mine) has.add(repKey(x.fen) + ' ' + x.san); } } }
  // (your own chapters, read from your study (those no opening of yours made): a line in one of them and an opening's too,
  // shown in yours, once; an opening's line your longer one goes on from: not a line of its own (yours drilled to its end);
  // a shorter one of yours inside an opening's line: that line, to its end)
  { const recChs = new Set(recs.filter(x=>!x.own).map(x=>x.ch).filter(Boolean)), recAll = new Set(recs.map(x=>x.ch)), made = new Set(((repStore && repStore.newCh) || []).filter(x=>x.c===c).map(x=>x.name)), mine = repStudyPaths(c).filter(([nm])=>!recChs.has(nm) && !made.has(nm) && REPERTOIRE[c].ch.includes(nm)).map(([nm, l])=>({ nm, k:l.join(' ') }));
    if(mine.length){
      for(const x of list){ const m = mine.find(y=>y.k===x.key); if(m) x.ch = m.nm; }
      for(let i = list.length - 1; i >= 0; i--){ const x = list[i]; if(recs.some(r=>r.line.join(' ')===x.key) && mine.some(y=>(y.k + ' ').startsWith(x.key + ' ') && y.k!==x.key) && list.some(y=>y!==x && (y.key + ' ').startsWith(x.key + ' '))) list.splice(i, 1); } }   // (yours drilled by the same moves, not only by another order)
    // (what's left of a removed opening's chapter: its first moves, which your lines go on from: not a line)
    for(let i = list.length - 1; i >= 0; i--){ const x = list[i]; if(made.has(x.ch) && !recAll.has(x.ch) && list.some(y=>y!==x && (y.key + ' ').startsWith(x.key + ' '))) list.splice(i, 1); } }
  // (a piece of a chapter that another chunk of it goes on from: only the longer one, e.g. 1.e4 alone in the Scotch's
  // opening moves, where the Sicilian's chapter takes over)
  const pre = (x, y)=>x!==y && x.ch===y.ch && y.sans.length > x.sans.length && x.sans.every((s, i)=>y.sans[i]===s);
  for(let i = list.length - 1; i >= 0; i--) if(list.some(y=>pre(list[i], y))) list.splice(i, 1);
  // (the same positions to play, with the same moves of yours, reached by another move order: once; another move of
  // yours there (an alternative): a line of its own)
  const seenPos = new Set(), recSet = new Set(((repStore && repStore.lines) || []).filter(x=>x.c===c).map(x=>x.line.join(' ')));   // (a line you added: never merged)
  const lone = x=>[...recSet].some(r=>x.key.startsWith(r + ' ') && !list.some(y=>y!==x && (y.key + ' ').startsWith(r + ' ')));   // (nor the only one showing a line you added, a shorter one it goes on from)
  for(let i = 0; i < list.length; i++){ if(recSet.has(list[i].key)) continue; const k = list[i].ch + '#' + list[i].mv.slice().sort().join('|'); if(seenPos.has(k) && !lone(list[i])){ list.splice(i--, 1); continue; } seenPos.add(k); }
  repChunkIdx[mk] = { idx, list };
  return list;
}
function repCounts(cs){ const t0 = performance.now(); try{ return repCounts_(cs); } finally{ const ms = performance.now() - t0; if(ms > 5) diagJob('trainer: repCounts', ms); } }   // (timed, for the Timing log)
function repCounts_(cs){   // (cs: the colours counted; the profile's, both, without the trainer opened)
  if(!cs) repRoundCheck();
  // lines, checked today (played to its end since midnight), due (never played, missed, or its time out)
  const now = Date.now(), day = repMidnight(now); let today = 0, due = 0, total = 0;
  for(const c of cs || repColours()) for(const ch of repDrillChunks(c)){ total++;
    const st = repLineSt(ch);
    if(!st || st[1] <= now) due++;
    if(st && st[3] >= day) today++; }
  return { today, due, total };
}
// The next chunk: the pile's order on its positions (the one most in need), not the chapter just played if another
// as much in need
function repPickChunk(){ const t0 = performance.now(); try{ return repPickChunk_(); } finally{ const ms = performance.now() - t0; if(ms > 5) diagJob('trainer: repPickChunk', ms); } }   // (timed, for the Timing log)
function repPickChunk_(){
  repRoundCheck();
  const now = Date.now(), all = [];
  for(const c of repColours()) for(const ch of repDrillChunks(c)) all.push({ ch, s: repLineScore(ch, now) });
  if(!all.length) return null;
  all.sort((a, b)=>a.s - b.s);
  const tier = x=>Math.floor((x.s + 500) / 1000), last = rep.lastCh;
  return (all.find(x=>tier(x)===tier(all[0]) && x.ch.ch!==last) || all[0]).ch;
}
// the opponent's reply: the one whose line holds the position most due (a little chance for the others)
function repStart(){ const t0 = performance.now(); try{ return repStart_(); } finally{ const ms = performance.now() - t0; if(ms > 5) diagJob('trainer: repStart', ms); } }   // (timed, for the Timing log)
function repStart_(){
  const ch = repPickChunk(); if(!ch){ rep.drill = null; return; }
  const g = new Chess(), fens = [g.fen()], moves = [];
  for(const san of ch.sans.slice(0, ch.start)){ const m = g.move(san); moves.push({ from:m.from, to:m.to }); fens.push(g.fen()); }
  rep.drill = { c:ch.c, fens, sans:ch.sans.slice(0, ch.start), moves, ch:ch.ch, chunk:ch, plan:ch.plan, end:ch.sans.length, tries:0, shown:false, msg:'', note:'', marks:[], sel:null, done:false };
  rep.lastCh = ch.ch;
}
// Lichess and Explore, as in the exercises' reviews (the line, and a wrong move on the board; back here after)
function repLinks(d){ const t0 = performance.now(); try{ return repLinks_(d); } finally{ const ms = performance.now() - t0; if(ms > 5) diagJob('trainer: repLinks', ms); } }   // (timed, for the Timing log)
function repLinks_(d){
  const sans = d.sans.concat(d.wrong && d.wrong.m ? d.wrong.m.san : []);
  return `<a class="btn secondary lichess-open icon-only xp-li" href="https://lichess.org/analysis/pgn/${sans.map(s=>encodeURIComponent(s.replace(/[+#]/g, ''))).join('_')}?color=${d.c==='b' ? 'black' : 'white'}#${sans.length}" target="_blank" rel="noopener" aria-label="Analyze on Lichess" title="Analyze on Lichess">${LICHESS_LOGO}</a><button class="btn secondary lichess-open icon-only" id="repXp" aria-label="Explore" title="Explore">${SIDE_ICONS.explorer}</button>`;
}
function repGrade(d, k){
  const st = repStore.s[d.c + '|' + k] || [0, 0, 0, 0, 0], now = Date.now(), checked = st[2] && st[1] > now, gaps = repGaps(), day = repMidnight(now);
  const r = d.shown ? 0 : d.tries ? 1 : 2;   // shown, found after a retry, found first time
  // found first time: the next gap if it wasn't checked (checked: no shorter); after a retry or shown: checked for
  // today, back to the first gap, one more miss
  if(r===2){ const box = checked ? Math.max(1, Math.min(gaps.length, st[0])) : Math.min(gaps.length, st[0] + 1);
    repStore.s[d.c + '|' + k] = [box, Math.max(checked ? st[1] : 0, day + gaps[box - 1] * REP_DAY), st[2] + 1, now, (st[4] || 0) / 2]; }
  else repStore.s[d.c + '|' + k] = [0, day + REP_DAY, st[2] + 1, now, (st[4] || 0) + 1];
  repSave(); d.marks.push(r);
}
// Moves slide and sound as in the explorer (taken back: slides back, silent; a new line: its last move played
// again after a short wait, as an exercise's)
function repSlide(m, back = false, delay = 0){
  const rank = m.color==='w' ? '1' : '8', rook = /k/.test(m.flags) ? ['h' + rank, 'f' + rank] : /q/.test(m.flags) ? ['a' + rank, 'd' + rank] : null;
  const paths = [[m.from, m.to]].concat(rook ? [rook] : []);
  explorerSlide(back ? paths.map(([a, b])=>[b, a]) : paths, delay);
  if(!back){ const d = rep && rep.drill; delay ? setTimeout(()=>{ if(rep && rep.drill===d && screen==='repertoire') explorerSound(!!m.captured); }, delay) : explorerSound(!!m.captured); }
}
function repIntro(){
  const d = rep && rep.drill; if(!d || !d.sans.length) return;
  const g = new Chess(d.fens[d.fens.length - 2]), m = g.move(d.sans[d.sans.length - 1]); if(m) repSlide(m, false, INTRO_DELAY);
}
// A line as the study writes it ("5.cxd5 cxd5 6.Qb3"), as the line above the panel: "5. cxd5 cxd5 6. Qb3", moves in bold
const repLineHtml = t=>{ let side = 'w'; const mv = x=>{ const h = '<b>' + escHtml(sanIn(x, side)) + '</b>'; side = side==='w' ? 'b' : 'w'; return h; };   // (whose move: by its number)
  return String(t).split(/\s+/).filter(Boolean).map(w=>{ const m = w.match(/^(\d+)(\.+|…)(.*)$/); if(m) side = m[2]==='.' ? 'w' : 'b';
    return m ? m[1] + m[2] + (m[3] ? ' ' + mv(m[3]) : '') : mv(w); }).join(' '); };
// The comment's height: the lines the study's longest comment takes at this width (measured once per width)
let repNoteN = { w:0, n:2 };
function repNoteLines(){
  const el = document.querySelector('.layer:not(.ghost) .rep-note') || document.querySelector('.rep-note'); if(!el) return;
  const w = Math.round(el.getBoundingClientRect().width);
  if(w && w!==repNoteN.w){
    const c = el.cloneNode(false);
    c.style.cssText = `position:absolute; visibility:hidden; height:auto; display:block; overflow:visible; -webkit-line-clamp:unset; width:${w}px`;
    el.parentNode.appendChild(c);
    const lh = parseFloat(getComputedStyle(c).lineHeight) || 16; let n = 2;
    for(const col of ['w', 'b']) for(const t of (REPERTOIRE[col] && REPERTOIRE[col].c) || []){ c.textContent = t; n = Math.max(n, Math.round(c.getBoundingClientRect().height / lh)); }
    c.remove(); repNoteN = { w, n:Math.min(n, 6) };
  }
  document.getElementById('app').style.setProperty('--rep-note-n', repNoteN.n);
}
function repPush(d, mv, g){
  d.fens.push(g.fen()); d.sans.push(mv.san); d.moves.push({ from:mv.from, to:mv.to });
}
function repTry(mv){
  const d = rep.drill, fen = d.fens[d.fens.length - 1], k = repKey(fen), moves = repMoves(d.c, k);
  const g = new Chess(fen), m = g.move(mv); if(!m) return;
  const hit = moves.find(x=>x[0]===m.san);
  d.sel = null;
  if(!hit || hit[1]!==1){
    d.tries++; if(!d.wrong) d.noteBefore = d.note; d.note = hit ? repComment(d.c, hit) : '';
    // a move your study answers: what it answers with (or that it comes back to your line); any other: Stockfish's verdict
    d.msg = !hit ? 'Not your move here.' : hit[4]==='=' ? 'Playable, but not your move: it transposes.' : `Not the move: met by ${repLineHtml(hit[4])}.`;
    d.wrong = { fen:g.fen(), from:m.from, to:m.to, checking:!hit, m };   // (it stays on the board until Try again; not in the study: the engine looks at it)
    repSlide(m);
    if(!hit) repWhyNot(d, fen, m); render(); return;
  }
  // one of your alternatives, not this line's move: its line, if it's one of this chapter's not checked today; otherwise
  // tried again, no penalty
  const exp = repExpect(d);
  if(exp && m.san!==exp){
    const pre = d.sans.concat(m.san).join(' '), rd = repRound();
    const on = repDrillChunks(d.c).filter(x=>x.key===pre || x.key.startsWith(pre + ' ')), same = on.filter(x=>x.ch===d.ch);
    const free = same.find(x=>{ const t = repLineSt(x); return !(t && (t[3] || 0) >= rd.t); });
    if(free){ d.chunk = free; d.plan = free.plan; d.end = free.sans.length; }
    else {
      if(!d.wrong) d.noteBefore = d.note; d.note = repComment(d.c, hit);
      d.msg = `In your study too, but another move is expected here: ${same.length ? "you've checked its line today" : 'its line is in another chapter'}.`;
      d.wrong = { fen:g.fen(), from:m.from, to:m.to, checking:false, m, alt:true };
      repSlide(m); render(); return;
    }
  }
  repGrade(d, k); repPush(d, m, g); repSlide(m);
  d.note = repComment(d.c, hit); d.msg = ''; d.tries = 0; d.shown = false; d.showOn = false;
  const reply = d.sans.length < d.end && d.plan[repKey(g.fen())] || null;   // (the chunk's own reply; its end: done)
  if(!reply){ d.done = true; repLineGrade(d); render(); return; }
  d.wait = true; render();
  setTimeout(()=>{
    if(!rep || rep.drill!==d) return;
    const g2 = new Chess(g.fen()), r = g2.move(reply[0]); d.wait = false;
    if(!r){ d.done = true; repLineGrade(d); render(); return; }
    repPush(d, r, g2); if(screen==='repertoire') repSlide(r);
    const c2 = repComment(d.c, reply); if(c2) d.note = c2;
    if(d.sans.length >= d.end || !repMain(d.c, repKey(g2.fen()))){ d.done = true; repLineGrade(d); }
    if(screen==='repertoire') render();
  }, 450);
}
// A move that isn't yours: how much it gives away next to yours (Stockfish, both moves searched), and after what:
// the engine's line. A pawn or more: "it loses"; 0.3 or more:
// "weaker"; less: "playable, but not your move".
// (a move of your study out of your repertoire: hidden until Lichess has it no more)
function repDropMove(st, c, k, san){
  if((st.study || ((REPERTOIRE[c] && REPERTOIRE[c].n[k]) || []).some(m=>m[0]===san)) && !st.rm.some(x=>x.c===c && x.k===k && x.san===san)) st.rm.push({ c, k, san });
}
// Lines out of your repertoire (keys: as shown; keep: moves to keep anyway, a line cut there): yours forgotten, and of your study's, every move that no line left has
function repTakeOut(c, keys, keep = []){
  const st = repLoad(), all = repChunks(c, true), shown = new Set(repChunks(c).map(x=>x.key)), recs = new Set(st.lines.filter(x=>x.c===c).map(x=>x.line.join(' ')));
  const sig = x=>x.ch + '#' + x.mv.slice().sort().join('|'), sigs = new Set(all.filter(x=>keys.includes(x.key)).map(sig));
  const out = keys.concat(all.filter(x=>sigs.has(sig(x)) && !shown.has(x.key) && !recs.has(x.key)).map(x=>x.key));   // (the same line by another order of moves, shown once: both)
  const gone = l=>{ const t = l.join(' '); return out.some(g=>t===g || t.startsWith(g + ' ')); };   // (a shorter line it went on from: its own, kept)
  const was = st.lines.filter(x=>x.c===c).map(x=>x.line); st.lines = st.lines.filter(x=>x.c!==c || !gone(x.line));
  repHideLeft(c, out.map(k=>k.split(' ')), was, gone, keep);
  st.skipL = st.skipL.filter(x=>x.c!==c || !out.includes(x.p));
}
// (what you added yourself on Lichess in a chapter of the app's: its lines there with a move that neither your lines nor
// your own chapters have; app: your lines' moves, if not as they are now)
function repExtras(c, name, app){
  const st = repLoad(), made = new Set(st.newCh.filter(x=>x.c===c).map(x=>x.name)), paths = repStudyPaths(c); if(!made.has(name)) return [];
  const known = new Set(app || repAdds(c).used), rm = new Set(st.rm.filter(x=>x.c===c).map(x=>x.k + ' ' + x.san)); for(const [nm, l] of paths) if(!made.has(nm)) repPairs(l).forEach(p=>known.add(p));
  return paths.filter(([nm, l])=>nm===name && !repPairs(l).some(p=>rm.has(p)) && repPairs(l).some(p=>!known.has(p))).map(x=>x[1]);
}
// (a chapter of the app's: your lines in it, and those)
const repAppLines = (c, name)=>repLoad().lines.filter(x=>x.c===c && x.ch===name).map(x=>x.line).concat(repExtras(c, name)).map(l=>({ key:l.join(' '), sans:l, ch:name }));
// (after lines went (drop; was: yours before; gone(line, chapter): whether a line of your study goes too): the moves no line left
// has are hidden. Left: your lines, your study's chapters', and in a chapter of the app's what you added there on Lichess)
function repHideLeft(c, drop, was, gone, keep = []){
  const st = repLoad(), made = new Set(st.newCh.filter(x=>x.c===c).map(x=>x.name)), app = new Set(was.concat(drop).flatMap(l=>repPairs(l))), bi = REPERTOIRE[c].bi ? repChunks(c).filter(x=>!gone(x.sans, x.ch) && !drop.some(l=>l.join(' ').startsWith(x.key + ' '))) : [];   // (bi: the built-in repertoire, no study to read)
  for(let n = -1; n!==st.rm.length + st.rmL.length;){ n = st.rm.length + st.rmL.length;   // (a line that loses a move here is gone whole: its other moves too, until nothing changes)
    const used = new Set(repPairs(keep)), rm = new Set(st.rm.filter(x=>x.c===c).map(x=>x.k + ' ' + x.san)), use = l=>repPairs(l).forEach(p=>used.add(p));
    for(const x of st.lines) if(x.c===c) use(x.line);
    // (in a chapter of yours written without the lines taken out, a side move left with nothing to compare it with goes too)
    for(const nm of new Set(st.rmL.filter(x=>x.c===c && !made.has(x.ch)).map(x=>x.ch))){ const t = repOwnPgn(c, nm), left = new Set(), w = (m, way)=>{ if(!m.kids.length) left.add(way.join(' ')); for(const v of m.kids) w(v, way.concat(v.san)); }; if(!t) continue;
      for(const g of pgnRead(t)) w(g.root, []);
      for(const [x, l] of repStudyPaths(c)) if(x===nm && !left.has(l.join(' ')) && ![...left].some(y=>y.startsWith(l.join(' ') + ' '))){ drop.push(l); st.rmL.push({ c, ch:nm, p:l.join(' ') }); } }
    for(const [nm, l] of repStudyPaths(c)){
      if(gone(l, nm)){ drop.push(l); st.rmL.push({ c, ch:nm, p:l.join(' ') }); }
      else if(repPairs(l).some(p=>rm.has(p))) drop.push(l);
      else if(!made.has(nm)) use(l); }
    for(const nm of made) for(const l of repExtras(c, nm, app)) if(!gone(l, nm)) use(l);
    for(const x of bi) use(x.sans);
    for(const l of drop) for(const p of repPairs(l)) if(!used.has(p)){ const i = p.lastIndexOf(' '); repDropMove(st, c, p.slice(0, i), p.slice(i + 1)); }
    // (no move of yours left there: the study's side moves it was compared with go too)
    for(const k of new Set(st.rm.filter(x=>x.c===c && x.k.split(' ')[1]===c).map(x=>x.k))){ const ms = repMoves(c, k); if(ms.length && !ms.some(m=>m[1]===1)) ms.forEach(m=>repDropMove(st, c, k, m[0])); } }
}
// (the chapters a change writes otherwise: by name, to send to your Lichess study; the app's left with no line, deleted there)
function repChanged(c, f){
  const st = repLoad(), txt = n=>{ const i = REPERTOIRE[c].ch.indexOf(n); return i < 0 ? null : repChapterPgn(c, i); };
  const was = st.study ? new Map(REPERTOIRE[c].ch.map(n=>[n, txt(n)])) : new Map(); f(); repSave(); repGames = null;
  return st.study ? REPERTOIRE[c].ch.filter(n=>was.get(n)!==txt(n)) : [];
}
function repSendChapters(c, names, keepNote){   // (keepNote: what the page says stays: chapters just imported)
  const st = repLoad(); if(!st.study || !names.length) return;
  const empty = names.filter(n=>st.newCh.some(x=>x.c===c && x.name===n) && !st.lines.some(x=>x.c===c && x.ch===n)); repUnsent(c, empty, true); repUnsent(c, names);
  (async()=>{ for(const n of names) if(await repPushChapter(c, n, { keepNote })) await repSplitCheck(c, n); for(const n of names) await repDropEmptyChapter(c, n); })();
}
// ---- What a player can do to the lines: one function each, called by its button and by the tests (tests/trainer_core.js);
// adding an opening, its depth and Remove: repQueueBuild, repSetDepth; Import › Study: repImImport; Reset: repReset
// Remove: these lines out, here and in their chapters on Lichess; an opening with no line left: its card too
function repActRemove(c, keys){
  const st = repLoad(), under = (t, k)=>(t + ' ').startsWith(k.slice(2) + ' ');
  repSendChapters(c, repChanged(c, ()=>{ repTakeOut(c, keys);
    for(const k of Object.keys(st.sto || {})) if(k[0]===c && under(keys[0], k) && !st.lines.some(x=>x.c===c && under(x.line.join(' '), k))) delete st.sto[k]; }));
}
// Remove, on a side move of your study
function repActRemoveVar(x){
  const st = repLoad(); repSendChapters(x.c, repChanged(x.c, ()=>{ repDropMove(st, x.c, x.k, x.san); delete st.alt[x.c + '|' + x.k + '|' + x.san]; st.skip = (st.skip || []).filter(s=>s.id!==x.id); }));
}
// Edit, Save: the line (ed: { c, p, from, ch }) as it is now, cut or gone on from, in place of the one it was: yours
// from here on, whichever opening added it; one of your study's cut: there too
function repActSave(ed, line, cut){
  const st = repLoad(), was = st.lines.find(l=>l.c===ed.c && l.line.join(' ')===ed.p), skip = repSkippedAt(ed.c, ed.p), nk = line.join(' ');
  repSendChapters(ed.c, repChanged(ed.c, ()=>{ if(cut) repTakeOut(ed.c, [ed.p], line.length > ed.from ? line : []); else { st.lines = st.lines.filter(l=>l!==was); for(const [nm, l] of repStudyPaths(ed.c)) if(l.join(' ')===ed.p) st.rmL.push({ c:ed.c, ch:nm, p:ed.p }); }   // (gone on from: the line it was, in your study too)
   
    if(!cut || line.length > ed.from && !st.lines.some(l=>l.c===ed.c && (l.line.join(' ') + ' ').startsWith(nk + ' '))) st.lines.push({ c:ed.c, line:line.slice(), src:'edit', own:1, ch:was && was.ch || ed.ch || undefined });
    st.skipL = st.skipL.filter(k=>!(k.c===ed.c && k.p===ed.p)); if(skip && !cut) st.skipL.push({ c:ed.c, p:nk }); }));
}
// After an import: a line of your study ending on your turn, in a position another line of yours answers (another order
// of moves): your move there added to it, as by Edit; one nobody answers: left as it is
function repActComplete(){
  const st = repLoad();
  for(const c of ['w', 'b']){ const made = new Set(st.newCh.filter(x=>x.c===c).map(x=>x.name)), ends = new Map(repStudyPaths(c).filter(([n])=>!made.has(n)).map(([n, l])=>[l.join(' '), n])), list = repChunks(c), yours = new Set(st.lines.filter(x=>x.c===c).map(x=>x.line.join(' '))), todo = [];   // (yours: one you cut there yourself stays so)
    const mv = new Set(repStudyPaths(c).filter(([n])=>!made.has(n)).map(x=>x[1]).concat(st.lines.filter(x=>x.c===c && x.own).map(x=>x.line)).flatMap(l=>repPairs(l)));   // (your own moves only, never an opening's)
    for(const x of list){ if(!ends.has(x.key) || yours.has(x.key) || list.some(y=>y.key.startsWith(x.key + ' '))) continue;
      const g = repGame(); x.sans.forEach(m=>g.move(m)); if(g.turn()!==c) continue;
      const k = repKey(g.fen()), a = repMoves(c, k).find(m=>m[1]===1 && mv.has(k + ' ' + m[0])); if(a) todo.push([ends.get(x.key), x.key, x.sans.concat(a[0])]); }
    if(!todo.length) continue;
    repSendChapters(c, repChanged(c, ()=>{ for(const [ch, p, line] of todo){ const skip = repSkippedAt(c, p);
      st.lines = st.lines.filter(l=>l.c!==c || l.line.join(' ')!==p); for(const [n, l] of repStudyPaths(c)) if(l.join(' ')===p) st.rmL.push({ c, ch:n, p });
      st.lines.push({ c, line, src:'edit', own:1, ch });
      if(skip){ st.skipL = st.skipL.filter(k=>!(k.c===c && k.p===p)); st.skipL.push({ c, p:line.join(' ') }); } } }), true); }
}
// Add: a line by itself, in a chapter, yours (own: an opening's Remove keeps it); into your Lichess study too (a chapter
// grown past 10 lines: split)
function repActAdd(c, line, ch, src){
  const st = repLoad(); if(!REPERTOIRE[c].ch.includes(ch)) repEnsureCh(c, ch);
  st.lines.push({ c, line:line.slice(), own:1, ch, ...(src ? { src } : {}) }); repSave();
  if(st.study) (async()=>{ if(await repPushChapter(c, ch)) await repSplitCheck(c, ch); })();
}
// (a move's comment and marks are its study's: on a line of another study (an opening of its own), none)
const repSameStudy = (c, row, chName)=>{ if(!row || row[3]==null || row[3] < 0 || !chName) return true; const st = t=>(t || '').split(': ')[0]; return st(REPERTOIRE[c].ch[row[3]])===st(chName); };
const repExpect = d=>d.chunk && d.chunk.sans[d.sans.length] || null;   // (this line's move here: one of your alternatives, maybe)
function repWhyNot(d, fen, m){
  const main = repExpect(d) ? [repExpect(d)] : repMain(d.c, repKey(fen)), g0 = new Chess(fen), mm = main && g0.move(main[0]); if(!mm){ if(d.wrong) d.wrong.checking = false; return; }
  const uci = x=>x.from + x.to + (x.promotion || ''), wrong = d.wrong;   // (the explanation belongs to this wrong move, while it's on the board)
  repEval(fen, { searchmoves:uci(m) + ' ' + uci(mm), multipv:2, movetime:700, depth:LIVE_DEPTH }).then(r=>{
    if(rep.drill!==d || d.wrong!==wrong) return;
    wrong.checking = false;
    if(evalFailed(r) || !r.lines){ if(screen==='repertoire' && rep.view!=='review') render(); return; }
    const lw = r.lines.find(l=>l.uci===uci(m)), lm = r.lines.find(l=>l.uci===uci(mm));
    if(!lw || !lm){ if(screen==='repertoire' && rep.view!=='review') render(); return; }
    // graded as the reviews grade a move (winning chances given up), against the study's move; never Best (that's the
    // engine's own top move, and only the two moves are searched here): Good at most
    const { label } = lineGrade(lm, lw, false); wrong.label = label;   // (its badge says the same)
    const grade = `<span style="color:${labelColor(label)}">${label}</span>`;
    let after = '';
    if(lw.pv){ const g = new Chess(fen); g.move(m); const out = [];
      for(const u of lw.pv.slice(1, 4)){ const f = g.fen().split(' '), x = g.move({ from:u.slice(0, 2), to:u.slice(2, 4), promotion:u[4] }); if(!x) break; out.push((f[1]==='w' ? f[5] + '. ' : out.length ? '' : f[5] + '... ') + '<b>' + sanIn(x.san, f[1]) + '</b>'); }   // (as the line above: a space after the number, the moves in bold)
      after = out.join(' '); }
    d.msg = BAD_GRADES.includes(label) ? `${grade}${after ? ' after ' + after : ''}.` : `${grade}, but not your move.`;   // (the grade in its colour, the rest in white)
    if(screen==='repertoire' && rep.view!=='review') render();
  });
}
function repMovesText(d){
  const out = []; let no = 1, w = true;
  const from = d.chunk ? d.chunk.from ?? d.chunk.start : 0, cur = (d.at!=null ? d.at : d.sans.length) - 1;   // (white from where the line starts, their move before yours included; the move shown in yellow: as on Your line)
  d.sans.forEach((s, i)=>{ out.push((w ? no + '. ' : '') + `<b${i===cur ? ' class="rep-cur"' : i >= from ? ' class="rep-new"' : ''}>` + escHtml(sanIn(s, w ? 'w' : 'b')) + '</b>'); if(!w) no++; w = !w; });   // (the moves in bold, the numbers as they are; the line you're checking in white)
  return out.join(' ');
}
function repSummary(d){ const t0 = performance.now(); try{ return repSummary_(d); } finally{ const ms = performance.now() - t0; if(ms > 5) diagJob('trainer: repSummary', ms); } }   // (timed, for the Timing log)
function repSummary_(d){
  const n = [2, 1, 0].map(r=>d.marks.filter(x=>x===r).length);
  return [n[1] ? `${n[1]} after a retry` : '', n[2] ? `${n[2]} shown` : ''].filter(Boolean).join(', ');   // (only what wasn't found first time)
}
function repPos(){
  const d = rep && rep.drill, w = d && d.wrong, at = d && !w && d.at!=null ? d.at : null;   // (at: an earlier position, stepped back to)
  const fen = w ? w.fen : at!=null ? d.fens[at] : d ? d.fens[d.fens.length - 1] : EXPLORER_START, m = w || d && (at!=null ? at && d.moves[at - 1] : d.moves[d.moves.length - 1]);
  return { key:'rep:' + fen, fen, side: fen.split(' ')[1], moveNo: +fen.split(' ')[5], last: m ? { squares:[m.from, m.to] } : null, hist:{} };
}
const repFlip = ()=>{ if(rep && rep.view==='see') return !!rep.vw && rep.vw.c==='b'; if(rep && rep.view==='line'){ if(rep.lv && rep.lv.edit) return (rep.lv.edit.c==='b')!==!!rep.lv.flipV; const x = rep.lv && (rep.lv.op || repPropById(rep.lv.id)); return !!x && (x.c==='b')!==!!rep.lv.flipV; } return !!(rep && rep.drill && rep.drill.c==='b'); };   // (a proposed line: your side at the bottom)
// The study's marks on a position: 'Ge2e4' an arrow, 'Re4' a circled square; green, red, blue, yellow: the 1st to
// 4th arrow colours of Settings (the same by default)
const REP_MARK = { G:'var(--pick1)', R:'var(--pick2)', B:'var(--pick3)', Y:'var(--system)' };
const repMarks = (c, fen)=>(REPERTOIRE[c].mk || {})[repKey(fen)] || [];
// A line with no comment and no marks anywhere along it (a study never commented, lines from your games): its
// Comment and marks button is hidden, its place kept (remembered for the data's version)
const repNotesMemo = new Map();
function repLineHasNotes(c, sans){
  const R = REPERTOIRE[c], k = c + '|' + repDataVer + '|' + R.c.length + '|' + Object.keys(R.mk || {}).length + '|' + sans.join(' '); if(repNotesMemo.has(k)) return repNotesMemo.get(k);
  const g = new Chess(); let has = false;
  for(const san of sans){ const f = g.fen(), row = repMoves(c, repKey(f)).find(m=>m[0]===san);
    if(repMarks(c, f).length || row && row[2] >= 0){ has = true; break; } if(!g.move(san)) break; }
  if(!has && repMarks(c, g.fen()).length) has = true;
  if(repNotesMemo.size > 500) repNotesMemo.clear(); repNotesMemo.set(k, has); return has;
}
// Above the board, as an exercise: the study and its chapter, then who is to play; beside it, White and Black with
// the material difference (the drill's colour at the bottom)
function repSource(d){ const t0 = performance.now(); try{ return repSource_(d); } finally{ const ms = performance.now() - t0; if(ms > 5) diagJob('trainer: repSource', ms); } }   // (timed, for the Timing log)
function repSource_(d){
  if(!d || !d.ch) return 'Repertoire';
  const x = d.chunk, nm = x ? repShownCh(x) : d.ch, i = nm.indexOf(': ');   // (as Repertoire shows it: "Chapter 20" by its opening and variation)
  return escHtml(i < 0 ? nm : nm.slice(0, i) + ' · ' + nm.slice(i + 2));
}
const repPlayer = (fen, c)=>`<div class="pl-line">${c==='w' ? 'White' : 'Black'}${materialHtml(fen, c)}</div>`;
const REP_ICONS = {
  comment:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
  show:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' };
// The colour dropdown (drills and Review): White, Black or both
const repColourSel = ()=>`<select class="title-chip rep-sel" id="repColour" aria-label="Colour">${[['w', 'White'], ['b', 'Black'], ['both', 'Both']].map(([k, l])=>
  `<option value="${k}"${rep.c===k ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
// The trainer with nothing in it yet: your Lichess studies (signed in, a study of your own made, kept in sync), your
// games (once you have lines: what they show is missing), or the book (Import's openings list)
function renderRepWelcome(){
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="title-row">
      <button class="icon-btn back" id="homeBtn" aria-label="Back">${BACK_ARROW}</button>
      <h1>Opening trainer</h1>
    </div>
    <p class="rep-wintro">No repertoire yet. Start from your studies, your games or the book.</p>
    <div class="cards rep-wcards">${repWelcomeCards()}</div>
    ${repStudyNote ? `<p class="rep-sub">${escHtml(repStudyNote)}</p>` : ''}`;
  const el = document.getElementById('homeBtn'); if(el) el.onclick = ()=>{ screen = 'home'; render(); };
  repWelcomeWire();
}
// (the other ways to start: under the starter's first step on the beta, the welcome otherwise)
function repWelcomeCards(){
  const st = repLoad();
  const card = (id, title, desc, btn)=>`<div class="card rep-wcard"><span><span class="card-title">${title}</span><span class="card-desc">${desc}</span></span><button class="btn secondary" id="${id}">${btn}</button></div>`;
  return card('repWStudy', 'Your Lichess studies', 'Import your studies. Your repertoire is kept in a study of its own, in sync both ways.',
        !lichessAuth ? 'Sign in with Lichess' : st.study ? 'Import' : 'Create my study')
    + card('repWGames', 'Your games', myGames.length ? 'The openings you play most, from your games, ready to add.' : 'Connect your Lichess or Chess.com account: the openings you play most, ready to add.',
        myGames.length ? 'Build from them' : 'Connect')
    + card('repWBook', 'The book', 'Pick openings from the named lines, the most played first.', 'Choose openings');
}
function repWelcomeWire(){
  const st = repLoad(), tok = lichessAuth && lichessAuth.studyToken;
  const on = (id, f)=>{ const el = document.getElementById(id); if(el) el.onclick = f; };
  on('repWStudy', async ()=>{
    if(!tok){ lichessLogin(!!googleAuth, 'study:read study:write', 'welcome'); return; }
    if(!st.study) await repCreateStudy();
    rep.view = 'import'; rep.im = { path:[], q:'', src:'study' }; render(); window.scrollTo(0, 0); });
  // (Your games, nothing connected: the popup to connect, as Load a game's)
  on('repWGames', ()=>{ if(!myGames.length){ if(connectNeeded()){ openConnect(); return; } screen = 'account'; render(); window.scrollTo(0, 0); return; } rep.view = 'import'; rep.im = { path:[], q:'', src:'games' }; render(); window.scrollTo(0, 0); });
  on('repWBook', ()=>{ rep.view = 'import'; rep.im = { path:[], q:'', src:'open' }; render(); window.scrollTo(0, 0); });
}
// (timed, for the owner's Timing log: trainer: page drawn)
function renderRepertoire(){ const t0 = performance.now(); try{ return renderRepertoire_(); } finally{ diagJob('trainer: page drawn', performance.now() - t0); } }
function renderRepertoire_(){
  repSyncStudy();   // (your Lichess study: its latest, when it changed)
  repBuildsResume();
  if(!repRefiled){ repRefiled = true; setTimeout(()=>{ repWait(()=>repPushN || repBuilds.length ? null : true, 600000).then(repRefile); }, 5000); }   // (once a visit, nothing being sent)
  if(repOn() && !repCheckAll.t && !repChkRun) repCheckAll.t = setTimeout(()=>{ repCheckAll.t = 0; repCheckAll(); }, 3000);   // (your games' replies checked in the background, ready for Review)
  repLoad();
  if(!rep) rep = { c: repStore.c, drill:null, view:'train' };
  const pg = rep.view + '|' + (rep.view==='import' && rep.im ? rep.im.src : '');   // (the page: Import's tabs each one)
  if(rep._v!==pg){ rep.dropAsk = null; rep.resetAsk = false; rep.cancelAsk = null; rep._v = pg; }   // (a Confirm left unanswered: back to Remove / Reset once you leave the page)
  if(rep.view==='review') return renderRepReview();
  if(rep.view==='line') return renderRepLine();
  if(rep.view==='see') return renderRepSee();
  if(rep.view==='import') return renderRepImport();
  const empty = !repChunks('w').length && !repChunks('b').length;
  if(empty && rep.view==='train' && !repBuilds.length){ rep.view = 'wizard'; rep.wz = null; }   // (the beta: nothing yet, the starter's first step at once)
  if(empty && repBuilds.length && rep.view==='train'){ rep.view = 'review'; return renderRepReview(); }   // (nothing to drill yet: the list of lines, the opening coming there)
  if(rep.view==='stbuild') return renderRepStarterBuild();
  if(rep.view==='wizard') return renderRepWizard();
  if(empty) return renderRepWelcome();
  // (the drill shown: one of your lines still; one removed or skipped meanwhile: another)
  if(rep.drill && rep.drill.chunk && !repDrillChunks(rep.drill.c).some(x=>x.key===rep.drill.chunk.key)) rep.drill = null;
  if(!rep.drill){ repStart(); repIntro(); }
  const app = document.getElementById('app'), d = rep.drill, p = repPos(), cn = repCounts(), o = repStore.o;
  const colourSel = repColourSel();
  const prompt = !d ? 'No lines in your repertoire yet.' : d.done ? `Line complete${repSummary(d) ? ': ' + repSummary(d) : ''}.` : d.wait ? '…' : (d.wrong && d.wrong.checking ? 'Not the move: evaluating…' : d.msg || 'Your move?');
  // the comment: the study's, on the move just played (a wrong move: the study's word on it), with its marks; one
  // toggle, at all times; only your line's study's (a move it shares with another opening: not that one's word)
  const fen = d ? d.fens[d.fens.length - 1] : EXPLORER_START;
  const lastRow = !d ? null : d.wrong ? repMoves(d.c, repKey(fen)).find(m=>m[0]===d.wrong.m.san) : d.sans.length > 0 && d.fens.length > 1 ? repMoves(d.c, repKey(d.fens[d.fens.length - 2])).find(m=>m[0]===d.sans[d.sans.length - 1]) : null;
  const own = !d || repSameStudy(d.c, lastRow, d.ch);
  const marks = d && own ? repMarks(d.c, d.wrong ? d.wrong.fen : fen) : [];
  const note = d && own && d.note || '', showNote = d && o.comment && !!note;
  // (nothing to show here: the toggle stays on or off, and switchable, its icon faded)
  const tg = (id, k, on, off, label)=>`<button class="btn secondary icon-only rep-tg${on ? ' on' : ''}${off ? ' rep-none' : ''}" id="${id}" aria-pressed="${!!on}" ${off==='wait' ? 'disabled' : ''} aria-label="${label}" title="${label}">${REP_ICONS[k]}</button>`;
  // the row, as the exercises': three icons in its first half (Lichess, Explore: once the line is complete or a move
  // is wrong, their places kept empty while you play; Comment and marks, always third), then Next line, Try again or
  // Show move
  const gap = '<span class="btn secondary icon-only rep-gap" aria-hidden="true"></span>';
  const notes = !d || repLineHasNotes(d.c, d.chunk && d.chunk.key ? d.chunk.key.split(' ') : d.sans);
  const comment = notes ? tg('repComment', 'comment', o.comment, !note && !marks.length, 'Comment and marks') : '<span class="btn secondary icon-only rep-gap" aria-hidden="true"></span>';
  // (while you play: the row as Your line's, Comment third, then Show move beside ◀ ▶ on the right to look back
  // over the line, then back to your move)
  const viewing = d && d.at!=null, steps = d && !d.done && !d.wrong;
  const itg = (id, k, on, off, label)=>`<button class="icon-btn rep-pop rep-tg${on ? ' on' : ''}${off ? ' rep-none' : ''}" id="${id}" aria-pressed="${!!on}"${off==='wait' ? ' disabled' : ''} aria-label="${label}" title="${label}">${REP_ICONS[k]}</button>`;
  const stepBtn = (id, label, path, off)=>`<button class="icon-btn" id="${id}" aria-label="${label}" title="${label}"${off ? ' disabled' : ''}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${path}" fill="currentColor"/></svg></button>`;
  const actions = !d ? '' : steps ? '<span class="icon-btn rep-gap" aria-hidden="true"></span>'.repeat(2) + (notes ? itg('repComment', 'comment', o.comment, !note && !marks.length, 'Comment and marks') : '<span class="icon-btn rep-gap" aria-hidden="true"></span>')
      + `<span class="xp-steps">${itg('repShow', 'show', d.showOn, d.wait || viewing ? 'wait' : false, 'Show move')}${stepBtn('repPrev', 'Previous move', 'M11 3L5 8l6 5z', (viewing ? d.at : d.fens.length - 1) <= 0)}${stepBtn('repFwd', 'Next move', 'M5 3l6 5-6 5z', !viewing)}</span>`
    : (d.done || d.wrong ? repLinks(d) : gap + gap) + comment
    + (d.done ? '<button class="btn" id="repNext">Next line</button>'
      : d.wrong ? '<button class="btn" id="repRetry">Try again</button>'
      : `<button class="btn secondary rep-tg${d.showOn ? ' on' : ''}" id="repShow" aria-pressed="${!!d.showOn}"${d.wait ? ' disabled' : ''}>Show move</button>`);
  const top = d && d.c==='b' ? 'w' : 'b';
  app.innerHTML = `
    <div class="title-row">
      <button class="icon-btn back" id="homeBtn" aria-label="Back">${BACK_ARROW}</button>
      <h1>Opening trainer</h1>
      <button class="title-chip" id="repReview">Repertoire</button>
    </div>
    <div class="posbar rep-pb"><div class="pos-title">${cn.total} line${cn.total===1 ? "" : "s"} · ${cn.today} checked today · ${cn.due} due<br>${repSource(d)}</div>${colourSel}</div>
    <div class="stage"><div class="board-col">${explorerHbarHtml(null, 50, d && d.c==='b', true)}${repPlayer(p.fen, top)}<div class="board-outer"><div class="board" id="board"></div><svg class="arrows" id="arrows" viewBox="0 0 480 480"></svg></div>${repPlayer(p.fen, top==='w' ? 'b' : 'w')}</div></div>
    ${REP_SIDES_ROOM}
    ${stackedPanel(`
      ${repMvIn(d ? repMovesText(d) || 'Start position' : '')}
      <p class="prompt rep-prompt">${prompt}</p>
      <p class="rep-note">${showNote ? escHtml(note) : ''}</p>
      <div class="actions-row ${steps ? 'xp-nav rep-drill' : 'split'}">${actions}</div>`, [])}`;
  // a long line: its end in view, or where you scrolled it to (kept through redraws, until the next move); the
  // mouse wheel scrolls it sideways
  repNoteLines();
  const mvEl = document.getElementById('repMv');
  if(mvEl && d){
    const n = d.sans.length; if(!d.mvScroll || d.mvScroll.n!==n) d.mvScroll = { n, x:null };
    const cm = d.at!=null && mvEl.querySelector('.rep-cur');   // (stepped back: that move in view, as on Your line)
    if(cm) repMvTo(mvEl, cm); else mvEl.scrollTop = d.mvScroll.x==null ? mvEl.scrollHeight : d.mvScroll.x;
    const fade = repMvFade(mvEl);
    mvEl.onscroll = ()=>{ d.mvScroll.x = fade() ? null : mvEl.scrollTop; };
  }
  const g = new Chess(p.fen), bs = boardObjFromGame(g);
  const live = d && !d.done && !d.wait && !d.wrong && d.at==null && p.side===d.c;
  const dest = live && d.sel ? g.moves({ square:d.sel, verbose:true }).map(m=>m.to) : [];
  renderBoard(document.getElementById('board'), bs, p.last, { selectedSq: d && d.sel, destSquares: dest, onSquareClick: sq=>{
    if(!live) return;
    if(d.sel && dest.includes(sq)){
      const legal = g.moves({ square:d.sel, verbose:true }).filter(m=>m.to===sq);
      if(legal.some(m=>m.promotion)){ promoPending = { from:d.sel, to:sq }; render(); return; }
      repTry(legal[0]); return;
    }
    const pc = bs[sq]; d.sel = pc && colorOf(pc)===p.side && sq!==d.sel ? sq : null; render();
  } });
  if(promoPending && live) showPromotionPicker(g, mv=>{ promoPending = null; repTry(mv); });
  if(d && d.wrong && d.wrong.label) repMoveBadge(d.fens[d.fens.length - 1], d.wrong.m, d.wrong.label);   // (a drill: only your wrong move, at Try again)
  // arrows: the study's marks (with the comment), the move to play (Show move, while you play)
  if(d){
    const svg = document.getElementById('arrows'), list = [], rings = [];
    if(o.comment) for(const m of marks){ const col = REP_MARK[m[0]] || REP_MARK.G; m.length > 3 ? list.push({ from:m.slice(1, 3), to:m.slice(3, 5), color:col }) : rings.push({ sq:m.slice(1, 3), col }); }
    if(d.showOn && !d.done && !d.wrong && d.at==null){ const main = repExpect(d) ? [repExpect(d)] : repMain(d.c, repKey(p.fen)), mv = main && new Chess(p.fen).move(main[0]); if(mv) list.push({ from:mv.from, to:mv.to, color:'var(--system)' }); }
    drawArrows(svg, list, 'rp_');
    svg.insertAdjacentHTML('beforeend', rings.map(({ sq, col })=>{ const c = squareCenter(sq); return `<circle cx="${c.x}" cy="${c.y}" r="26" fill="none" stroke="${col}" stroke-width="5" opacity=".85" filter="url(#rp_sh)"/>`; }).join(''));
  }
  const on = (id, f)=>{ const el = document.getElementById(id); if(el) el.onclick = f; };
  on('homeBtn', ()=>{ screen = 'home'; render(); });
  on('repReview', ()=>{ rep.view = 'review'; render(); });
  on('repNext', ()=>{ repStart(); repIntro(); render(); });
  on('repXp', ()=>{ const sans = d.sans.concat(d.wrong && d.wrong.m ? d.wrong.m.san : []); exploreFrom({ fen:d.wrong ? d.wrong.fen : d.fens[d.fens.length - 1], sans, ply:sans.length, flip:d.c==='b' }); });
  on('repRetry', ()=>{ if(d.wrong.m) repSlide(d.wrong.m, true); d.wrong = null; d.msg = ''; d.note = d.noteBefore || ''; render(); });
  on('repShow', ()=>{ d.showOn = !d.showOn; if(d.showOn) d.shown = true; render(); });   // (once shown, the position counts as shown)
  on('repComment', ()=>{ o.comment = !o.comment; repSave(); render(); });
  repDrillKeys.step = steps ? k=>{ const last = d.fens.length - 1, at = Math.max(0, Math.min(last, (d.at ?? last) + k)); d.at = at===last ? null : at; d.sel = null; render(); } : null;
  on('repPrev', ()=>repDrillKeys.step(-1)); on('repFwd', ()=>repDrillKeys.step(1));
  const sel = document.getElementById('repColour'); if(sel) sel.onchange = ()=>{ rep.c = repStore.c = sel.value; repSave(); repStart(); repIntro(); render(); };
}
