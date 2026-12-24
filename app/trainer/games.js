// ---- Review: your games against your repertoire. Replies you have no line for (from one game), each built into a
// new line on the board (New line); where you left your line (those positions come up first in practice).
// The repertoire's searches: someone is waiting for them, so they go before your games' analysis (taking turns
// with it, like an exercise's quick searches), not behind it
function repEval(fen, opts){
  return new Promise(resolve=>{
    if(sfState==='error'){ resolve(FAILED); return; }
    const job = { fen, searchmoves:opts.searchmoves, multipv:opts.multipv, movetime:opts.movetime, depth:opts.depth, bg:!!opts.bg, resolve:d=>resolve(job.yielded ? FAILED : d) };
    queueJob(job); pumpEngineQueue();
  });
}
// The repertoire's boards (Your line, the line screens, a drill) first: the background checks wait while one's shown,
// and one going gives way at once (that candidate checked again later), so a board's bar moves as the explorer's
const repBoardShown = ()=>screen==='repertoire' && typeof rep!=='undefined' && rep && ['line', 'see', 'train'].includes(rep.view);
const repIdle = ()=>repWait(()=>repBoardShown() ? null : true, 864e5);
function repYieldBg(){ const j = sfCurrentJob; if(j && j.bg && !j.yielded){ j.yielded = true; stopForWait(j); } }
// The engine on a position, for the line builder: its evaluation (White's side) and its top move, searched once
const repInfo = new Map();
function repFenInfo(fen){
  const k = fen.split(' ').slice(0, 4).join(' ');
  if(repInfo.has(k)) return repInfo.get(k);
  repInfo.set(k, null);
  const g = new Chess(fen);
  if(!g.moves().length){ const v = g.in_checkmate ? (g.in_checkmate() ? { mate:0 } : { cp:0 }) : { cp:0 }; repInfo.set(k, v); return v; }
  repEval(fen, { multipv:3, movetime:800, depth:LIVE_DEPTH }).then(r=>{
    if(evalFailed(r) || !r.lines || !r.lines.length){ repInfo.delete(k); return; }
    const l = r.lines[0], sgn = fen.split(' ')[1]==='w' ? 1 : -1, m = new Chess(fen).move({ from:l.uci.slice(0, 2), to:l.uci.slice(2, 4), promotion:l.uci[4] });
    repInfo.set(k, { cp:l.mate!=null ? null : l.cp * sgn, mate:l.mate!=null ? l.mate * sgn : null, uci:l.uci, san:m && m.san, alts:goodAlts(r.lines) });
    if(screen==='repertoire' && rep && rep.view==='line') render();
  });
  return null;
}
// A move graded against the engine's top move (its lines from the position's search; a move not among them searched
// on its own), with its evaluation from White's side
const repMoveG = new Map();
function repMoveGrade(fen, san, lines){
  const m = new Chess(fen).move(san); if(!m || !lines || !lines.length) return null;
  const uci = m.from + m.to + (m.promotion || ''), sgn = fen.split(' ')[1]==='w' ? 1 : -1, val = l=>l.mate!=null ? Math.sign(l.mate) * 1e4 : l.cp;
  const grade = l=>({ label:labelFromWinDrop(Math.max(0, winPercent(val(lines[0])) - winPercent(val(l))), l.uci===lines[0].uci).label, info:l.mate!=null ? { mate:l.mate * sgn } : { cp:l.cp * sgn } });
  const inL = lines.find(l=>l.uci===uci); if(inL) return grade(inL);
  const k = fen + '|' + san; if(repMoveG.has(k)){ const l = repMoveG.get(k); return l ? grade(l) : null; }
  repMoveG.set(k, null);
  // (the move on its own, searched as deep as the top lines were: numbers that compare with theirs)
  repEval(fen, { searchmoves:uci, multipv:1, movetime:REVIEW_CAP_MS, depth:lines[0].depth || LIVE_DEPTH }).then(r=>{
    if(evalFailed(r) || !r.lines || !r.lines.length){ repMoveG.delete(k); return; }
    repMoveG.set(k, r.lines[0]); if(repLineShown()) render();
  });
  return null;
}
// Your answers in your games to their move, graded against the engine's top move there (as the reviews grade)
const repAnswers = new Map();
function repGapAnswers(x){
  if(repAnswers.has(x.id)) return repAnswers.get(x.id);
  repAnswers.set(x.id, null);
  const g = new Chess(); x.sans.forEach(m=>g.move(m)); const fen = g.fen(), sgn = fen.split(' ')[1]==='w' ? 1 : -1;
  const mv = Object.entries(x.replies).sort((a, b)=>b[1] - a[1]).map(([m])=>new Chess(fen).move(m)).filter(Boolean);
  if(!mv.length){ repAnswers.set(x.id, []); return []; }
  const val = l=>l.mate!=null ? Math.sign(l.mate) * 1e4 : l.cp;
  Promise.all([repEval(fen, { multipv:3, movetime:800, depth:LIVE_DEPTH }), repEval(fen, { searchmoves:mv.map(m=>m.from + m.to + (m.promotion || '')).join(' '), multipv:mv.length, movetime:800, depth:LIVE_DEPTH })]).then(([b, r])=>{
    if(evalFailed(b) || evalFailed(r) || !b.lines.length){ repAnswers.delete(x.id); return; }
    const best = b.lines[0], bm = new Chess(fen).move({ from:best.uci.slice(0, 2), to:best.uci.slice(2, 4), promotion:best.uci[4] });
    // (the same numbers everywhere: this search is the position's top move too, and the top move's own grade reads it)
    repInfo.set(fen.split(' ').slice(0, 4).join(' '), { cp:best.mate!=null ? null : best.cp * sgn, mate:best.mate!=null ? best.mate * sgn : null, uci:best.uci, san:bm && bm.san, alts:goodAlts(b.lines) });
    repAnswers.set(x.id, mv.map(m=>{ let l = r.lines.find(z=>z.uci.slice(0, 4)===m.from + m.to); if(!l) return null; if(l.uci===best.uci) l = best;
      const { label } = labelFromWinDrop(Math.max(0, winPercent(val(best)) - winPercent(val(l))), l.uci===best.uci);
      return { san:m.san, label, info:l.mate!=null ? { mate:l.mate * sgn } : { cp:l.cp * sgn } }; }).filter(Boolean));
    if(screen==='repertoire' && rep && (rep.view==='line' || rep.view==='review')) render();   // (the Review list hides a rare move you met well)
  });
  return null;
}
// The proposals worth showing: a reply your study has no answer to, met in your games (repCheckAll keeps a weak, rare one you punished), not
// skipped, or skipped and met in more games since
// Replies your study has no answer to, met in your games, all colours
function repCandidates(){
  const gs = repGameStats(), st = repLoad(), vars = repVars();
  return Object.values(gs.gaps).filter(x=>x.n >= 1 && !repMoves(x.c, x.k).some(m=>m[0]===x.san))
    .concat(Object.values(gs.dm).filter(x=>!repMoves(x.c, x.k).some(m=>m[0]===x.san)))   // (a move to avoid you played: with that move below)
    .concat(repGamesInImport ? [] : vars).concat(repPopGaps().list);   // (the beta: your study's moves to avoid aren't from your games: not here)
}
// Your study's moves to avoid graded Ok or worse: proposals of their own (add one: an alternative of yours), with the games
// you played them in
function repVars(){
  const gs = repGameStats(), st = repLoad(), out = [];
  for(const c of ['w', 'b']){ if(!REPERTOIRE[c]) continue; const at = repIndex(c).at;
    for(const [k, lst] of Object.entries(REPERTOIRE[c].n)) for(const m of lst){
      if(m[1]!==2 || !at[k] || (st.rm || []).some(r=>r.c===c && r.k===k && r.san===m[0])) continue; const id0 = c + '|' + k + '|' + m[0], g = st.vg[id0]; if(!g || REP_ALT_OK.includes(g.label) || st.alt[id0]) continue;
      const main = repMain(c, k), d = gs.dm['d|' + id0];
      out.push({ id:'v|' + id0, kind:'var', c, k, san:m[0], sans:at[k].sans.concat(m[0]), main:main && main[0], replies:{}, n:d ? d.n : 0, label:g.label, info:g.info });
    } }
  return out;
}
const repPropById = id=>{ const gs = repGameStats(); return repPopGaps().list.find(x=>x.id===id) || gs.gaps[id] || gs.dm[id] || repVars().find(x=>x.id===id) || null; };
// a move graded as the reviews grade it (the position searched to depth 20, at most 3 s as the reviews' searches, the
// move on its own as deep if it isn't among the top lines): the same reading as the lines' screens give
async function repGradeAsync(fen, san, mt = REVIEW_CAP_MS, bg = false){
  const m = new Chess(fen).move(san); if(!m) return null; const u = m.from + m.to + (m.promotion || '');
  const r = await repEval(fen, { multipv:3, movetime:mt, depth:LIVE_DEPTH, bg }); if(evalFailed(r) || !r.lines || !r.lines.length) return null;
  let l = r.lines.find(x=>x.uci===u);
  if(!l){ const b = await repEval(fen, { searchmoves:u, multipv:1, movetime:mt, depth:r.lines[0].depth || LIVE_DEPTH, bg }); if(evalFailed(b) || !b.lines || !b.lines.length) return null; l = b.lines[0]; }
  const sgn = fen.split(' ')[1]==='w' ? 1 : -1, val = x=>x.mate!=null ? Math.sign(x.mate) * 1e4 : x.cp;
  return { label:labelFromWinDrop(Math.max(0, winPercent(val(r.lines[0])) - winPercent(val(l))), l.uci===r.lines[0].uci).label, info:l.mate!=null ? { mate:l.mate * sgn } : { cp:l.cp * sgn } };
}
// Each candidate checked once, in the background (from any repertoire page), kept with the repertoire and checked
// again only when more games meet it: how often their move is played and, a rare one (under 10%), how
// well you answered it. A rare move you already met well (every answer Best or Good) isn't proposed.
let repChkRun = false;
const repChkShown = ()=>screen==='repertoire' && rep && (rep.view==='review' || rep.view==='import' && rep.im && rep.im.src==='games');   // (where its progress shows: Repertoire, Import › Games)
const repWait = (fn, ms)=>new Promise(ok=>{ const t0 = Date.now(); const tick = ()=>{ const v = fn(); if(v!=null || Date.now() - t0 > ms) ok(v); else setTimeout(tick, 250); }; tick(); });
// (checked again when more games meet it, or when the rules change: REP_CHK_V)
const REP_VG_V = 3;   // (the study's alternatives' grades: 2, depth 20; 3, Lichess's scale)
const repChkV = ()=>repGamesInImport ? 8 : 7, repChkDue = (st, x)=>!st.chk[x.id] || st.chk[x.id].n!==x.n || (st.chk[x.id].v || 0)!==repChkV();   // (7, 8: Lichess's scale for the grades; 8: Weak answer and Worth preparing)
async function repCheckAll(){
  if(repChkRun) return; repChkRun = true;
  try{
    for(const c of ['w', 'b']){ if(!REPERTOIRE[c]) continue;
      for(const [k, lst] of Object.entries(REPERTOIRE[c].n)) for(const m of lst){
        const st = repLoad(), id = c + '|' + k + '|' + m[0], at = repIndex(c).at[k]; if(m[1]!==2 || st.vg[id] && st.vg[id].v===REP_VG_V || !at) continue;   // (graded by older rules: graded again)
        await repIdle(); const g = await repGradeAsync(at.fen, m[0], REVIEW_CAP_MS, true); if(!g) continue;
        const was = st.vg[id]; st.vg[id] = { label:g.label, info:g.info, v:REP_VG_V }; repSave();
        if(was && REP_ALT_OK.includes(was.label)!==REP_ALT_OK.includes(g.label)){ repDataVer++; for(const x of ['w', 'b']){ delete repIdx[x]; delete repChunkIdx[x]; } repGames = null; }
        if(REP_ALT_OK.includes(g.label)){ repDataVer++; for(const x of ['w', 'b']){ delete repIdx[x]; delete repChunkIdx[x]; } repGames = null; }   // (an alternative: its line in the tree and the drills)
        if(repChkShown()) render();
      } }
    for(;;){
      const st = repLoad(), x = repCandidates().find(x=>repChkDue(st, x));
      if(!x){   // (then the engine's best reply where your games reach their turn in your line, one position at a time: the replies worth preparing)
        if(st.engV!==2){ st.eng = {}; st.engV = 2; }   // (2: searched as the board's arrows; the shorter searches before redone)
        const o = lichessAuth && lichessAuth.token || repGamesInImport ? Object.values(repGameStats().oreach || {}).find(o=>!st.eng[o.c + '|' + o.k] && o.sans.length <= 23) : null; if(!o || repBoardShown()) break;   // (a board on screen: later, without holding up the rest)
        // (never waited on: a board shown meanwhile, or the search held up, the rest goes on; this position another time)
        const r = await Promise.race([repEval(o.fen, { multipv:1, movetime:LIVE_CAP_MS, depth:LIVE_DEPTH, bg:true }), repWait(()=>repBoardShown() ? false : null, LIVE_CAP_MS + 20000).then(()=>null)]);   // (as deep as the board's own arrows: the same 3 moves)
        if(!r) break;
        if(evalFailed(r) || !r.lines || !r.lines.length){ if(sfState==='error') break; st.eng[o.c + '|' + o.k] = []; continue; }
        const val = x=>x.mate!=null ? Math.sign(x.mate) * 1e4 : x.cp, top = winPercent(val(r.lines[0]));
        st.eng[o.c + '|' + o.k] = r.lines.slice(0, 3).map((l, i)=>{ const m = new Chess(o.fen).move({ from:l.uci.slice(0, 2), to:l.uci.slice(2, 4), promotion:l.uci[4] || undefined });
          return m && [m.san, labelFromWinDrop(Math.max(0, top - winPercent(val(l))), i===0).label]; }).filter(Boolean);
        repSave(); repPopMemo = null;
        if(repChkShown()) render();
        continue; }
      const pre = new Chess(); x.sans.slice(0, -1).forEach(m=>pre.move(m));
      // (their move the most played there ('top'), else the engine's best ('best'), else neither (''); null: not searched)
      const bestTop = async pre=>{ const pop = lichessAuth && lichessAuth.token ? movePopularity(pre.fen()) : null, e = (st.engV===2 && st.eng || {})[x.c + '|' + x.k];
        if(pop && pop.top[0]===x.san) return 'top';
        let best = e && e[0] ? e[0][0]===x.san : null;
        if(best==null){ await repIdle(); const g = await repGradeAsync(pre.fen(), x.san, REVIEW_CAP_MS, true); if(!g) return null; best = g.label==='Best'; }
        return best ? 'best' : ''; };
      const pct = lichessAuth && lichessAuth.token ? popNum(await repWait(()=>movePopularity(pre.fen()), 30000), x.san) : null;
      let show = true, grade = null, why = null;
      if(x.kind==='dev'){ await repIdle(); const g = await repGradeAsync(pre.fen(), x.san, REVIEW_CAP_MS, true); if(!g){ if(sfState==='error') break; continue; } grade = { label:g.label, info:g.info }; }
      else if(!x.popTop && x.kind!=='var' && Object.keys(x.replies || {}).length){
        // (a reply your games met: proposed only when one of your answers to it wasn't Best or Good; found each time,
        // nothing to learn, whatever the reply)
        await repIdle(); const ans = await repWait(()=>repGapAnswers(x), 60000);
        if(!repGamesInImport){ if(ans && ans.length && ans.every(a=>REP_ALT_OK.includes(a.label))) show = false; }
        // (the beta: an answer Inaccuracy or worse, Weak answer; answered Ok or better, as one not met: Worth preparing
        // only when it's the engine's best or the most played)
        else if(ans && ans.some(a=>BAD_GRADES.includes(a.label))) why = 'weak';
        else { const w = await bestTop(pre); if(w==null){ if(sfState==='error') break; continue; } if(w) why = w; else show = false; }
      }
      else if(!x.popTop && x.kind!=='var'){   // (not your own moves: Alternative, Off your line)
        // (a reply your games met but never answered, a game ending there: as one not met, proposed only when it's the
        // engine's best (its search for the replies worth preparing, else a grade) or the most played there)
        const w = await bestTop(pre); if(w==null){ if(sfState==='error') break; continue; } if(w) why = w; else show = false;
      }
      st.chk[x.id] = { n:x.n, pct, show, ...(grade ? grade : {}), ...(why ? { why } : {}), v:repChkV() }; repSave();
      if(repChkShown()) render();
    }
  } finally { repChkRun = false;
    // (stopped with positions left (a board shown, the engine busy elsewhere): again shortly, without waiting for a page drawn)
    if(!repCheckAll.t && repOn()) repCheckAll.t = setTimeout(()=>{ repCheckAll.t = 0; if(repChkLeft()) repCheckAll(); }, 5000); }
}
// The proposals shown: checked and worth it, in the colours shown; skipped ones (not met in more games since) still
// listed, marked, last (you can still open and add them)
function repOffers(){ const t0 = performance.now(); try{ return repOffers_(); } finally{ const ms = performance.now() - t0; if(ms > 5) diagJob('trainer: repOffers', ms); } }   // (timed, for the Timing log)
function repOffers_(){
  const gs = repGameStats(), st = repLoad();
  st.skip = st.skip.map(k=>typeof k==='string' ? { id:k, n:(gs.gaps[k] || {}).n || 0 } : k); st.vg = st.vg || {}; st.alt = st.alt || {};   // (skips from before: kept at today's count)
  repCheckAll();
  return repCandidates().filter(x=>repColours().includes(x.c) && !repChkDue(st, x) && st.chk[x.id].show)
    .map(x=>Object.assign(x, { skipped:st.skip.some(k=>k.id===x.id && k.n >= x.n), pct:st.chk[x.id].pct }, x.kind==='dev' && st.chk[x.id].label ? { label:st.chk[x.id].label, info:st.chk[x.id].info } : {}))
    .sort((a, b)=>(a.skipped ? 1 : 0) - (b.skipped ? 1 : 0) || (b.exp ?? b.n) - (a.exp ?? a.n)).slice(0, 30);   // (popular replies: by how often you'd meet them)
}
const repChkLeft = ()=>{ const st = repLoad(); return repCandidates().filter(x=>repColours().includes(x.c) && repChkDue(st, x)).length + repPopGaps().need; };   // (with the positions whose popular replies aren't known yet)
// The line above the panel, too long for its width: its edges fade where there's more (scrolled with the wheel too)
// A line's moves: the panel's top row, two lines, scrolling up and down (the board then where the explorer has it)
const repMvIn = html=>`<div class="rep-mv rep-mv2"><span id="repMv">${html}</span></div>`;
// The explorer's White / Black row, its room only (desktop and sideways): the panel where the explorer's is
const REP_SIDES_ROOM = '<div class="xp-sides sides-desk rep-sides-room" aria-hidden="true"><span class="xp-side">&nbsp;</span></div>';
function repMvTo(el, cur){ el.scrollTop = Math.max(0, cur.offsetTop - (el.clientHeight - cur.offsetHeight) / 2); }   // (the move shown in view, centred)
function repMvFade(el){
  const f = ()=>{ const end = el.scrollTop >= el.scrollHeight - el.clientHeight - 2; el.classList.toggle('fade-t', el.scrollTop > 2); el.classList.toggle('fade-b', !end); return end; };
  f(); el.addEventListener('scroll', f); return f;
}
const repMoveHtml = (sans, from = 0, cur = -1, fresh = 1e9, grey = 0)=>sans.map((m, i)=>{ if(i < from) return '';
  const no = i % 2===0 ? (i / 2 + 1) + '. ' : i===from ? Math.floor(i / 2) + 1 + '… ' : '';
  return `${no && i < grey ? `<span class="rep-grey">${no}</span>` : no}<b${i===cur ? ' class="rep-cur"' : i >= fresh ? ' class="rep-new"' : i < grey ? ' class="rep-grey"' : ''} data-ply="${i + 1}">${escHtml(sanIn(m, i % 2 ? 'b' : 'w'))}</b>`; }).filter(Boolean).join(' ');
