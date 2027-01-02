// ================= Puzzles (a first test, 2 January 2027: the beta, the owner only, from Profile > Beta) =================
// Critical moments of the master games: one move is good, every other a Mistake or worse, and you aren't worse than -1.5
// with it. The line goes on while the others are an Inaccuracy or worse. Its data, puzzles-test.json (beta and owner only,
// made on the branch puzzles-search): [game, half-moves played, [[your move, the grades, their reply], …]]; the grades: a letter for
// each legal move, in the order of their codes (* the move, i, m, b), so nothing is searched here.
const PZ_GRADE = { i:'Inaccuracy', m:'Mistake', b:'Blunder' }, PZ_KEY = 'cst.puzzlesTest';
let pzList = null, pz = null;
const pzOn = ()=>BETA && isOwner();
const pzDone = ()=>{ try{ return JSON.parse(localStorage.getItem(PZ_KEY)) || {}; }catch(e){ return {}; } };   // ({ "game.half-moves": share of the moves found first time })
const pzCode = p=>p[0] + '.' + p[1];
const pzUci = m=>m.from + m.to + (m.promotion || '');
async function pzOpen(){
  if(!pzList) try{ const r = await fetch('puzzles-test.json'); if(!r.ok) throw 0; pzList = await r.json(); }catch(e){ flashNote("The puzzles couldn't be loaded (offline?)."); return; }
  screen = 'puzzle'; pzStart();
}
// The next one not played yet, in their order; all played: round again
function pzStart(){
  const d = pzDone(), from = pz ? pz.i + 1 : 0, n = pzList.length, order = pzList.map((_, k)=>(from + k) % n);
  const i = order.find(k=>!(pzCode(pzList[k]) in d)) ?? order[0], [game, ply, line] = pzList[i];
  const all = GAME_MOVES[game].split(' '), g = new Chess(); let last = null; for(const s of all.slice(0, ply)) last = g.move(s);
  pz = { i, game, ply, line, before:all.slice(0, ply), played:all[ply], c:g.turn(), no:+g.fen().split(' ')[5], fens:[g.fen()], moves:[last], sans:[], s:0, tries:0, hits:0, shown:false, showOn:false, wrong:null, wait:false, done:false, at:null, sel:null };
  promoPending = null; render(); if(last) pzSlide(last, 350);
}
function pzSlide(m, delay = 0, back = false){
  const rank = m.color==='w' ? '1' : '8', paths = [[m.from, m.to]].concat(/k/.test(m.flags) ? [['h' + rank, 'f' + rank]] : /q/.test(m.flags) ? [['a' + rank, 'd' + rank]] : []), d = pz;
  explorerSlide(back ? paths.map(([a, b])=>[b, a]) : paths, delay);
  if(!back) setTimeout(()=>{ if(pz===d && screen==='puzzle') explorerSound(!!m.captured); }, delay);
}
function pzPos(){
  const d = pz, k = !d ? 0 : d.at!=null ? d.at : d.fens.length - 1, fen = !d ? EXPLORER_START : d.wrong ? d.wrong.fen : d.fens[k], m = d && (d.wrong ? d.wrong.m : d.moves[k]);
  return { key:'pz:' + fen, fen, side:fen.split(' ')[1], moveNo:+fen.split(' ')[5], last:m ? { squares:[m.from, m.to] } : null, hist:{} };
}
function pzPush(m, g){ pz.sans.push(m.san); pz.moves.push(m); pz.fens.push(g.fen()); }
function pzTry(mv){
  const d = pz, fen = d.fens[d.fens.length - 1], g = new Chess(fen), legal = g.moves({ verbose:true }).map(pzUci).sort(), m = g.move(mv); if(!m) return;
  const [want, grades, reply] = d.line[d.s], u = pzUci(m); d.sel = null; d.showOn = false;
  if(u!==want){ d.tries++; d.wrong = { m, fen:g.fen(), label:PZ_GRADE[grades[legal.indexOf(u)]] || 'Mistake' }; render(); pzSlide(m); return; }
  if(!d.tries && !d.shown) d.hits++;
  d.tries = 0; d.shown = false; d.s++; pzPush(m, g);
  if(d.s >= d.line.length){ pzFinish(); render(); pzSlide(m); return; }
  d.wait = true; render(); pzSlide(m);
  setTimeout(()=>{ if(pz!==d) return; const r = g.move({ from:reply.slice(0, 2), to:reply.slice(2, 4), promotion:reply[4] }); d.wait = false; if(r) pzPush(r, g); if(screen==='puzzle'){ render(); if(r) pzSlide(r); } }, 600);
}
function pzFinish(){
  pz.done = true; const o = pzDone(); o[pzCode(pzList[pz.i])] = Math.round(100 * pz.hits / pz.line.length); try{ localStorage.setItem(PZ_KEY, JSON.stringify(o)); }catch(e){}
}
function pzMovesText(d){
  let no = d.no, w = d.c==='w', out = []; const all = d.sans.concat(d.wrong ? d.wrong.m.san : []), cur = d.at!=null ? d.at - 1 : all.length - 1;
  all.forEach((s, i)=>{ out.push((w ? no + '. ' : i ? '' : no + '… ') + `<b class="${i===cur ? 'rep-cur' : 'rep-new'}">${escHtml(sanIn(s, w ? 'w' : 'b'))}</b>`); if(!w) no++; w = !w; });
  return out.join(' ');
}
function renderPuzzle(){
  const app = document.getElementById('app'), d = pz; if(!d){ screen = 'account'; return render(); }
  const p = pzPos(); side = p.side; const gi = GAME_INFO[d.game] || {}, names = (gi.title || ' – ').split(' – '), me = names[d.c==='w' ? 0 : 1], n = d.line.length, clean = d.done && d.hits===n;
  const player = c=>`<div class="pl-line">${escHtml(names[c==='w' ? 0 : 1])}${gi[c + 'e'] ? `<span class="pl-elo">${gi[c + 'e']}</span>` : ''}${materialHtml(p.fen, c)}</div>`;
  const prompt = d.wrong ? `${sanIn(d.wrong.m.san, d.c)} is ${d.wrong.label==='Inaccuracy' ? 'an' : 'a'} ${d.wrong.label}.${!d.s && d.wrong.m.san===d.played ? ` ${escHtml(me)} played it too.` : ''}`
    : d.done ? (clean ? LINE_TICK + '<span>Solved, no mistakes.</span>' : n===1 ? 'Solved.' : `Solved: ${d.hits} of ${n} moves found first time.`)
    : d.wait ? 'Good.' : d.s ? 'Good. What now?' : 'Only one move is good. Find it.';
  const gap = '<span class="icon-btn rep-gap" aria-hidden="true"></span>', last = d.fens.length - 1, at = d.at ?? last;
  const step = (id, label, path, off)=>`<button class="icon-btn" id="${id}" aria-label="${label}" title="${label}"${off ? ' disabled' : ''}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${path}" fill="currentColor"/></svg></button>`;
  const sans = d.before.concat(d.sans, d.wrong ? d.wrong.m.san : []), playing = !d.done && !d.wrong;
  const actions = playing ? gap.repeat(3) + `<span class="xp-steps"><button class="icon-btn rep-pop rep-tg${d.showOn ? ' on' : ''}" id="repShow" aria-pressed="${d.showOn}"${d.wait || d.at!=null ? ' disabled' : ''} aria-label="Show move" title="Show move">${REP_ICONS.show}</button>${step('pzPrev', 'Previous move', 'M11 3L5 8l6 5z', at <= 0)}${step('pzFwd', 'Next move', 'M5 3l6 5-6 5z', at >= last)}</span>`
    : `<a class="btn secondary lichess-open icon-only xp-li" href="https://lichess.org/analysis/pgn/${sans.map(s=>encodeURIComponent(s.replace(/[+#]/g, ''))).join('_')}?color=${d.c==='b' ? 'black' : 'white'}#${sans.length}" target="_blank" rel="noopener" aria-label="Analyze on Lichess" title="Analyze on Lichess">${LICHESS_LOGO}</a><button class="btn secondary lichess-open icon-only" id="pzXp" aria-label="Explore" title="Explore">${SIDE_ICONS.explorer}</button><span class="btn secondary icon-only rep-gap" aria-hidden="true"></span>`
      + (d.done ? '<button class="btn" id="repNext">Next puzzle</button>' : '<button class="btn" id="pzRetry">Try again</button>');
  app.innerHTML = `
    <div class="title-row"><button class="icon-btn back" id="homeBtn" aria-label="Back">${BACK_ARROW}</button><h1>Puzzles</h1></div>
    <div class="posbar rep-pb"><div class="pos-title">${posSource({ game:d.game })}<br>${d.no}. ${d.c==='w' ? 'White' : 'Black'} to play · Puzzle ${d.i + 1} of ${pzList.length}</div></div>
    <div class="stage"><div class="board-col">${explorerHbarHtml(null, 50, d.c==='b', true)}${player(d.c==='w' ? 'b' : 'w')}<div class="board-outer"><div class="board" id="board"></div><svg class="arrows" id="arrows" viewBox="0 0 480 480"></svg></div>${player(d.c)}</div></div>
    ${REP_SIDES_ROOM}
    ${stackedPanel(`${repMvIn(pzMovesText(d) || 'Start position')}
      <p class="prompt rep-prompt${clean ? ' line-ok' : ''}">${prompt}</p><p class="rep-note"></p>
      <div class="actions-row ${playing ? 'xp-nav rep-drill' : 'split'}">${actions}</div>`, [])}`;
  const mvEl = document.getElementById('repMv'); if(mvEl){ const c = mvEl.querySelector('.rep-cur'); if(c) repMvTo(mvEl, c); mvEl.onscroll = repMvFade(mvEl); }
  const g = new Chess(p.fen), bs = boardObjFromGame(g), live = playing && !d.wait && d.at==null, legal = live && d.sel ? g.moves({ square:d.sel, verbose:true }) : [];
  renderBoard(document.getElementById('board'), bs, p.last, { selectedSq:d.sel, destSquares:legal.map(m=>m.to), onSquareClick:sq=>{
    if(!live) return; const to = legal.filter(m=>m.to===sq);
    if(to.length){ if(to.some(m=>m.promotion)){ promoPending = { from:d.sel, to:sq }; render(); } else pzTry(to[0]); return; }
    const pc = bs[sq]; d.sel = pc && colorOf(pc)===p.side && sq!==d.sel ? sq : null; render();
  } });
  if(promoPending && live) showPromotionPicker(g, mv=>{ promoPending = null; pzTry(mv); });
  if(d.wrong) repBadgeAt(d.wrong.m, d.wrong.label);
  if(d.showOn && live){ const u = d.line[d.s][0]; drawArrows(document.getElementById('arrows'), [{ from:u.slice(0, 2), to:u.slice(2, 4), color:'var(--system)' }], 'pz_'); }
  const on = (id, f)=>{ const el = document.getElementById(id); if(el) el.onclick = f; };
  on('homeBtn', ()=>{ screen = 'account'; render(); });
  on('repNext', pzStart);
  on('pzRetry', ()=>{ const m = d.wrong.m; d.wrong = null; render(); pzSlide(m, 0, true); });
  on('repShow', ()=>{ d.showOn = !d.showOn; if(d.showOn) d.shown = true; render(); });
  on('pzPrev', ()=>pzStep(-1)); on('pzFwd', ()=>pzStep(1));
  on('pzXp', ()=>exploreFrom({ fen:p.fen, sans, ply:sans.length, flip:d.c==='b' }));
}
function pzStep(k){
  const d = pz; if(!d || d.done || d.wrong || d.wait) return;
  const last = d.fens.length - 1, at = Math.max(0, Math.min(last, (d.at ?? last) + k)); d.at = at===last ? null : at; d.sel = null; promoPending = null; render();
}
document.addEventListener('keydown', e=>{ if(screen!=='puzzle' || e.target.closest('input, select, textarea') || !/^Arrow(Left|Right)$/.test(e.key)) return; pzStep(e.key==='ArrowLeft' ? -1 : 1); e.preventDefault(); });
