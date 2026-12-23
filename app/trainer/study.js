// ---- The repertoire's own Lichess study: one study, a chapter per chapter of your repertoire ("Scotch Game ·
// Classical Variation"), its lines as the trainer has them (with the lines you added), your study's comments and
// arrows, and the moves to avoid as variations with their answer. Made in your Lichess account (with your
// permission for studies); the studies it came from stay as they are.
let repStudyNote = '';
// (one of your study's own chapters, written back: its text as Lichess has it (comments, marks, side lines whole), less
// the moves you took out, with the lines you added there; made from the start if it began from a position)
function repOwnPgn(c, name){
  const games = pgnRead(repPgnOf(c)).filter(g=>((g.headers.Orientation || '').toLowerCase()==='black' ? 'b' : 'w')===c), g0 = games.find(g=>repPartName({ shown:g.headers.ChapterName || '' })===name), pre = g0 && repChFrom(games).at.get(g0); if(!pre) return null;
  const st = repLoad(), rm = new Set(st.rm.filter(x=>x.c===c).map(x=>x.k + ' ' + x.san)), kid = (n, san)=>{ let k = n.kids.find(x=>x.san===san); if(!k){ const g = repGame(n.fen); if(!g.move(san)) return null; k = { san, fen:g.fen(), kids:[], com:'' }; if(n.kids.length && n.fen.split(' ')[1]===c) k.good = true; n.kids.push(k); } return k; };
  let root = g0.root; if(pre.length){ root = { fen:EXPLORER_START, kids:[], com:'' }; let n = root; for(const m of pre) n = kid(n, m); n.kids = g0.root.kids; n.com = g0.root.com; }
  for(const x of st.lines) if(x.c===c && x.ch===name){ let n = root; for(const m of x.line){ const up = n; n = kid(up, m); if(!n) break; if(up.kids[0]!==n && up.fen.split(' ')[1]===c && !n.good){ n.good = true; if(n.glyph) n.glyph = '!'; } } if(n) n.end = true; }
  const goneL = new Set(st.rmL.filter(x=>x.c===c && x.ch===name).map(x=>x.p));
  const cut = (n, way = [])=>{ if(!n.kids.length) return !!n.end || !goneL.has(way.join(' ')); const k = repKey(n.fen), main = n.kids[0], had = n.kids.length; n.kids = n.kids.filter(v=>!rm.has(k + ' ' + v.san) && cut(v, way.concat(v.san))); if(main && n.kids[0]!==main && k.split(' ')[1]===c) n.kids = n.kids.filter(v=>(repMoves(c, k).find(m=>m[0]===v.san) || [])[1]===1); return !!n.end || !had || n.kids.length > 0; }; cut(root);   // (what's left of a line with its end taken out: gone too; your move gone: what its side lines compared it with too)
  return `[Event "${name.replace(/"/g, "'")}"]\n[Orientation "${c==='w' ? 'white' : 'black'}"]\n\n${pgnWrite(root)}\n`;
}
function repChapterPgn(c, chIdx, keep){
  if(!keep && !repLoad().newCh.some(x=>x.c===c && x.name===REPERTOIRE[c].ch[chIdx])){ const t = repOwnPgn(c, REPERTOIRE[c].ch[chIdx]); if(t) return t; }
  const name = REPERTOIRE[c].ch[chIdx], root = { kids:[] }, mk = REPERTOIRE[c].mk || {}, com = REPERTOIRE[c].c || [];
  const kid = (n, san)=>{ let k = n.kids.find(x=>x.san===san); if(!k){ k = { san, kids:[], com:'' }; n.kids.push(k); } return k; };
  const marks = key=>{ const m = mk[key] || []; const cal = m.filter(x=>x.length===5).join(','), csl = m.filter(x=>x.length===3).join(',');
    return (cal ? `[%cal ${cal}]` : '') + (csl ? `[%csl ${csl}]` : ''); };
  const mainKeys = new Set(); for(const ch of repChunks(c, true)){ const g = repGame(); mainKeys.add(repKey(g.fen())); ch.sans.forEach(m=>{ g.move(m); mainKeys.add(repKey(g.fen())); }); }
  // (a chapter of the app's: its own lines only, never a mix of them with your study's; the built-in repertoire's: as shown)
  const app = repLoad().newCh.some(x=>x.c===c && x.name===name);
  for(const ch of (app ? repAppLines(c, name) : repChunks(c, true).filter(x=>x.ch===name)).filter(x=>!keep || keep(x))){
    let n = root; const g = repGame();
    ch.sans.forEach(san=>{ const before = g.fen(), k = repKey(before), m = repMoves(c, k).find(x=>x[0]===san), side = g.turn(); g.move(san);
      const nn = kid(n, san); nn.key = repKey(g.fen()); nn.mine = side===c;
      if(side===c && (repMoves(c, k).find(x=>x[1]===1) || [])[0]!==san) nn.good = true;   // (an alternative, any move of yours but the first: ! on Lichess, read back as one, every time)
      if(m && m[2] >= 0) nn.text = com[m[2]];
      // (your moves to avoid here: a variation each, with what your study has after it, up to where it comes back into
      // your lines)
      if(side===c) for(const a of repMoves(c, k).filter(x=>x[1]===2 && (!app || x[3]===chIdx))){   // (a chapter of the app's: its own side moves only, not your other chapters')
        const v = kid(n, a[0]); v.avoid = true; if(a[2] >= 0) v.text = com[a[2]];
        const g2 = repGame(before); g2.move(a[0]); v.key = repKey(g2.fen());
        if(!v.kids.length){ let t = v;
          if(a[4] && a[4]!=='=') String(a[4]).split(/\s+/).map(w=>w.replace(/^\d+\.+/, '')).filter(Boolean).forEach(w=>{ if(g2.move(w)){ t = kid(t, w); t.key = repKey(g2.fen()); } });
          else if(a[4]==='=') for(let i = 0; i < 3; i++){ const nx = repMoves(c, repKey(g2.fen()))[0]; if(!nx || !g2.move(nx[0])) break; t = kid(t, nx[0]); t.key = repKey(g2.fen()); if(mainKeys.has(t.key)) break; } } }
      n = nn; });
  }
  // your move first, its alternatives as variations
  const sortKids = n=>{ n.kids.sort((a, b)=>(a.avoid ? 1 : 0) - (b.avoid ? 1 : 0)); n.kids.forEach(sortKids); }; sortKids(root);
  const cmt = n=>{ const t = [n.text || '', n.key ? marks(n.key) : ''].filter(Boolean).join(' '); return t ? ` {${t.replace(/[{}]/g, '')}}` : ''; };
  const out = [];
  const line = (kids, ply, force)=>{ if(!kids.length) return;
    const [main, ...alts] = kids, num = (p, f)=>p % 2===0 ? `${p / 2 + 1}. ` : f ? `${Math.floor(p / 2) + 1}... ` : '';
    out.push(num(ply, force) + main.san + (main.good ? '!' : '') + cmt(main));
    for(const a of alts){ out.push('(' + num(ply, true) + a.san + (a.good ? '!' : '') + cmt(a)); line(a.kids, ply + 1, true); out.push(')'); }
    line(main.kids, ply + 1, alts.length > 0 || !!cmt(main));
  };
  const start = marks(repKey(EXPLORER_START));
  line(root.kids, 0, false);
  return `[Event "${name.replace(/"/g, "'")}"]\n[Orientation "${c==='w' ? 'white' : 'black'}"]\n\n${start ? `{${start}} ` : ''}${out.join(' ')} *\n`;
}
// A new study on Lichess, its id (its settings, all required: private; engine and explorer for everyone who can see it,
// that's you; cloning and sharing yours only; no chat)
async function repNewStudy(name, H){
  const make = flair=>fetch(LICHESS + '/api/study', { method:'POST', headers:Object.assign({ 'Content-Type':'application/x-www-form-urlencoded' }, H),
    body:new URLSearchParams(Object.assign({ name }, flair ? { flair:'objects.crown' } : {}, { visibility:'private', computer:'everyone', explorer:'everyone', cloneable:'owner', shareable:'owner', chat:'nobody', sticky:'false', description:'false' })) });
  let r = await make(true), body = await r.text(), js = null; try{ js = JSON.parse(body); }catch(e){}
  if(r.status===400 && /flair/i.test(body)){ r = await make(false); body = await r.text(); js = null; try{ js = JSON.parse(body); }catch(e){} }   // (the crown not taken as a flair: the study without it)
  if(!r.ok || !js || !js.id) throw new Error(`creating it: ${r.status} ${body.slice(0, 400)}`);   // (Lichess answers which field it didn't like)
  return js.id;
}
// (the empty first chapter a new study comes with: removed, once its chapters are in)
async function repDropBlank(id, H){
  try{ const ex = await (await fetch(LICHESS + `/api/study/${id}.pgn`, { headers:H })).text();
    for(const g of ex.split(/\n\n(?=\[Event )/)){ const u = (g.match(/\[ChapterURL "[^"]*\/([A-Za-z0-9]{8})"\]/) || [])[1];
      if(u && !/\d\.+\s*[A-Za-z]/.test(g.replace(/^\[.*\]\s*$/gm, '').replace(/\{[^}]*\}/g, ''))){ await fetch(LICHESS + `/api/study/${id}/${u}`, { method:'DELETE', headers:H }); break; } } }catch(e){}
}
// (made only when you tap Create study; kept in sync from then on)
// (repMaking: what it's doing, said where you tapped; tapped again meanwhile: the same one)
let repMaking = '', repMakingP = null;
function repCreateStudy(){ return repMakingP = repMakingP || repCreateStudy1().finally(()=>{ repMakingP = null; repMaking = ''; if(screen==='repertoire') render(); }); }
async function repCreateStudy1(){
  const tok = lichessAuth && lichessAuth.studyToken;
  if(!tok){ lichessLogin(false, 'study:read study:write'); return; }
  const H = { Authorization:'Bearer ' + tok }, st = repLoad();
  const say = (t, end)=>{ repStudyNote = t; repMaking = end ? '' : t; if(screen==='repertoire' && rep && ['review', 'import', 'train'].includes(rep.view) && !(rep.drill && repChunks(rep.drill.c).length && rep.view==='train')) render(); }, sent = new Map();
  try{
    say('Creating the study on Lichess…');
    const id = await repNewStudy('ChessStrategy.org', H), chs = [];
    // (in the Review's order: as your lines come, each study's chapters together)
    for(const c of ['w', 'b']) for(const name of [...new Set(repChunks(c, true).map(x=>x.ch))]) chs.push({ c, i:REPERTOIRE[c].ch.indexOf(name), name });
    for(let i = 0; i < chs.length; i++){
      const ch = chs[i], t = ch.name.split(': ');
      say(`Creating the study on Lichess… chapter ${i + 1} of ${chs.length}`);
      const text = repChapterPgn(ch.c, REPERTOIRE[ch.c].ch.indexOf(ch.name)); sent.set(ch.c + '|' + ch.name, text);
      const rr = await fetch(LICHESS + `/api/study/${id}/import-pgn`, { method:'POST', headers:Object.assign({ 'Content-Type':'application/x-www-form-urlencoded' }, H),
        body:new URLSearchParams({ pgn:text, name:t.join(' · '), orientation:ch.c==='w' ? 'white' : 'black', variant:'standard' }) });
      if(!rr.ok) throw new Error(`chapter "${ch.name}": ${rr.status} ${(await rr.text()).slice(0, 160)}`);
    }
    if(chs.length) await repDropBlank(id, H); else st.blank = [id];   // (nothing in it yet: Lichess keeps one chapter; out with the first ones in)
    st.study = id; st.studyAt = 0; repSave(); repStudySave(id); stat('rep', { a:'study' });
    say(`Study created on Lichess, ${chs.length} chapters: kept in sync from now on.`, true);
    // (what you changed meanwhile: sent too)
    for(const c of ['w', 'b']){ const late = [...new Set(st.lines.filter(x=>x.c===c && x.ch).map(x=>x.ch).concat(chs.filter(x=>x.c===c).map(x=>x.name)))].filter(n=>{ const i = REPERTOIRE[c].ch.indexOf(n); return i < 0 || sent.get(c + '|' + n)!==repChapterPgn(c, i); }); if(late.length) repSendChapters(c, late); }
  }catch(e){ say(`The study couldn't be made: ${e.message}`, true); }
}
// ---- Kept in sync with that study. Your edits on Lichess (comments, arrows, new lines, a chapter added) come back
// here each time you open the repertoire (asked at most every 2 minutes; only when it changed): the study read with
// the build's rules (scripts/repertoire.py), the repertoire rebuilt, your progress kept for the lines that stay. A
// line you add here goes into its chapter there (the chapter rebuilt from the repertoire, just read from Lichess, and
// your added line).
// A PGN with its variations: [{ headers, root }], root = { fen, kids:[{ san, fen, com, kids }], com }
function pgnRead(text){
  const games = [];
  for(const part of text.replace(/\r/g, '').split(/\n\s*\n(?=\[)/)){
    const headers = {}; part.replace(/^\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm, (_, k, v)=>{ headers[k] = v.replace(/\\"/g, '"'); return ''; });
    const body = part.replace(/^\[.*\]\s*$/gm, '');
    const fen0 = headers.FEN || EXPLORER_START, root = { fen:fen0, kids:[], com:'' };
    let cur = root, last = null; const stack = [];
    const re = /\{([^}]*)\}|;[^\n]*|\(|\)|\$\d+|\d+\.(?:\.\.)?|1-0|0-1|1\/2-1\/2|\*|([^\s(){};$]+)/g; let m;
    while((m = re.exec(body))){
      const t = m[0];
      if(/^\$\d+$/.test(t)){ if(last){ if(t==='$1' || t==='$3') last.good = true; (last.nags = last.nags || []).includes(t) || last.nags.push(t); } }
      else if(m[1]!=null){ (last || cur).com = ((last || cur).com ? (last || cur).com + ' ' : '') + m[1].trim(); }
      else if(t==='('){ stack.push(cur); cur = cur.parent || root; last = null; }
      else if(t===')'){ cur = stack.pop() || root; last = cur; }
      else if(m[2]!=null && !/^\d+\.+$/.test(t)){
        const g = repGame(cur.fen), sn = t.replace(/[!?]+$/, ''), mv = g.move(sn) || g.move(sn, { sloppy:true }); if(!mv) continue;   // (strict first: sloppy reads "bxc6" as a bishop)
        let k = cur.kids.find(x=>x.san===mv.san); if(!k){ k = { san:mv.san, fen:g.fen(), kids:[], com:'', parent:cur }; cur.kids.push(k); }
        if(/^[^!?]*!!?$/.test(t)) k.good = true;
        const gl = (t.match(/[!?]+$/) || [])[0]; if(gl) k.glyph = gl;
        cur = k; last = k;
      }
    }
    if(root.kids.length || root.com) games.push({ headers, root });
  }
  return games;
}
// The repertoire from its study's chapters: the build's rules (the same move from the same position merged, comments
// joined, marks kept by position; where it's your move, the first move is yours and the others are moves to avoid, with
// the study's answer to them, up to 3 moves, '=' when it comes back into your line; the opponent keeps all theirs)
// (timed, for the owner's Timing log: trainer: your study read)
function repFromStudy(games){ const t0 = performance.now(); try{ return repFromStudy_(games); } finally{ diagJob('trainer: your study read', performance.now() - t0); } }
function repFromStudy_(games){
  const text = c=>c.replace(/\[%[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  const shapes = c=>{ const out = []; c.replace(/\[%(cal|csl)\s+([^\]]*)\]/g, (_, t, v)=>{ v.split(',').map(x=>x.trim()).filter(Boolean).forEach(x=>out.push(x)); return ''; }); return out; };
  const data = {};
  for(const c of ['w', 'b']){
    const root = { kids:[], com:'', fen:EXPLORER_START, mk:[] };
    const graft = (dst, src, label)=>{ for(const [vi, v] of src.kids.entries()){ let ex = dst.kids.find(d=>d.san===v.san);
      if(!ex){ ex = { san:v.san, fen:v.fen, kids:[], com:'', mk:[], ch:label }; dst.kids.push(ex); }
      if(v.good) ex.good = true;
      if(vi===0) ex.mainIn = true;   // (its chapter's own line there: yours, even where another chapter has another move of yours)
      const t = text(v.com || ''); if(t && !ex.com.includes(t)) ex.com = (ex.com + ' ' + t).trim();
      for(const s of shapes(v.com || '')) if(!ex.mk.includes(s)) ex.mk.push(s);
      graft(ex, v, label); } };
    const chNames = [];   // (every chapter of this side, also one whose moves another chapter has too)
    const later = [], chOf = new Set();   // (chapters from a position; those from the start)
    for(const g of games){
      const o = (g.headers.Orientation || '').toLowerCase(), name = (g.headers.ChapterName || g.headers.Event || '').replace(/^(White|Black) · /, '').replace(' · ', ': ');   // (a first study's chapters began with their colour)
      const col = o ? (o==='black' ? 'b' : 'w') : (REPERTOIRE.b && REPERTOIRE.b.ch.includes(name) ? 'b' : 'w');
      if(col!==c) continue;
      chNames.push(name);
      if(repKey(g.root.fen)!==repKey(EXPLORER_START)){ later.push([g, name]); continue; }   // (from a position: grafted where it's reached, below)
      for(const s of shapes(g.root.com || '')) if(!root.mk.includes(s)) root.mk.push(s);
      graft(root, g.root, name); chOf.add(g);
    }
    // (a chapter from a position (Lichess's FEN: the Sicilian's after 1. e4): put after the moves leading there, repChFrom)
    const from = repChFrom(games.filter(g=>later.some(x=>x[0]===g) || chOf.has(g)));
    for(const [g, name] of later.sort((a, b)=>from.order.indexOf(a[0]) - from.order.indexOf(b[0]))){ const pre = from.at.get(g); if(!pre) continue;
      let at = root; const b = repGame();
      for(const san of pre){ const side = b.turn(); b.move(san); let k = at.kids.find(x=>x.san===san); if(!k){ k = { san, fen:b.fen(), kids:[], com:'', mk:[], ch:name }; if(side===c) k.mainIn = true; at.kids.push(k); } at = k; }
      for(const s of shapes(g.root.com || '')) if(!at.mk.includes(s)) at.mk.push(s);
      graft(at, g.root, name); }
    const nodes = {}, comments = [], names = [], marks = {}, all = [], goods = new Set();
    const walk = n=>{ all.push(n); n.kids.forEach(walk); }; walk(root);
    const cid = t=>{ if(!t) return -1; let i = comments.indexOf(t); if(i < 0){ comments.push(t); i = comments.length - 1; } return i; };
    // (your lines' positions: your first move, all of theirs; an answer ending on one of them comes back into your line)
    const mainKeys = new Set(); const mw = n=>{ mainKeys.add(repKey(n.fen)); (n.fen.split(' ')[1]===c ? n.kids.slice(0, 1) : n.kids).forEach(mw); }; mw(root);
    for(const n of all){
      const k = repKey(n.fen), side = n.fen.split(' ')[1], lst = nodes[k] = nodes[k] || [];
      for(const s of n.mk){ const m = s[0].toUpperCase() + s.slice(1, 3) + (s.slice(3, 5)===s.slice(1, 3) ? '' : s.slice(3, 5)); (marks[k] = marks[k] || []).includes(m) || marks[k].push(m); }
      n.kids.forEach((v, i)=>{
        const flag = side===c ? (i===0 || v.good || v.mainIn ? 1 : 2) : 0;   // (a move of yours marked !: an alternative; the main line of a chapter: yours (the Scotch's 3. d4 and the Ruy's 3. Bb5); a chapter's side line: a move to avoid)
        if(!names.includes(v.ch)) names.push(v.ch);
        const old = lst.find(m=>m[0]===v.san); if(old){ if(flag===1) old[1] = 1; return; }
        const row = [v.san, flag, cid(v.com), names.indexOf(v.ch)]; if(v.good || v.mainIn) goods.add(row);   // (an alternative, or a chapter's main line: kept as yours)
        if(flag===2){ const ref = []; let x = v;
          while(x.kids.length && ref.length < 3){ const f = x.fen.split(' '), nx = x.kids[0]; ref.push((f[1]==='w' ? f[5] + '.' : ref.length ? '' : f[5] + '...') + nx.san); x = nx; }
          row.push(mainKeys.has(repKey(x.fen)) ? '=' : ref.join(' ')); }
        lst.push(row);
      });
    }
    for(const lst of Object.values(nodes)){ const mains = lst.filter(m=>m[1]===1); mains.slice(1).forEach(m=>{ if(!goods.has(m)) m[1] = 2; }); }
    for(const nm of chNames) if(nm && !names.includes(nm)) names.push(nm);
    data[c] = { n:Object.fromEntries(Object.entries(nodes).filter(([, v])=>v.length)), c:comments, ch:names, mk:marks };
  }
  return data;
}
// Where a study's chapters start (one side's, as read by pgnRead): at, the moves leading to each chapter's first
// position. From the start: none. From a position (Lichess's FEN): the first way another chapter reaches it, whichever
// comes first in the study; none does (the Two Knights imported without the study's Setup): the named openings' shortest
// way there, the most lines' first. Nowhere: not in at. order: each after the ones it's reached by.
function repChFrom(games){
  // (an opening's chapters last: your chapter's way there stays when you take the opening out)
  const isApp = g=>!!repStore && repStore.newCh.some(x=>x.name===repPartName({ shown:g.headers.ChapterName || '' }) && x.c===((g.headers.Orientation || '').toLowerCase()==='black' ? 'b' : 'w'));
  const at = new Map(), order = [], wait = [];
  const put = (g, pre)=>{ at.set(g, pre); order.push(g); };
  for(const g of games) repKey(g.root.fen)===repKey(EXPLORER_START) ? put(g, []) : wait.push(g);
  const way = (n, k, path)=>{ if(repKey(n.fen)===k) return path; for(const x of n.kids){ const f = way(x, k, path.concat(x.san)); if(f) return f; } return null; };
  while(wait.length){
    let i = -1, pre = null;
    const by = app=>{ for(let j = 0; j < wait.length && i < 0; j++) for(const g of order){ if(isApp(g)!==app) continue; const w = way(g.root, repKey(wait[j].root.fen), []); if(w){ i = j; pre = at.get(g).concat(w); break; } } };
    by(false);
    if(i < 0) for(let j = 0; j < wait.length && i < 0; j++){ const w = repNamedWay(wait[j].root.fen); if(w){ i = j; pre = w; } }
    if(i < 0) by(true); if(i < 0) break;
    put(wait.splice(i, 1)[0], pre); }
  return { at, order };
}
const repNamedWayMemo = new Map();
function repNamedWay(fen){   // (the named openings' shortest way to a position, or null)
  const want = repKey(fen), start = repKey(EXPLORER_START); if(repNamedWayMemo.has(want)) return repNamedWayMemo.get(want);
  // (first the named lines' own moves: those as long as the position's move number says, whose last move and captures fit
  // it, replayed, the most lines' first; a few boards, not thousands: a whole search takes seconds on a phone)
  const f = fen.split(' '), at = {}, men = f[0].replace(/[^a-z]/gi, '').length, ply = ((+f[5] || 1) - 1) * 2 + (f[1]==='b' ? 1 : 0), hits = [];
  f[0].split('/').forEach((r, y)=>{ let x = 0; for(const ch of r) if(/\d/.test(ch)) x += +ch; else at['abcdefgh'[x++] + (8 - y)] = ch; });
  const fits = (san, n)=>{ if(san[0]==='O') return true; const t = (san.match(/[a-h][1-8](?=[+#=]|$)/) || [])[0], p = /^[NBRQK]/.test(san) ? san[0] : 'P'; return /=/.test(san) || at[t]===(n % 2 ? p : p.toLowerCase()); };
  const walk = (n, path, x)=>{ let lines = 1; for(const [san, k] of Object.entries(n.k || {})){ const p = path.concat(san), c = x + (san.includes('x') ? 1 : 0), w = walk(k, p, c); lines += w;
    if(p.length % 2===ply % 2 && men===32 - c && fits(san, p.length)) hits.push([p, w]); } return lines; };
  walk(openingRoot(), [], 0);
  for(const [p] of hits.sort((a, b)=>Math.abs(a[0].length - ply) - Math.abs(b[0].length - ply) || b[1] - a[1]).slice(0, 150)){ const g = repGame(); if(p.every(m=>g.move(m)) && repKey(g.fen())===want){ repNamedWayMemo.set(want, p); return p; } }
  const nodes = repNamedGraph(), from = new Map([[start, null]]); let level = [start], out = null;   // (only by mixing named lines' orders of moves)
  while(level.length && !from.has(want)){ const next = [];
    for(const k of level) for(const [san, to] of [...((nodes.get(k) || { k:new Map() }).k)].sort((a, b)=>nodes.get(b[1]).w - nodes.get(a[1]).w)) if(!from.has(to)){ from.set(to, [k, san]); next.push(to); }
    level = next; }
  if(from.has(want)){ out = []; for(let k = want; from.get(k); k = from.get(k)[0]) out.unshift(from.get(k)[1]); }
  repNamedWayMemo.set(want, out); return out;
}
// (your study's lines, by chapter, from the start, read from the study itself (a move in two chapters counts in both): [name, sans])
const repStudyPathsMemo = {};   // (read once per text of your study)
// (an opening's chapter you took out, still on Lichess until it's deleted there: not read, so your lines have their
// order at once)
const repGone = (c, name)=>repStore.newCh.some(x=>x.c===c && x.name===name) && repChOnlyShared(c, name);
function repReadStudy(){ return repFromStudy(pgnRead(repPgnAll(repStore)).filter(g=>!repGone((g.headers.Orientation || '').toLowerCase()==='black' ? 'b' : 'w', repPartName({ shown:g.headers.ChapterName || '' })))); }
// (the names of a colour's chapters in your study as last read; read once per text)
const repStudyNamesMemo = {};
function repStudyNames(c){ const t = repPgnOf(c), m = repStudyNamesMemo[c]; return m && m.t===t ? m.n : (repStudyNamesMemo[c] = { t, n:new Set(repChParts(t).filter(p=>p.col===c).map(repPartName)) }).n; }
function repStudyPaths(c, all){   // (all: also those taken out, still on Lichess)
  const out = repStudyPaths_(c), gone = (repStore.rmL || []).filter(x=>x.c===c); return all || !gone.length ? out : out.filter(([n, l])=>!gone.some(x=>x.ch===n && x.p===l.join(' ')));
}
function repStudyPaths_(c){
  const txt = repPgnOf(c); if(!txt) return [];
  const m = repStudyPathsMemo[c], by = JSON.stringify(repStore.newCh); if(m && m.txt===txt && m.by===by) return m.out;
  const out = [], mine = []; repStudyPathsMemo[c] = { txt, by, out };
  for(const g of pgnRead(txt)){
    const o = (g.headers.Orientation || '').toLowerCase(), name = (g.headers.ChapterName || g.headers.Event || '').replace(/^(White|Black) · /, '').replace(' · ', ': ');
    if((o ? (o==='black' ? 'b' : 'w') : (REPERTOIRE.b && REPERTOIRE.b.ch.includes(name) ? 'b' : 'w'))!==c) continue;
    mine.push([g, name]); }
  const from = repChFrom(mine.map(x=>x[0])).at;
  for(const [g, name] of mine){ const pre = from.get(g); if(!pre) continue;
    const walk = (n, path)=>{ if(!n.kids.length){ if(path.length > pre.length) out.push([name, path]); return; } for(const v of n.kids) walk(v, path.concat(v.san)); };
    walk(g.root, pre); }
  return out;
}
function repApplyData(data){
  for(const c of ['w', 'b']) if(data[c] && Object.keys(data[c].n).length) REPERTOIRE[c] = data[c]; else if(!REPERTOIRE[c].bi) REPERTOIRE[c] = { n:{}, c:[], ch:(data[c] && data[c].ch) || [], mk:{} };   // (nothing of that colour in your study: nothing kept from before)
  repNewChapters();
  repDataVer++; for(const c of ['w', 'b']){ delete repIdx[c]; delete repChunkIdx[c]; } repGames = null;
}
// (the chapters: your study's as read (base: how many), then those made for new openings, and your lines' own, until your study has them)
function repNewChapters(){ if(!repStore) return; for(const c of ['w', 'b']){ const R = REPERTOIRE[c]; if(!R) continue; if(R.base==null) R.base = R.ch.length;
  R.ch = [...new Set(R.ch.slice(0, R.base).concat(repStore.newCh.concat(repStore.lines.filter(x=>x.ch).map(x=>({ c:x.c, name:x.ch }))).filter(x=>x.c===c).map(x=>x.name)))]; } }
// (your study read again: a chapter renamed on Lichess, your lines in it follow; a new one there (imported, made there),
// none of its moves hidden by what you took out before)
function repStudyDiff(was, now){
  const st = repStore, a = new Map(repChParts(was).filter(p=>p.id).map(p=>[p.id, p])); if(!a.size) return;
  for(const p of repChParts(now)){ const o = p.id && a.get(p.id), nm = repPartName(p);
    if(o && repPartName(o)!==nm){ for(const f of [st.newCh, st.unsent || []]) for(const x of f) if(x.c===p.col && x.name===repPartName(o)) x.name = nm; for(const f of [st.lines, st.rmL]) for(const x of f) if(x.c===p.col && x.ch===repPartName(o)) x.ch = nm; }
    if(p.id && !o && !st.newCh.some(x=>x.c===p.col && x.name===nm)) repUnhide(p.col, p.g); }
}
function repUnhide(c, pgn){ const st = repStore, on = new Set(), walk = n=>{ for(const v of n.kids){ on.add(repKey(n.fen) + ' ' + v.san); walk(v); } };
  for(const g of pgnRead(pgn)){ walk(g.root); const pre = repKey(g.root.fen)!==repKey(EXPLORER_START) && repNamedWay(g.root.fen); if(pre) repPairs(pre).forEach(p=>on.add(p)); }
  st.rm = st.rm.filter(x=>x.c!==c || !on.has(x.k + ' ' + x.san)); }
let repSyncing = false, repStudyAsked = false;
// The study's id is kept with your account too (every device finds the same study): read once if this browser doesn't
// have it, written when it's made or found gone
const repStudySave = id=>{ if(repStore) repStore.study = id || null; repPushLater(0); };   // (with the rest of the trainer's state)
async function repStudyFromAccount(){
  const st = repLoad(); if(st.study || repStudyAsked || !metaCol) return; repStudyAsked = true;
  await repPull(true);   // (its id comes with the trainer's state)
}
async function repSyncStudy(force){
  repStudyFromAccount(); repPull();   // (the trainer's state from your account too)
  const st = repLoad(), tok = lichessAuth && lichessAuth.studyToken;
  if(!st.study || !tok || repSyncing || repResetting || (!force && Date.now() - (st.studyAt || 0) < 120000)) return;
  repSyncing = true;
  try{
    const get = id=>fetch(LICHESS + `/api/study/${id}.pgn?comments=true&variations=true&clocks=false&orientation=true`, { headers:{ Authorization:'Bearer ' + tok }, cache:'no-store' });
    const r = await get(st.study);
    // (deleted on Lichess: unlinked)
    if(r.status===404){ st.study = null; st.studyB = null; st.studyPgn = null; st.studyPgnB = null; st.unsent = []; repStudyNote = 'Your repertoire study was deleted on Lichess.'; repApplyData({}); repSave(); repStudySave(null); return; }
    if(!r.ok) return;
    const was = repPgnAll(st), pgn = await r.text();
    if(st.studyB){ const rb = await get(st.studyB);
      if(rb.status===404){ st.studyB = null; st.studyPgnB = null; repStudyNote = "Your repertoire study for Black was deleted on Lichess."; repPushLater(0); }
      else if(!rb.ok) return;
      else st.studyPgnB = await rb.text(); }
    st.studyAt = Date.now(); st.studyPgn = pgn;
    if(repPgnAll(st)!==was){ repStudyDiff(was, repPgnAll(st)); repApplyData(repReadStudy()); repTidy(true);
      if(screen==='repertoire'){ if(rep && rep.view==='train' && rep.drill && !rep.drill.sans.length) repStart(); render(); } }
    else repTidy(true);
    repSave(); repSendAgain(); setTimeout(repRenameChapters, 0);   // (once: chapters with their colour first)
  }catch(e){} finally{ repSyncing = false; }
}
// Chapters named with their colour first (the first study): renamed through their ChapterName tag, if Lichess takes it
// that way (tried on one chapter, then the rest; tried once)
async function repRenameChapters(){
  const st = repLoad(), tok = lichessAuth && lichessAuth.studyToken; if(!st.study || !tok || st.renamed || !st.studyPgn) return;
  const H = { Authorization:'Bearer ' + tok, 'Content-Type':'application/x-www-form-urlencoded' };
  const old = []; for(const g of st.studyPgn.split(/\n\s*\n(?=\[Event )/)){ const nm = (g.match(/\[ChapterName "([^"]*)"\]/) || [])[1], u = (g.match(/\[ChapterURL "[^"]*\/([A-Za-z0-9]{8})"\]/) || [])[1];
    if(u && nm && /^(White|Black) · /.test(nm)) old.push({ id:u, name:nm.replace(/^(White|Black) · /, '') }); }
  st.renamed = true; repSave(); if(!old.length) return;
  const tag = ch=>fetch(LICHESS + `/api/study/${st.study}/${ch.id}/tags`, { method:'POST', headers:H, body:new URLSearchParams({ pgn:`[ChapterName "${ch.name.replace(/"/g, "'")}"]` }) });
  try{
    const r = await tag(old[0]);
    if(!r.ok){ repStudyNote = `Lichess didn't rename the chapters (${r.status}): delete the study and create it again to get the new names.`; render(); return; }
    const ex = await (await fetch(LICHESS + `/api/study/${st.study}/${old[0].id}.pgn`, { headers:{ Authorization:'Bearer ' + tok } })).text();
    const now = (ex.match(/\[ChapterName "([^"]*)"\]/) || [])[1];
    if(now!==old[0].name){ repStudyNote = "Lichess kept the chapters' names (the tag doesn't rename them): delete the study and create it again to get the new names."; render(); return; }
    for(const ch of old.slice(1)) await tag(ch);
    st.studyAt = 0; repSave(); repStudyNote = `Chapters renamed on Lichess (${old.length}).`; repSyncStudy(true); render();
  }catch(e){ repStudyNote = `Renaming the chapters didn't work: ${e.message}`; render(); }
}
// A line added here, into its chapter of the study: the chapter rebuilt (the repertoire as just read from Lichess, and
// your added moves) and its moves replaced there
// (opt.keep: only those of its lines; opt.newName: into a chapter of that name, made for them)
// Lichess's limit: 64 chapters in a study. Before a chapter is made (a line of a new opening, an import, a split), the
// chapters counted (the study as last read, else your chapters); full: said, with what to do
const REP_MAX_CH = 64, REP_FULL = "Your study is full: Lichess allows 64 chapters.";
// (c: the study of that colour's chapters; split by colour, each has its own 64)
function repStudyChCount(c){
  const st = repLoad(), one = !!(st.studyB && c), p = one ? repPgnOf(c) : st.studyPgn;
  if(p) return repChParts(p).length;
  return (one ? [c] : ['w', 'b']).reduce((t, x)=>t + (REPERTOIRE[x] ? REPERTOIRE[x].ch.length : 0), 0);
}
// (one chapter at a time, in turn: two at once could each make it. What Lichess doesn't have yet (unsent, kept on this
// device): noted before it's sent, off once it's there; Lichess not reached, or the page closed meanwhile: sent again
// after the next reading of your study, repSendAgain)
let repPushQ = Promise.resolve(), repPushN = 0;
function repPushChapter(c, chIdx, opt = {}){
  repPushN++; const p = repPushQ.then(()=>repPushChapter1(c, chIdx, opt)).finally(()=>{ repPushN--; });
  repPushQ = p.catch(()=>{}); return p;
}
function repUnsent(c, names, drop){   // (drop: a chapter to delete there once empty)
  const st = repLoad(); if(!st.study) return; st.unsent = st.unsent || [];
  if(!drop) for(const x of st.unsent) if(x.c===c && names.includes(x.name)) delete x.drop;   // (a line in it again: sent, not deleted)
  for(const name of names) if(name && !st.unsent.some(x=>x.c===c && x.name===name)) st.unsent.push(drop ? { c, name, drop:1 } : { c, name });
  repSave();
}
const repSent = (c, name)=>{ const st = repLoad(); if(st.unsent) st.unsent = st.unsent.filter(x=>!(x.c===c && x.name===name)); };
let repSendT = 0, repSendFails = 0;   // (refused or not reached: twice as long before each new try, up to 13 minutes)
function repSendAgain(){
  const st = repLoad(); if(repSendT || !(st.unsent || []).length || !st.study) return;
  repSendT = setTimeout(async()=>{ repSendT = 0; if(repPushN || repResetting || repRoomBusy) return repSendAgain();   // (what's being sent first)
    const n0 = (repLoad().unsent || []).length;
    for(const x of (repLoad().unsent || []).slice()){
      const S = repLoad(), app = S.newCh.some(y=>y.c===x.c && y.name===x.name), used = S.lines.some(l=>l.c===x.c && l.ch===x.name);
      if(!x.drop && repStudyChCount(x.c) >= REP_MAX_CH && !repChThere(repPgnOf(x.c), x.c, x.name)) continue;   // (the study full: once there's room)
      // (gone already, or one of your own: nothing to delete)
      if(!(REPERTOIRE[x.c] && REPERTOIRE[x.c].ch.includes(x.name)) || x.drop && !app && !used){ repSent(x.c, x.name); repSave(); continue; }
      if(app && repChOnlyShared(x.c, x.name)) await repDropEmptyChapter(x.c, x.name);
      else if(!await repPushChapter(x.c, x.name)){ repSendFails++; return; }   // (still not reached: after the next reading)
      repSendFails = 0; }
    const n1 = (repLoad().unsent || []).length; if(n1 && n1 < n0) repSendAgain();   // (some gone through: the rest too)
  }, 3000 * 2 ** Math.min(repSendFails, 8));
}
async function repPushChapter1(c, chIdx, opt){
  if(repResetting) await repResetting;   // (your study being emptied: what you add goes in after)
  const st = repLoad(), tok = lichessAuth && lichessAuth.studyToken; if(!st.study || !tok) return false;
  const nm0 = chIdx; if(!nm0) return false;   // (always by its name: reading your study again meanwhile changes the chapters' order, and another one, yours, would be rewritten)
  const H = { Authorization:'Bearer ' + tok }, name = opt.newName || nm0, shown = name.split(': ').join(' · '), sid = repSid(c); let ok = false;
  if(!opt.newName && !opt.keep) repUnsent(c, [nm0]);
  try{
    for(let i = 0; i < 150 && repSyncing; i++) await new Promise(r=>setTimeout(r, 100));   // (a reading under way began before the last chapter sent: read again after it)
    await repSyncStudy(true);
    chIdx = REPERTOIRE[c].ch.indexOf(nm0); if(chIdx < 0) return false;
    const ex = repPgnOf(c) || await (await fetch(LICHESS + `/api/study/${sid}.pgn`, { headers:H, cache:'no-store' })).text();
    const there = opt.newName ? null : repChThere(ex, c, name), fromPos = !!there && /\[SetUp "1"\]/.test(there.g); let chId = there && there.id || null;
    // (a chapter from a position (your study's Sicilian after 1. e4): made again from the start, with the whole line, then
    // the old one deleted; its moves aren't replaced in place)
    const old = fromPos ? chId : null; if(old) chId = null;
    // (not there, and no line in it (a depth's chapter whose moves are all in others): nothing to make, an empty chapter)
    if(!chId && !old && !opt.newName && !opt.keep && repChOnlyShared(c, nm0)){ repSent(c, nm0); repSave(); return true; }
    if(!chId && !old && repStudyChCount(c) >= REP_MAX_CH){ repStudyNote = REP_FULL; repRoomOpen = true; if(screen==='repertoire') render(); return false; }   // (a new chapter, the study full: room to make)
    const pgn = repChapterPgn(c, chIdx, opt.keep);
    if(chId && !opt.keep && !(((pgnRead(pgn)[0] || {}).root || { kids:[] }).kids.length)){   // (every line of it taken out: the chapter too)
      const d = await fetch(LICHESS + `/api/study/${sid}/${chId}`, { method:'DELETE', headers:H }); if(d.ok){ repSent(c, nm0); repForgetChapter(c, nm0, chId); repSyncStudy(true); } return d.ok; }
    let r = chId ? await fetch(LICHESS + `/api/study/${sid}/${chId}/moves`, { method:'POST', headers:Object.assign({ 'Content-Type':'application/x-www-form-urlencoded' }, H), body:new URLSearchParams({ pgn }) })
      : await fetch(LICHESS + `/api/study/${sid}/import-pgn`, { method:'POST', headers:Object.assign({ 'Content-Type':'application/x-www-form-urlencoded' }, H), body:new URLSearchParams({ pgn, name:shown, orientation:c==='w' ? 'white' : 'black', variant:'standard' }) });
    if(chId && r.status===400){   // (the chapter gone meanwhile, deleted on Lichess or by a reset: a new one)
      st.studyPgn = null; if(st.studyB) st.studyPgnB = null;
      r = await fetch(LICHESS + `/api/study/${sid}/import-pgn`, { method:'POST', headers:Object.assign({ 'Content-Type':'application/x-www-form-urlencoded' }, H), body:new URLSearchParams({ pgn, name:shown, orientation:c==='w' ? 'white' : 'black', variant:'standard' }) }); }
    repStudyNote = r.ok ? '' : `Not updated in your Lichess study: ${r.status} ${(await r.text()).slice(0, 300)}`;
    if(r.ok && (st.blank || []).includes(sid)){ st.blank = st.blank.filter(x=>x!==sid); await repDropBlank(sid, H); }   // (after a reset: the empty chapter kept for Lichess, gone now)
    if(r.ok && old) await fetch(LICHESS + `/api/study/${sid}/${old}`, { method:'DELETE', headers:H });
    if(r.ok || r.status >= 400 && r.status < 500 && ![401, 403, 408, 429].includes(r.status)) if(opt.keep || !REPERTOIRE[c].ch.includes(nm0) || repChapterPgn(c, REPERTOIRE[c].ch.indexOf(nm0))===pgn) repSent(c, nm0);   // (changed meanwhile: still to send)
      // (there, or refused for good (said): not again)
    ok = r.ok; st.studyAt = 0; repSave(); if(r.ok && !opt.quiet) repSyncStudy(true);
  }catch(e){ repStudyNote = `Not updated in your Lichess study: ${e.message}`; }
  if(screen==='repertoire') render();
  return ok;
}
// (a chapter in a study's text: by its name and its side: White and Black can each have a "Queen's Pawn Game")
const repChThere = (pgn, c, name)=>repChParts(pgn).find(p=>p.id && p.col===c && (repPartName(p)===name || p.shown===name));
// (a chapter deleted on Lichess: out of the study as last read too)
function repForgetChapter(c, name, id){
  const st = repLoad(), f = c==='b' && st.studyB ? 'studyPgnB' : 'studyPgn';
  if(id) st[f] = (st[f] || '').split(/\n\s*\n(?=\[Event )/).filter(g=>!g.includes('/' + id + '"')).join('\n\n');
  st.newCh = st.newCh.filter(x=>!(x.c===c && x.name===name) || st.lines.some(l=>l.c===c && l.ch===name));
  repApplyData(repReadStudy()); st.studyAt = 0; repSave();
}
// ---- Room in your study. Lichess allows 64 chapters a study: from 60, and when a line or an import needs one more,
// the ways to make room that help, to pick from: Black's chapters moved to a study of their own (White's stay in
// yours: its link and your edits kept), or an opening's chapters merged into one (the fewest merges that leave 10
// free; your lines, comments and arrows all kept). Then what didn't fit goes in.
const REP_ROOM_AT = 60, REP_ROOM_FREE = 10;
let repRoomOpen = false, repRoomBusy = '';
// (the study a colour's chapters are in, as last read; both together)
function repSid(c){ const st = repLoad(); return c==='b' && st.studyB ? st.studyB : st.study; }
function repPgnOf(c){ const st = repLoad(); return (c==='b' && st.studyB ? st.studyPgnB : st.studyPgn) || ''; }
function repPgnAll(st){ return [st.studyPgn, st.studyB ? st.studyPgnB : ''].filter(Boolean).join('\n\n'); }
// (a study's chapters: their PGN, id, name as shown on Lichess, colour)
function repChParts(pgn){
  return (pgn || '').split(/\n\s*\n(?=\[Event )/).filter(g=>/\[Event /.test(g)).map(g=>({ g, id:(g.match(/\[ChapterURL "[^"]*\/([A-Za-z0-9]{8})"\]/) || [])[1],
    shown:(g.match(/\[ChapterName "([^"]*)"\]/) || [])[1] || '', col:/\[Orientation "black"\]/i.test(g) ? 'b' : 'w' }));
}
const repPartName = p=>p.shown.replace(/^(White|Black) · /, '').replace(' · ', ': ');   // (as the repertoire names it)
const repPartPgn = g=>{ const hs = (g.match(/^\[(FEN|SetUp) "[^"]*"\]$/gm) || []).join('\n'), body = g.replace(/^\[.*\]\s*$/gm, '').trim(); return (hs ? hs + '\n\n' : '') + body; };
function repRoomPlan(){
  const st = repLoad(); if(!st.study || !st.studyPgn) return null;
  const parts = { w:repChParts(st.studyPgn).filter(p=>p.col==='w'), b:repChParts(repPgnOf('b')).filter(p=>p.col==='b') };
  const studies = st.studyB ? [{ c:'w', cs:['w'], n:repStudyChCount('w') }, { c:'b', cs:['b'], n:repStudyChCount('b') }] : [{ c:null, cs:['w', 'b'], n:repStudyChCount() }];
  const left = !!st.studyB && repChParts(st.studyPgn).some(p=>p.col==='b');   // (a split not finished)
  const full = studies.filter(x=>x.n >= REP_ROOM_AT);
  if(!full.length && !left) return null;
  const split = !st.studyB && parts.w.length && parts.b.length && Math.max(parts.w.length, parts.b.length) <= REP_MAX_CH - REP_ROOM_FREE ? { w:parts.w.length, b:parts.b.length } : null;
  const merge = [];
  for(const x of full){
    let need = x.n - (REP_MAX_CH - REP_ROOM_FREE); const gs = [];
    for(const c of x.cs){ const by = new Map();
      for(const p of parts[c]){ if(!p.id || /\[SetUp "1"\]/.test(p.g)) continue; const fam = repPartName(p).split(': ')[0]; if(!by.has(fam)) by.set(fam, []); by.get(fam).push(p); }
      for(const [fam, ps] of by) if(ps.length > 1) gs.push({ c, fam, ps }); }
    gs.sort((a, b)=>b.ps.length - a.ps.length);
    for(const g of gs){ if(need <= 0) break; merge.push(g); need -= g.ps.length - 1; }
  }
  return { full, split, merge, left, freed:merge.reduce((t, g)=>t + g.ps.length - 1, 0) };
}
function repRoomHtml(modal){
  const pl = lichessAuth && lichessAuth.studyToken ? repRoomPlan() : null;
  if(!pl && !(modal && repRoomBusy)) return '';
  if(repRoomBusy) return `<div class="rep-room"><p class="rep-sub">${escHtml(repRoomBusy)}</p></div>`;
  const st = repLoad(), head = modal ? 'Your study is full: Lichess allows 64 chapters. Make room, and what you added goes in.'
    : pl.full.map(x=>`<span>${x.c ? (x.c==='w' ? "White's" : "Black's") + ' study' : 'Your study'} has ${x.n} of the 64 chapters Lichess allows.</span>`).join(' ') || "<span>Some of Black's chapters are still in White's study.</span>";
  const opt = (k, label, sub)=>`<div class="rep-room-opt"><button class="btn${k==='close' ? ' secondary' : ''}" data-room="${k}">${label}</button>${sub ? `<span class="rep-sub">${sub}</span>` : ''}</div>`;
  const opts = (pl.left ? opt('split', 'Finish the split', "Some of Black's chapters are still in White's study.") : '')
    + (pl.split ? opt('split', 'Split by colour', `White's ${pl.split.w} chapters stay in this study, Black's ${pl.split.b} move to a new one.`) : '')
    + (pl.merge.length ? opt('merge', 'Merge chapters', `${pl.merge.map(g=>`${escHtml(g.fam)} (${g.ps.length})`).join(', ')}: one chapter per opening, ${pl.freed} ${pl.freed > 1 ? 'chapters' : 'chapter'} freed.`) : '');
  return `<div class="rep-room"><p class="rep-sub">${head}${pl.full.length && !pl.split && !pl.merge.length && !pl.left ? ' <span>Delete chapters on Lichess to make room.</span>' : ''}</p>${opts}${modal ? opt('close', 'Not now', '') : ''}</div>`;
}
function repRoomModal(){
  if(!repRoomOpen || !(repRoomBusy || repRoomPlan())){ repRoomOpen = false; return; }
  const app = document.getElementById('app'), div = document.createElement('div');
  div.className = 'modal-backdrop';
  div.innerHTML = `<div class="modal-backdrop-inner"><div class="modal-box" role="dialog" aria-label="Make room"><h3>Make room</h3>${repRoomHtml(true)}</div></div>`;
  app.appendChild(div);
}
document.addEventListener('click', e=>{
  const b = e.target.closest && e.target.closest('[data-room]'); if(!b) return;
  if(b.dataset.room==='close'){ repRoomOpen = false; render(); return; }
  repMakeRoom(b.dataset.room);
});
async function repSyncNow(){
  for(let i = 0; i < 150 && repSyncing; i++) await new Promise(r=>setTimeout(r, 100));   // (a sync under way: after it)
  repLoad().studyAt = 0; await repSyncStudy(true);
}
async function repMakeRoom(k){
  if(repRoomBusy || !lichessAuth || !lichessAuth.studyToken) return;
  const st = repLoad(), say = t=>{ repRoomBusy = t; if(screen==='repertoire') render(); };
  say('Making room…');
  await repSyncNow();
  const pl = repRoomPlan(); if(!pl){ repRoomBusy = ''; repRoomOpen = false; render(); return; }
  let ok = false;
  try{ ok = k==='merge' ? await repMergeChapters(pl.merge, say) : await repSplitStudy(say); }
  catch(e){ repStudyNote = `Couldn't make room: ${e.message}`; }
  await repSyncNow();
  repSave(); repGames = null; repDataVer++; for(const c of ['w', 'b']){ delete repIdx[c]; delete repChunkIdx[c]; }   // (the lines read again with them)
  if(ok){ say('Adding what didn’t fit…'); await repPushMissing(); }
  repRoomBusy = ''; repRoomOpen = false; render();
}
// (lines of yours in no chapter of your study yet: their chapters made)
async function repPushMissing(){
  for(const c of ['w', 'b']){ if(!REPERTOIRE[c]) continue;
    const have = new Set(repChParts(repPgnOf(c)).filter(p=>p.col===c).map(repPartName));
    for(const name of [...new Set(repChunks(c, true).map(x=>x.ch))]) if(name && !have.has(name) && REPERTOIRE[c].ch.includes(name)) await repPushChapter(c, name, { quiet:true }); }
  await repSyncNow();
}
// Split: a study for Black ("ChessStrategy.org · Black"), each of Black's chapters copied there, then deleted from
// yours, one at a time (stopped half way: both read, the same moves once; the rest moved next time)
async function repSplitStudy(say){
  const st = repLoad(), H = { Authorization:'Bearer ' + lichessAuth.studyToken }, F = Object.assign({ 'Content-Type':'application/x-www-form-urlencoded' }, H);
  if(!st.studyB){ const id = await repNewStudy('ChessStrategy.org · Black', H); st.studyB = id; st.studyPgnB = ''; repSave(); repPushLater(0); stat('rep', { a:'study' }); }
  const rb = await fetch(LICHESS + `/api/study/${st.studyB}.pgn?orientation=true`, { headers:H }); if(!rb.ok) throw new Error(`reading Black's study: ${rb.status}`);
  const have = new Set(repChParts(await rb.text()).map(p=>p.shown)), move = repChParts(st.studyPgn).filter(p=>p.col==='b' && p.id);
  for(let i = 0; i < move.length; i++){ const p = move[i];
    say(`Moving Black's chapters… ${i + 1} of ${move.length}`);
    if(!have.has(p.shown)){ const r = await fetch(LICHESS + `/api/study/${st.studyB}/import-pgn`, { method:'POST', headers:F, body:new URLSearchParams({ pgn:repPartPgn(p.g), name:p.shown, orientation:'black', variant:'standard' }) });
      if(!r.ok) throw new Error(`${p.shown}: ${r.status} ${(await r.text()).slice(0, 160)}`); }
    const d = await fetch(LICHESS + `/api/study/${st.study}/${p.id}`, { method:'DELETE', headers:H }); if(!d.ok) throw new Error(`${p.shown}: ${d.status}`);
  }
  await repDropBlank(st.studyB, H);
  repStudyNote = `Black's ${move.length} ${move.length > 1 ? 'chapters' : 'chapter'} moved to a study of their own.`;
  return true;
}
// Merge: an opening's chapters into its first one (its place kept: the order your moves come in stays), named after the
// opening; the others deleted
async function repMergeChapters(groups, say){
  const st = repLoad(), H = { Authorization:'Bearer ' + lichessAuth.studyToken }, F = Object.assign({ 'Content-Type':'application/x-www-form-urlencoded' }, H);
  let freed = 0, n = 0;
  for(const g of groups){
    say(`Merging chapters… ${++n} of ${groups.length}`);
    const sid = repSid(g.c), now = repChParts(repPgnOf(g.c)), ps = g.ps.map(p=>now.find(x=>x.id===p.id)).filter(Boolean);
    if(ps.length < 2) continue;
    const roots = ps.map(p=>(pgnRead(p.g)[0] || {}).root).filter(Boolean); if(roots.length!==ps.length) continue;
    const pgn = pgnWrite(repTreeJoin(roots)), first = ps[0], shown = g.fam;
    let r = await fetch(LICHESS + `/api/study/${sid}/${first.id}/moves`, { method:'POST', headers:F, body:new URLSearchParams({ pgn }) });
    if(!r.ok) throw new Error(`${g.fam}: ${r.status} ${(await r.text()).slice(0, 160)}`);
    for(const p of ps.slice(1)){ const d = await fetch(LICHESS + `/api/study/${sid}/${p.id}`, { method:'DELETE', headers:H }); if(d.ok) freed++; }
    if(first.shown!==shown){   // (its name: through its ChapterName tag; if Lichess keeps the old one, a new chapter with the name instead)
      await fetch(LICHESS + `/api/study/${sid}/${first.id}/tags`, { method:'POST', headers:F, body:new URLSearchParams({ pgn:`[ChapterName "${shown.replace(/"/g, "'")}"]` }) }).catch(()=>null);
      const ex = await (await fetch(LICHESS + `/api/study/${sid}/${first.id}.pgn`, { headers:H })).text();
      if((ex.match(/\[ChapterName "([^"]*)"\]/) || [])[1]!==shown){
        const im = await fetch(LICHESS + `/api/study/${sid}/import-pgn`, { method:'POST', headers:F, body:new URLSearchParams({ pgn, name:shown, orientation:g.c==='b' ? 'black' : 'white', variant:'standard' }) });
        if(im.ok) await fetch(LICHESS + `/api/study/${sid}/${first.id}`, { method:'DELETE', headers:H }); } }
    const old = ps.map(repPartName), app = old.every(n=>st.newCh.some(x=>x.c===g.c && x.name===n));
    for(const x of st.lines) if(x.c===g.c && old.includes(x.ch)) x.ch = g.fam;
    st.newCh = st.newCh.filter(x=>!(x.c===g.c && (x.name===g.fam || old.includes(x.name)))); if(app) st.newCh.push({ c:g.c, name:g.fam, m:1 });   // (m: merged, never split again by itself; one of your own among them: yours)
    repSave();
    st.studyAt = 0; await repSyncNow();
  }
  repStudyNote = `${freed} ${freed > 1 ? 'chapters' : 'chapter'} freed: each opening in one chapter.`;
  return freed > 0;
}
// (chapters' trees as one: the same move from the same position once, comments joined, in the chapters' order)
function repTreeJoin(roots){
  const out = { fen:roots[0].fen, kids:[], com:'' };
  const join = (a, b)=>{ b = (b || '').trim(); return !b || a.includes(b) ? a : (a ? a + ' ' : '') + b; };
  const graft = (d, s)=>{ d.com = join(d.com, s.com); if(s.good) d.good = true; if(s.glyph && !d.glyph) d.glyph = s.glyph; if(s.nags) d.nags = [...new Set([...(d.nags || []), ...s.nags])];
    for(const v of s.kids){ let x = d.kids.find(k=>k.san===v.san); if(!x){ x = { san:v.san, fen:v.fen, kids:[], com:'' }; d.kids.push(x); } graft(x, v); } };
  roots.forEach(r=>graft(out, r)); return out;
}
// (a tree as PGN movetext: the first move main, the others variations)
function pgnWrite(root){
  const cm = n=>n.com ? ` {${n.com.replace(/[{}]/g, '')}}` : '', mv = n=>n.san + (n.glyph || (n.good ? '!' : '')) + (n.nags || []).filter(x=>!(n.glyph && (x==='$1' || x==='$3'))).map(x=>' ' + x).join('') + cm(n);
  const num = (fen, force)=>{ const f = fen.split(' '); return f[1]==='w' ? f[5] + '. ' : force ? f[5] + '... ' : ''; };
  const out = root.com ? [`{${root.com.replace(/[{}]/g, '')}}`] : [];
  const line = (fen, kids, force)=>{ if(!kids.length) return; const [m, ...alts] = kids;
    out.push(num(fen, force) + mv(m));
    for(const a of alts){ out.push('(' + num(fen, true) + mv(a)); line(a.fen, a.kids, true); out.push(')'); }
    line(m.fen, m.kids, alts.length > 0 || !!m.com || !!(m.nags && m.nags.length)); };
  line(root.fen, root.kids, !!root.com);
  return out.join(' ') + ' *';
}
// Review: your lines chapter by chapter, each proposal under the line it branches from (open it to look at it, add it
// or skip it); then where your games left your line; then what you added (to copy into your Lichess study)
// (a chapter shown under its opening: one of your study's named without it ("Chapter 20", "My Scotch") goes in its
// opening's card, by its line's opening; one with no name of its own (Lichess's "Chapter 20", "Imported chapter") takes its
// variation's name, beside the opening's own chapter of that name (one heading))
const REP_CH_GENERIC = /^(chapter \d+|chapter|imported chapter|chapitre \d+)$/i;
const repShownMemo = new Map();
function repShownCh(x){
  if(!x.ch || x.ch.includes(': ')) return x.ch;
  const mk = x.ch + '|' + x.key; if(repShownMemo.has(mk)) return repShownMemo.get(mk);
  const v = repShownCh1(x); repShownMemo.set(mk, v); return v;
}
function repShownCh1(x){
  const op = openingOf(x.sans); if(!op) return x.ch;
  const fam = op.split(': ')[0];
  return REP_CH_GENERIC.test(x.ch.trim()) ? (repGroupNames([x.sans])[0] || fam + ': Other lines') : fam + ': ' + x.ch;   // (the variation as an opening's chapters are named)
}
// (the variation a line of an opening picked shows under: one level under the opening's name ("Double Spanish" in the Four
// Knights' Spanish Variation), whatever its depth and its chapter; a variation with one line only in the opening's
// deepest set, or a line no variation names: '', right under the first moves)
function repVarLabel(s, sans){
  const lv = n=>{ const i = n.indexOf(': '); return [i < 0 ? n : n.slice(0, i)].concat(i < 0 ? [] : n.slice(i + 2).split(', ')); }, own = lv(s.name || '');
  const lab = (n)=>{ if(!n) return ''; const l = lv(n); if(l[0]!==own[0]) return l.slice(0, 2).join(', '); let i = 0; while(i < own.length && l[i]===own[i]) i++; return l[i] || ''; };
  if(!s.labs || s.labs.v!==repStarters){ const pre = repStarters && repStarters[s.k], P = pre && repPre(pre), ls = P ? P.ls.map(l=>l[0].split(' ')) : []; s.tn = repTransNames(ls.length ? ls : [sans]);
    const n = new Map(); for(const l of ls){ const x = lab(s.tn(l)); n.set(x, (n.get(x) || 0) + 1); } s.labs = { v:repStarters, n }; }
  const x = lab(s.tn(sans)), n = s.labs.n; return x && (!n.size || !n.has(x) || n.get(x) > 1) ? x : '';
}
function renderRepReview(){
  // (a game proposal skipped: in Import › Games only; a study's example skipped: here, greyed)
  const app = document.getElementById('app'), gs = repGameStats(), st = repLoad(), gaps = repGamesInImport ? [] : repOffers().filter(x=>!x.skipped || x.kind==='var'); repViewLines = [];   // (the beta: your games' proposals in Import › Games only)
  const groups = [];   // { c, ch, rows:[{ chunk, props:[] }] }
  const where = {};    // gap id -> row
  for(const c of repColours()){
    // (the beta: each opening picked, its first moves then its lines by variation; your study's own lines, by chapter)
    const SU = BETA ? repSetups(c) : null;
    if(SU) for(const s of SU.all) groups.push({ c, ch:s.shown || s.name || openingOf(s.sans) || 'Openings', s, first:true, rows:[{ ch:{ c, key:s.sans.join(' '), sans:s.sans, start:0, ch:([...SU.of].find(([, h])=>h.s===s)[0] || {}).ch }, props:[], keys:new Set() }] });
    for(const ch of repChunks(c)){
      const h = SU && SU.of.get(ch), lab = h ? repVarLabel(h.s, ch.sans) : null, fam0 = h ? (h.s.shown || h.s.name || '').split(': ')[0] : '', dch = h ? (lab ? fam0 + ': ' + lab : groups.find(x=>x.s===h.s).ch) : repShownCh(ch);
      if(h){ let gr = groups.find(x=>lab ? x.c===c && !x.first && x.ch===dch && (!x.s || x.s===h.s) : x.s===h.s && x.first); if(!gr) groups.push(gr = { c, ch:dch, s:h.s, rows:[] }); gr.s = h.s;   // (a variation of your study's too: one heading)
        gr.rows.push({ ch, props:[], keys:new Set(), grey:h.n }); continue; }
      let gr = groups.find(x=>x.c===c && !x.first && x.ch===dch); if(!gr) groups.push(gr = { c, ch:dch, rows:[] });
      const row = { ch, props:[], keys:new Set(), grey:BETA ? Math.max(0, ch.start - (ch.start ? 1 : 0)) : 0 }; gr.rows.push(row);
      const g = repGame(); ch.sans.forEach((m, i)=>{ if(i >= Math.max(0, ch.start - 1)) row.keys.add(repKey(g.fen())); g.move(m); });
    }
  }
  const rows = groups.flatMap(gr=>gr.rows);
  for(const x of gaps){ const pl = repPropPlace(x), want = REPERTOIRE[x.c].ch[pl.i];   // (in its chapter's tree, as its header says)
    if(pl.i < 0 && pl.name){   // (a new opening: under its own name, after your chapters of its colour)
      let gr = groups.find(g=>g.c===x.c && g.ch===pl.name); if(!gr){ const at = groups.map(g=>g.c).lastIndexOf(x.c); groups.splice(at + 1, 0, gr = { c:x.c, ch:pl.name, rows:[{ ch:{ sans:[] }, props:[], keys:new Set() }], fresh:true }); }
      gr.rows[0].props.push(x); where[x.id] = gr.rows[0]; continue; }
    const row = rows.find(r=>r.ch.c===x.c && r.ch.ch===want && r.keys.has(x.k)) || rows.find(r=>r.ch.c===x.c && r.keys.has(x.k)); if(row){ row.props.push(x); where[x.id] = row; } }
  // (each opening's Other lines after its named variations, whenever added)
  const fam = g=>g.c + '|' + String(g.ch || '').split(': ')[0], firstAt = new Map(); const at0 = new Map(); groups.forEach((g, i)=>{ at0.set(g, i); if(!firstAt.has(fam(g))) firstAt.set(fam(g), i); });
  const SO = [...new Set(groups.map(g=>g.s).filter(Boolean))];   // (an opening with several first ways: each followed by its own lines)
  groups.sort((a, b)=>firstAt.get(fam(a)) - firstAt.get(fam(b)) || (a.s && b.s ? (a.s===b.s ? !!b.first - !!a.first : SO.indexOf(a.s) - SO.indexOf(b.s)) : 0) || /: Other lines$/.test(a.ch || '') - /: Other lines$/.test(b.ch || '') || at0.get(a) - at0.get(b));
  const loose = gaps.filter(x=>!where[x.id]);
  // (their move only: the line is searched once you open it)
  const propRow = (x, full)=>{   // (full: its moves from the start, under a new opening's name)
    return `<button class="rep-prop-row${x.skipped ? ' rep-skipped' : ''}" data-rline="${escHtml(x.id)}"><span class="rep-plus">+</span><span class="rep-pm">${repMoveHtml(x.sans, full ? 0 : x.sans.length - 1)}</span> ${x.skipped ? '' : `<span class="rep-meta">${repPropMeta(x)}</span>`}</button>`; };
  const cs0 = rep.c==='both' ? ['w', 'b'] : [rep.c];
  app.innerHTML = `
    <div class="title-row">
      <button class="icon-btn back keep" id="repBack" aria-label="Back">${BACK_ARROW}</button>
      <h1>Repertoire</h1><button class="title-chip" id="repImport">Import</button>
    </div>
    <!-- (how many lines, and the colour: as on Opening trainer, the screen before) -->
      ${(()=>{ const n = gaps.filter(x=>!x.skipped).length, left = repGamesInImport ? 0 : repChkLeft(), cs = rep.c==='both' ? ['w', 'b'] : [rep.c];   // (the beta: what your games bring, and its checking, in Import › Games)
        // (its size first, chapters and lines, to see a reorganization coming; then what's to examine)
        const all = c=>BETA ? repFromSetups(c) : repChunks(c), lines = cs.reduce((n, c)=>n + all(c).length, 0), chs = groups.length;   // (the chapters with lines in them)
        const skipped = lines - cs.reduce((n, c)=>n + repDrillChunks(c).length, 0);   // (out of the drills)
        const size = `${chs} ${chs===1 ? 'chapter' : 'chapters'} · ${lines} ${lines===1 ? 'line' : 'lines'}${skipped > 0 ? ` · ${skipped} skipped` : ''}`;
        return `<div class="posbar rep-pb"><div class="pos-title">${left && !n && !lines ? 'Looking at your games…' : size + (n ? ` · ${n} to examine` : '')}${left ? ` <span class="rep-checking">· checking ${left} more</span>` : ''}</div>${repColourSel()}</div>`; })()}
    <div class="rep-review">
      ${!myGames.length && !repGamesInImport ? `<p class="rep-sub">Connect your Lichess or Chess.com account: your games are compared with your repertoire.</p>${connectNeeded() ? `<div class="actions-row rep-im-go"><button class="btn" data-rep-connect>Connect</button></div>` : ''}` : ''}
      ${!repChunks('w').length && !repChunks('b').length && !repBuilds.length ? `<div class="rep-empty"><p class="rep-sub">Your repertoire is empty. Start again with the wizard, or add openings one by one from Import.</p>
        <div class="actions-row"><button class="btn" id="repEmptyWiz">Start again</button><button class="btn secondary" id="repEmptyIm">Import</button></div></div>` : ''}
      ${(()=>{ const parts = groups.map((gr, gi)=>{ const sp = t=>{ const i = t.indexOf(': '); return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i + 2)]; };
        const prev = groups[gi - 1], [study, chap] = sp(gr.ch), newC = !prev || prev.c!==gr.c, newS = newC || sp(prev.ch)[0]!==study;
        // (the colour, then the study, then each chapter: each said once)
        return `${newC ? `<h2 class="rep-hc">${gr.c==='w' ? 'White' : 'Black'}</h2>` : ''}${newS ? `<h3 class="rep-hs">${escHtml(study)}</h3>` : ''}${chap ? `<h4 class="rep-hch">${escHtml(chap)}</h4>` : ''}
        <div class="rep-lines">${gr.fresh ? gr.rows[0].props.map(x=>propRow(x, true)).join('') : repTreeHtml(gr, st, propRow)}</div>`; }).join('\u0001').split('\u0001');
        // (an opening being added: where it'll sit, at the end of its colour, its name and "Adding its common lines…")
        const adding = c=>repBuilds.filter(b=>b.c===c && cs0.includes(c)).map((b, i)=>`<h3 class="rep-hs">${escHtml(b.name.split(' · ')[0])}</h3><div class="rep-adding">${repBuilds[0]===b ? repProgHtml(b.prog, 'Adding its common lines…') : '<p class="rep-sub">Its common lines next.</p>'}</div>`).join('');
        let out = ''; for(const c of ['w', 'b']){ const mine = groups.map((g, i)=>g.c===c ? parts[i] : '').join(''), add = adding(c);
          out += mine + (add ? (mine ? '' : `<h2 class="rep-hc">${c==='w' ? 'White' : 'Black'}</h2>`) + add : ''); }
        return out; })()}
      ${loose.length ? `<h2>Other</h2><div class="rep-lines">${loose.map(propRow).join('')}</div>` : ''}
      ${repRoomHtml(false)}
      ${(()=>{   // (the beta: Reset left, the study right, the Lichess logo; a note only when it says something (an error, a wait))
        if(!BETA) return '';
        const reset = `<button class="btn danger" id="repReset">${rep.resetAsk ? 'Confirm' : 'Reset'}</button>`;
        const tok = lichessAuth && lichessAuth.studyToken, open = (id, t)=>`<a class="btn secondary lichess-btn" href="${LICHESS}/study/${escHtml(id)}" target="_blank" rel="noopener">${LICHESS_LOGO} ${t}</a>`;
        const study = st.study && tok ? (st.studyB ? open(st.study, 'White study') + open(st.studyB, 'Black study') : open(st.study, 'Open study')) : `<button class="btn secondary lichess-btn" id="repStudy"${repMaking ? ' disabled' : ''}>${LICHESS_LOGO} ${st.study ? 'Open study' : 'Create study'}</button>`;
        if(!repChunks('w').length && !repChunks('b').length) return '';   // (empty: Start again above; no study to open or make)
        return `${repStudyNote ? `<p class="rep-sub rep-study-note">${escHtml(repStudyNote)}</p>` : ''}<div class="rep-foot">${reset}<span class="rep-room-links">${study}</span></div>`; })()}
      ${!BETA && lichessAuth ? `<div class="rep-added"><span class="rep-sub">${repStudyNote ? escHtml(repStudyNote) : st.study && !lichessAuth.studyToken ? 'Allow studies to keep your repertoire study in sync' : st.study ? 'Your repertoire study synced on Lichess' : 'Your repertoire as a study in your Lichess account'}</span>${st.study && lichessAuth.studyToken ? (st.studyB ? `<span class="rep-room-links"><a class="btn secondary" href="${LICHESS}/study/${escHtml(st.study)}" target="_blank" rel="noopener">White</a><a class="btn secondary" href="${LICHESS}/study/${escHtml(st.studyB)}" target="_blank" rel="noopener">Black</a></span>` : `<a class="btn secondary" href="${LICHESS}/study/${escHtml(st.study)}" target="_blank" rel="noopener" data-no-i18n>${L({ en:'Open', fr:'Ouvrir', de:'Öffnen', es:'Abrir', it:'Apri' })}</a>`) : `<button class="btn secondary" id="repStudy">${lichessAuth.studyToken ? 'Create study' : 'Allow studies'}</button>`}</div>` : ''}
    </div>`;
  // (each opening a card: its name, then its chapters, a hairline between them; one being added too)
  { const R = app.querySelector('.rep-review'); let op = null, ch = null;
    if(R) for(const el of [...R.children]){
      if(el.tagName==='H2'){ op = ch = null; continue; }
      if(el.tagName==='H3' && el.classList.contains('rep-hs')){ op = document.createElement('div'); op.className = 'card rep-op'; R.insertBefore(op, el); op.appendChild(el); ch = null; continue; }
      if(!op) continue;
      if(el.tagName==='H4' && el.classList.contains('rep-hch')){ ch = document.createElement('div'); ch.className = 'rep-ch'; op.appendChild(ch); ch.appendChild(el); continue; }
      if(el.classList.contains('rep-foot') || el.classList.contains('rep-study-note') || el.classList.contains('rep-empty')){ op = ch = null; continue; }
      (ch || op).appendChild(el); } }
  const on = (id, f)=>{ const el = document.getElementById(id); if(el) el.onclick = f; };
  on('repBack', ()=>{ rep.resetAsk = false; if(!repChunks('w').length && !repChunks('b').length){ screen = 'home'; render(); return; } rep.view = 'train'; render(); });   // (nothing to drill yet: home)
  on('repImport', ()=>{ rep.view = 'import'; rep.im = rep.im || { path:[], q:'' }; render(); window.scrollTo(0, 0); });
  on('repEmptyIm', ()=>{ rep.view = 'import'; rep.im = { path:[], q:'', src:'open' }; render(); window.scrollTo(0, 0); });
  on('repEmptyWiz', ()=>repReset());   // (empty: the wizard again, your study's leftover chapters emptied too)
  on('repReset', ()=>{ if(!rep.resetAsk){ rep.resetAsk = true; render(); return; } repReset(); });   // (a second tap to confirm)
  on('repStudy', ()=>{ if(!lichessAuth){ lichessLogin(!!googleAuth, 'study:read study:write'); return; } repCreateStudy(); });   // (not connected: the Lichess login, study access with it; no study access yet: asked first)
  const sel = document.getElementById('repColour'); if(sel) sel.onchange = ()=>{ rep.c = repStore.c = sel.value; repSave(); repStart(); render(); };
  app.querySelectorAll('.rep-view').forEach(b=>b.onclick = ()=>{ const v = repViewLines[+b.dataset.vline]; if(!v) return;   // (a row: one button, its line from where the row starts)
    rep.view = 'see'; rep.vw = Object.assign({}, v, { ply:v.from, auto:true }); render(); });   // (their move first: played for you)
  app.querySelectorAll('[data-rline]').forEach(b=>b.onclick = ()=>{ const x = repPropById(b.dataset.rline); if(!x) return;
    rep.view = 'line'; xpBar.shown = null;   // (the bar starts at this line's own reading)
    rep.lv = { id:x.id, ply:x.sans.length - (x.kind==='dev' || x.kind==='var' ? 1 : 0) }; render(); });   // (on the decision: after their move, before yours)
}
// Opening names: Lichess's list of named openings (scripts/openings.py writes it here), each named position by its FEN,
// read from its tree of moves the first time a name's needed
/*OPENINGS*//*END OPENINGS*/
// (by move order: a line's opening is the one its moves spell, in their order, so a transposition stays where you
// reached it: 3. d4 d6 4. Bb5 isn't the Ruy Lopez)
let openingTree = null;
function openingRoot(){
  if(openingTree) return openingTree; openingTree = { k:{} };
  const t = OPENINGS.tree; let i = 0;
  const walk = n=>{ while(i < t.length && t[i]!==')'){
    if(t[i]===' '){ i++; continue; }
    let j = i; while(j < t.length && !' ()#'.includes(t[j])) j++;
    const c = n.k[t.slice(i, j)] = { k:{} }; i = j;
    if(t[i]==='#'){ let k = ++i; while(k < t.length && t[k] >= '0' && t[k] <= '9') k++; c.name = OPENINGS.names[+t.slice(i, k)]; i = k; }
    if(t[i]==='('){ i++; walk(c); i++; } } };
  walk(openingTree); return openingTree;
}
// (a line's opening: the last name its moves reach; the name of its last move only: at, its own)
// (a line's opening: as Lichess's explorer names it, the last named position it goes through, whatever the order of
// moves (the Caro-Kann's Classical by 3. Nc3); at: the name of exactly those moves, or none)
const openingOfMemo = new Map(); let repPosNames = null;
function openingOf(sans, at){
  if(at){ let n = openingRoot(); for(const m of sans){ n = n.k[m]; if(!n) return null; } return n.name || null; }
  const key = sans.join(' '); if(openingOfMemo.has(key)) return openingOfMemo.get(key);
  let n = openingRoot(), nm = null; for(const m of sans){ n = n && n.k[m]; if(n && n.name) nm = n.name; }
  const g = repGame(); let pos = null; for(const m of sans){ if(!g.move(m)) break; const p = repNameAtPos(g.fen()); if(p) pos = p; }
  const out = pos || nm; if(openingOfMemo.size > 20000) openingOfMemo.clear(); openingOfMemo.set(key, out); return out;
}
const openingFam = n=>n ? n.split(':')[0] : '';
// (a chapter's opening family: the one its name says ("Scotch Game: …"), or else the one most of its lines reach, by
// move order)
function repChFam(c, name){
  const own = (name || '').split(': ')[0]; if(openingCatalog().root.kids.has(own)) return own;   // (named after a family: that one)
  const n = {}; for(const ch of repChunks(c, true)) if(ch.ch===name){ const f = openingFam(ch.op===undefined ? (ch.op = openingOf(ch.sans)) : ch.op); if(f) n[f] = (n[f] || 0) + 1; }
  let best = '', k = 0; for(const [f, v] of Object.entries(n)) if(v > k){ best = f; k = v; } return best;
}
// Where a proposal goes: its chapter by position (below), unless its moves, in their order, name an opening of another
// family than that chapter's (3. Nc3 after 1. e4 e5 2. Nf3 Nc6: the Three Knights, not the Scotch); then a chapter of yours in that
// opening, or that opening, a chapter to make ({ i:-1, name:'Three Knights Opening' }). (A move naming nothing: a
// sideline of the chapter's line, kept there.)
function repPropPlace(x){
  const i = repGapChIdx(x.c, x.k); if(x.kind==='var') return { i };
  const nm = openingOf(x.sans, true), fam = openingFam(nm); if(!nm) return { i };
  const names = REPERTOIRE[x.c] ? REPERTOIRE[x.c].ch : [];   // (no repertoire for that side yet: a new chapter)
  if(i >= 0 && repChFam(x.c, names[i])===fam) return { i };
  const o = names.findIndex(n=>repChFam(x.c, n)===fam); if(o >= 0) return { i:o };
  return { i:-1, name:nm };
}
// (an opening from Import's list: where its first move not in your study goes, as a proposal's; nowhere of yours: a
// chapter of that opening's name)
function repOpenPlace(x, line, firstNew){
  if(firstNew < 0) return { i:-1, name:x.name };
  const g = repGame(); line.slice(0, firstNew).forEach(m=>g.move(m));
  const pl = repPropPlace({ c:x.c, k:repKey(g.fen()), sans:line.slice(0, firstNew + 1) });
  if(pl.i >= 0) return pl;
  if(pl.name) return { i:-1, name:openingFam(openingOf(line)) || pl.name };   // (a new chapter: named after the opening family the whole line reaches, not where it starts (1. e4: King's Pawn Game))
  // (nowhere by position: the opening its moves reach by then; a chapter of yours of that name, or one it's a variation of
  // (the closest), or of its family; otherwise a chapter of that name)
  const nm = openingOf(line.slice(0, firstNew + 1)) || x.name, names = REPERTOIRE[x.c].ch, chunks = repChunks(x.c);
  let best = -1; names.forEach((n, i)=>{ if((nm===n || nm.startsWith(n + ': ') || nm.startsWith(n + ', ')) && chunks.some(ch=>ch.ch===n) && (best < 0 || n.length > names[best].length)) best = i; });
  if(best >= 0) return { i:best };
  const o = names.findIndex(n=>repChFam(x.c, n)===openingFam(nm)); if(o >= 0) return { i:o };
  return { i:-1, name:openingFam(openingOf(line)) || nm };
}
const repChName = (c, pl)=>(pl.i >= 0 ? REPERTOIRE[c].ch[pl.i] : pl.name || '').split(': ').join(' · ');   // (as the headers show a chapter)
// A chapter the app made (a new opening's) past 10 lines: its lines grouped by the variation they reach (by move order),
// one level under the chapter's own name ("Italian Game" → "Italian Game: Giuoco Pianissimo"); a group of 2 lines or
// more, a chapter of its own, made in your Lichess study first, then taken out of this one
// (one at a time: two lines added in a row could each make the same new chapter)
let repSplitQ = Promise.resolve();
function repSplitCheck(c, name){ const p = repSplitQ.then(()=>repSplitCheck1(c, name)); repSplitQ = p.catch(()=>{}); return p; }
async function repSplitCheck1(c, name){
  const st = repLoad();
  if(!st.study || !name || !(st.newCh || []).some(x=>x.c===c && x.name===name && !x.m)) return;
  const all = repAppLines(c, name), ends = all.filter(x=>!all.some(y=>y!==x && y.key.startsWith(x.key + ' ')));
  if(ends.length <= 10) return;
  const lv = n=>{ const i = n.indexOf(': '); return [i < 0 ? n : n.slice(0, i)].concat(i < 0 ? [] : n.slice(i + 2).split(', ')); };
  const join = l=>l.length===1 ? l[0] : l[0] + ': ' + l.slice(1).join(', ');
  const own = lv(name), groups = new Map();
  for(const e of ends){ const n = openingOf(e.sans); if(!n) continue; const l = lv(n);
    if(l.length <= own.length || own.some((x, i)=>l[i]!==x)) continue;   // (not deeper than the chapter's name, or another opening)
    const g = join(l.slice(0, own.length + 1)); if(!groups.has(g)) groups.set(g, new Set()); groups.get(g).add(e.key); }
  const made = [];
  for(const [g, keys] of groups){ if(keys.size < 2 || REPERTOIRE[c].ch.includes(g)) continue;
    if(repStudyChCount(c) >= REP_MAX_CH - 4) break;   // (the study nearly full: kept in one chapter, room left for new openings)
    if(!await repPushChapter(c, name, { keep:x=>keys.has(x.key), newName:g, quiet:true })) break;   // (the new chapter first: nothing lost if what follows fails)
    if(!await repPushChapter(c, name, { keep:x=>!keys.has(x.key), quiet:true })) break;
    st.newCh.push({ c, name:g }); for(const x of st.lines || []) if(x.c===c && x.ch===name && [...keys].some(k=>(k + ' ').startsWith(x.line.join(' ') + ' '))) x.ch = g;   // (its lines go with it)
    repSave(); made.push(g.split(': ').join(' · '));
    try{ await repSyncStudy(true); }catch(e){} }
  if(made.length){ await repDropEmptyChapter(c, name); if(screen==='repertoire') render(); }   // (split without a word)
}
// (a chapter the app made, left with no line: deleted in your Lichess study, and from the chapters)
// (left: none of your lines there, nor anything you added to it on Lichess)
const repChOnlyShared = (c, name)=>!repAppLines(c, name).length;
// (in turn with what's being sent; noted first: the page closed meanwhile, done after the next reading)
function repDropEmptyChapter(c, name){
  const st = repLoad(); if(!st.study || !name || !st.newCh.some(x=>x.c===c && x.name===name) || !repChOnlyShared(c, name)) return Promise.resolve();
  repUnsent(c, [name], true); repPushN++; const p = repPushQ.then(()=>repDropEmpty1(c, name)).finally(()=>{ repPushN--; });
  repPushQ = p.catch(()=>{}); return p;
}
async function repDropEmpty1(c, name){
  const st = repLoad(), tok = lichessAuth && lichessAuth.studyToken;
  if(!st.study || !tok || !name || !(st.newCh || []).some(x=>x.c===c && x.name===name) || !repChOnlyShared(c, name)) return;
  try{
    await repSyncNow(); if(!repChOnlyShared(c, name)) return;
    const there = repChThere(repPgnOf(c), c, name), chId = there && there.id;
    if(!repChOnlyShared(c, name)) return;   // (a line added there again meanwhile: kept)
    if(chId){ const r = await fetch(LICHESS + `/api/study/${repSid(c)}/${chId}`, { method:'DELETE', headers:{ Authorization:'Bearer ' + tok } }); if(!r.ok) return; }
    // (a line added there again while Lichess deleted it: the chapter kept here, made again there)
    if(!repChOnlyShared(c, name)){ repForgetChapter(c, name, chId); repPushChapter(c, name); return; }
    repSent(c, name); repForgetChapter(c, name, chId);
    await repSyncStudy(true);
  }catch(e){}
}
// (an opening's chapter: never one of your study's own of the same name (your imported Scotch Game · Lolli Variation):
// numbered beside it, as an import is beside the opening's)
function repAppCh(c, name){
  const st = repLoad(), yours = n=>REPERTOIRE[c].ch.includes(n) && !(st.newCh || []).some(x=>x.c===c && x.name===n);
  let n = name, k = 2; while(yours(n)) n = `${name} (${k++})`; return n;
}
// (a chapter made for a line of a new opening: kept in the chapters, also before your study has it)
function repEnsureCh(c, name){
  const st = repLoad(); if(!st.newCh.some(x=>x.c===c && x.name===name)) st.newCh.push({ c, name });
  let i = REPERTOIRE[c].ch.indexOf(name); if(i < 0){ REPERTOIRE[c].ch.push(name); i = REPERTOIRE[c].ch.length - 1; }
  return i;
}
