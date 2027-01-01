// ---- Import: lines from elsewhere into your repertoire. Openings: Lichess's list of named openings, family by family
// (149 families, then their variations and sub-variations: "Sicilian Defense: Najdorf Variation, English Attack"),
// a search over all of them; Add opens the opening's moves as a new line, to go on with the engine's help.
let openingCat = null;
function openingCatalog(){
  if(openingCat) return openingCat;
  // (each name: its move order through its own family (the Max Lange by 3. Bc4, not by the Scotch's 3. d4), the shortest)
  const best = new Map(), score = new Map();
  const walk = (n, sans, prev, seen)=>{ for(const [m, c] of Object.entries(n.k)){ const p = sans.concat(m);
    if(c.name && !seen.has(c.name)){ const sc = (prev && openingFam(prev)===openingFam(c.name) || !prev ? 0 : 1000) + p.length; if(!best.has(c.name) || score.get(c.name) > sc){ best.set(c.name, p); score.set(c.name, sc); } }   // (a name met again further on: not its move order)
    walk(c, p, c.name || prev, c.name ? new Set(seen).add(c.name) : seen); } };
  walk(openingRoot(), [], null, new Set());
  const root = { label:'', kids:new Map(), count:0 };
  for(const [name, sans] of best){
    const i = name.indexOf(': '), lv = [i < 0 ? name : name.slice(0, i)].concat(i < 0 ? [] : name.slice(i + 2).split(', '));
    let n = root, full = '';
    lv.forEach((l, j)=>{ full = j===0 ? l : j===1 ? full + ': ' + l : full + ', ' + l; n.count++;
      if(!n.kids.has(l)) n.kids.set(l, { label:l, full, kids:new Map(), count:0, name:null, sans:null }); n = n.kids.get(l); });
    n.count++; n.name = name; n.sans = sans;
  }
  // (each node: its first move order (its own, or its shortest under it); whose move names it; the position before it)
  const fill = n=>{ for(const k of n.kids.values()) fill(k); if(!n.sans){ const ks = [...n.kids.values()].filter(k=>k.first).sort((a, b)=>a.first.length - b.first.length); n.first = ks.length ? ks[0].first : null; } else n.first = n.sans;
    if(n.first){ n.side = n.first.length % 2 ? 'w' : 'b'; n.last = n.first[n.first.length - 1];
      let pre = null; Object.defineProperty(n, 'pre', { get(){ if(pre==null){ const g = new Chess(); n.first.slice(0, -1).forEach(m=>g.move(m)); pre = g.fen(); } return pre; } }); } };   // (the position before it: worked out when asked (a few rows at a time), not for all 3,000 at once: seconds on a phone)
  fill(root);
  // (each level's order: families alphabetical, variations in move order, the shortest first)
  const depth = n=>n.min!=null ? n.min : (n.min = Math.min(n.sans ? n.sans.length : 1e9, ...[...n.kids.values()].map(depth)));
  const sortKids = (n, alpha)=>{ n.list = [...n.kids.values()].sort(alpha ? (a, b)=>a.label.localeCompare(b.label) : (a, b)=>depth(a) - depth(b) || a.label.localeCompare(b.label)); n.list.forEach(k=>sortKids(k, false)); };
  sortKids(root, true);
  // (shown nested by their moves alone: each name under the longest line of another it goes on from (the Italian under
  // the King's Knight Opening's Normal Variation, the Classical Variation under the Giuoco Piano); still found by name
  // from the top (kids), shown and walked by list, opened by name (go)
  const named = [], byLine = new Map(), byName = new Map();
  for(const f of root.list){ const w = n=>{ n.home = f; if(n.sans){ named.push(n); byLine.set(n.sans.join(' '), n); byName.set(n.name, n); } n.list.forEach(w); }; w(f); }
  named.forEach(n=>{ n.list = []; if(/^[a-z]/.test(n.label)){ const p = n.name.split(/: |, /); if(p.length > 1) n.label = p[p.length - 2] + ', ' + n.label; } });   // ("with h6" alone says little: "Giuoco Pianissimo, with h6")
  [...root.list].forEach(f=>{ if(!f.sans) f.list = []; });
  const top = [];
  for(const n of named.sort((a, b)=>a.sans.length - b.sans.length || a.name.localeCompare(b.name))){
    let up = null; for(let l = n.sans.length - 1; l > 0 && !up; l--) up = byLine.get(n.sans.slice(0, l).join(' ')) || null;
    n.up = up; (up ? up.list : top).push(n);
    }
  root.list = top.sort((a, b)=>a.label.localeCompare(b.label));
  const reorder = n=>{ if(n!==root) n.list.sort((a, b)=>a.sans.length - b.sans.length || a.label.localeCompare(b.label)); n.go = new Map(n.list.map(k=>[k.name, k])); n.list.forEach(reorder); };
  reorder(root);
  // (how many under each)
  const tally = n=>{ n.count = 0; for(const k of n.list){ tally(k); n.count += (k.name ? 1 : 0) + k.count; } };
  tally(root);
  return openingCat = { root, best, byName };
}
// (making the shipped order: every position of the list asked, then saved as a file for scripts/openings_pop.py; for the
// app's owner, signed in with Lichess)
function repOpPopAll(){ const cat = openingCatalog(), out = new Set(); const walk = n=>{ for(const k of n.list){ if(k.pre) out.add(k.pre); walk(k); } }; walk(cat.root); return [...out]; }
function repOpPopTool(){
  if(!lichessAuth || !lichessAuth.token || !rep.im || !rep.im.popTool) return '';
  const all = repOpPopAll(), have = all.filter(f=>opPop.has(f.split(' ').slice(0, 4).join(' '))).length;
  return `<div class="actions-row rep-im-go"><span class="rep-sub">Popularity: ${have} of ${all.length} positions${opPopQ.length ? ` · ${opPopQ.length} to go` : ''}</span><button class="btn secondary" id="repPopAll">Fetch all</button><button class="btn" id="repPopSave" ${have ? '' : 'disabled'}>Save the file</button></div>`;
}
function repOpPopWire(){
  const a = document.getElementById('repPopAll'); if(a) a.onclick = ()=>{ opPopAsk(repOpPopAll()); render(); };
  const b = document.getElementById('repPopSave'); if(b) b.onclick = ()=>{
    const cat = openingCatalog(), want = {}; const walk = n=>{ for(const k of n.list){ if(k.pre){ const key = k.pre.split(' ').slice(0, 4).join(' '), d = opPop.get(key); if(d){ (want[key] = want[key] || {})[k.last] = d[k.last] || 0; } } walk(k); } }; walk(cat.root);
    const url = URL.createObjectURL(new Blob([JSON.stringify(want)], { type:'application/json' })), l = document.createElement('a'); l.href = url; l.download = 'openings-popularity.json'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(()=>URL.revokeObjectURL(url), 5000); };
}
const repFold = t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Lichess study or PGN: its chapters to pick, copied into your repertoire study as chapters (a study's named "Study ·
// Chapter", a PGN's after the opening its moves name), then read back as your study is: their moves merged with yours,
// another move of yours where you have one graded as your study's other moves are (Best or Good: an alternative; Ok or
// worse: a proposal), their comments and arrows with them.
function repImChapters(text, fromStudy){
  const parts = text.replace(/\r/g, '').split(/\n\s*\n(?=\[)/).filter(t=>/\S/.test(t)), out = [];
  for(const part of parts){
    let g; try{ g = pgnRead(part)[0]; }catch(e){ continue; } if(!g || !g.root.kids.length) continue;
    const main = []; for(let n = g.root; n.kids.length; n = n.kids[0]) main.push(n.kids[0].san);
    let lines = 0; const leaves = n=>{ if(!n.kids.length){ lines++; return; } n.kids.forEach(leaves); }; leaves(g.root);
    const h = g.headers, o = (h.Orientation || '').toLowerCase(), op = openingOf((repKey(g.root.fen)===repKey(EXPLORER_START) ? [] : repNamedWay(g.root.fen) || []).concat(main));   // (from a position: named with the moves leading there)
    const name = fromStudy && h.ChapterName ? (h.StudyName ? h.StudyName + ' · ' : '') + h.ChapterName : op ? op.replace(': ', ' · ') : h.Event && h.Event!=='?' ? h.Event : 'Imported chapter';
    const fam = op && openingCatalog().root.kids.get(openingFam(op));   // (no orientation: the side that chooses its opening, or the repertoire's shown)
    out.push({ name, col:o ? (o==='black' ? 'b' : 'w') : (fam && fam.side) || rep.c || 'w', fixed:!!o, lines, main, pgn:repPartPgn(part) });   // (no blank line within its headers: Lichess would make two chapters of it, an empty one with its name and "Chapter 4")
  }
  return out;
}
async function repImLoadStudy(id){
  const im = rep.im, tok = lichessAuth && (lichessAuth.studyToken || lichessAuth.token);
  im.busy = 'Reading the study…'; im.err = ''; render();
  try{
    const r = await fetch(LICHESS + `/api/study/${id}.pgn?comments=true&variations=true&clocks=false&orientation=true`, { headers:tok ? { Authorization:'Bearer ' + tok } : {} });
    if(!r.ok) throw new Error(r.status===404 ? "that study isn't public, or isn't yours" : 'Lichess said ' + r.status);
    const ch = repImChapters(await r.text(), true); if(!ch.length) throw new Error('no chapters with moves in it');
    im.sel = { title:(ch[0].name.split(' · ')[0]) || 'Study', ch, on:new Set() };
  }catch(e){ im.err = 'Not read: ' + e.message + '.'; }
  im.busy = ''; render();
}
async function repImStudies(){
  const im = rep.im, tok = lichessAuth && (lichessAuth.studyToken || lichessAuth.token); if(!lichessAuth || im.studies) return;
  im.studies = 'loading'; const own = [repLoad().study, repLoad().studyB], user = lichessAuth.username, show = l=>{ im.studies = l.filter(x=>x && x.id && !own.includes(x.id)).sort((a, b)=>(b.updatedAt || 0) - (a.updatedAt || 0)); repImDraw(im); };
  const kept = await repImKept(user); if(kept.list) show(kept.list);   // (last time's list and marks at once, then what changed)
  try{
    const r = await fetch(LICHESS + `/api/study/by/${encodeURIComponent(user)}`, { headers:tok ? { Authorization:'Bearer ' + tok } : {} });
    if(!r.ok) throw new Error(r.status);
    const l = (await r.text()).split('\n').filter(Boolean).map(l=>{ try{ return JSON.parse(l); }catch(e){ return null; } }).filter(Boolean).map(({ id, name, updatedAt })=>({ id, name, updatedAt })); kept.list = l; im.listed = true;
    if(!Array.isArray(im.studies) || JSON.stringify(l)!==im.was) show(l); im.was = JSON.stringify(l);
  }catch(e){ if(!Array.isArray(im.studies)) show([]); }
  repImCheck();
}
// (drawn again only on the studies' list, and not under a link being typed)
function repImDraw(im){ if(screen==='repertoire' && rep.view==='import' && rep.im===im && im.src==='study' && !im.sel && !im.busy && document.activeElement!==document.getElementById('repImLink')) render(); }
// What of a study is in your repertoire already: a chapter's lines whose moves are all there, for its side (up to a move
// you keep only as one to avoid: what follows it isn't kept). Imported or added another way: the same to you.
function repImIn(x){
  if(x.inV===repDataVer + '|' + repLinesVer) return x.in; x.inV = repDataVer + '|' + repLinesVer; const sg = repImSig(); if(x.inS===sg) return x.in; x.inS = sg; x.in = 0;   // (known from last time, the repertoire the same)
  const c = x.col==='b' ? 'b' : 'w', root = pgnRead(x.pgn)[0].root;
  const walk = (n, g)=>{ if(!n.kids.length){ x.in++; return; } const ms = repMoves(c, repKey(g.fen()));
    for(const k of n.kids){ const h = new Chess(g.fen()), mv = h.move(k.san), m = mv && ms.find(y=>y[0]===mv.san); if(!m) continue; if(m[1]===2){ const all = z=>z.kids.length ? z.kids.reduce((a, y)=>a + all(y), 0) : 1; x.in += all(k); } else walk(k, h); } };
  walk(root, new Chess(root.fen)); return x.in;
}
const repImDone = x=>repImIn(x) >= x.lines;
// (its moves yours, by your study or added yourself: one that's there only by an opening goes with it when you remove the opening)
function repImYours(x){
  const c = x.col==='b' ? 'b' : 'w', st = repLoad(), made = new Set(st.newCh.filter(y=>y.c===c).map(y=>y.name));
  const mine = new Set(repStudyPaths(c).filter(([n])=>!made.has(n)).map(y=>y[1]).concat(st.lines.filter(y=>y.c===c && y.own).map(y=>y.line)).flatMap(l=>repPairs(l)));
  const walk = (n, g)=>n.kids.every(k=>{ const h = new Chess(g.fen()), mv = h.move(k.san); return !mv || mine.has(repKey(g.fen()) + ' ' + mv.san) && walk(k, h); }), root = pgnRead(x.pgn)[0].root;
  return walk(root, new Chess(root.fen));
}
// (your repertoire as a short number, the same from one visit to the next while nothing in it changes)
let repImSigM = ['', ''];
function repImSig(){ const v = repDataVer + '|' + repLinesVer; if(repImSigM[0]===v) return repImSigM[1]; const t = JSON.stringify(['w', 'b'].map(c=>REPERTOIRE[c] && REPERTOIRE[c].n)) + repLinesSig; let h = 5381, k = 52711; for(let i = 0; i < t.length; i++){ const z = t.charCodeAt(i); h = (h * 33) ^ z; k = (k * 31 + z) | 0; } repImSigM = [v, (h >>> 0).toString(36) + (k >>> 0).toString(36) + t.length]; return repImSigM[1]; }
// --- The studies' marks. Kept on the device (repXDb, 'studies'): each study's chapters as last read, when Lichess said it
// last changed, and how much of them was in. Next time: shown at once; only a study changed since is read again; your
// repertoire changed: counted again here, nothing asked to Lichess.
let repImMem = null, repImJob = null;   // (repImJob: { n, of } while checking, { err } when Lichess didn't answer)
const REP_IM_V = 1;
async function repImKept(user){
  if(repImMem && repImMem.user===user) return repImMem; let d = null; try{ d = await repXDb('readonly', s=>s.get('studies')); }catch(e){}
  if(!repImMem || repImMem.user!==user) repImMem = d && d.user===user && d.v===REP_IM_V ? d : { v:REP_IM_V, user, list:null, by:{} }; return repImMem;
}
const repImForget = ()=>{ repImMem = null; repImJob = null; return repXDb('readwrite', s=>s.delete('studies')).catch(()=>{}); };   // (logged out)
const repImCur = x=>{ const k = repImMem && repImMem.by[x.id]; return !!k && k.t===x.updatedAt; }, repImSet = x=>repImCur(x) && repImMem.by[x.id].ch.every(c=>c.inV===repDataVer + '|' + repLinesVer);
async function repImCheck(){
  const im = rep.im, mem = repImMem; if(!mem || !im || !im.listed || !Array.isArray(im.studies) || repImJob && !repImJob.err || im.studies.every(repImSet)) return;
  const L0 = im.studies.slice(), job = repImJob = { n:0, of:L0.length }, tok = lichessAuth && (lichessAuth.studyToken || lichessAuth.token), H = { headers:tok ? { Authorization:'Bearer ' + tok } : {} }, q = 'comments=false&variations=true&clocks=false&orientation=true', same = ()=>repImMem===mem && repImJob===job;
  const rest = ()=>new Promise(ok=>setTimeout(ok, 0)), count = async x=>{ let t = performance.now(); for(const c of mem.by[x.id].ch){ repImIn(c); if(performance.now() - t > 30){ await rest(); t = performance.now(); } } job.n++; if(same()) repImShow(x.id); };   // (in small steps: the page stays responsive)
  const put = (x, text)=>{ mem.by[x.id] = { t:x.updatedAt, ch:text ? repImChapters(text, true) : [] }; return count(x); };
  try{
    for(const x of L0) if(repImCur(x)) await count(x);
    const old = L0.filter(x=>!repImCur(x)); if(old.length && same()) repImShow();
    if(old.length > 4){   // (many: all of them in one read, each checked as it comes)
      const r = await fetch(LICHESS + `/api/study/by/${encodeURIComponent(mem.user)}/export.pgn?${q}`, H); if(!r.ok) throw new Error(r.status);
      const want = new Map(old.map(x=>[x.id, x])); let buf = '', id = '', ps = []; const end = async()=>{ const x = want.get(id); if(x && ps.length){ want.delete(id); await put(x, ps.join('\n\n')); } ps = []; };
      const take = async all=>{ const A = buf.split(/\n\s*\n(?=\[Event )/); buf = all ? '' : A.pop(); for(const p of A){ const m = p.match(/^\[(?:ChapterURL|Site) "[^"]*\/study\/(\w{8})/m); if(!m) continue; if(m[1]!==id){ await end(); id = m[1]; } ps.push(p); } if(all) await end(); };
      const rd = r.body.getReader(), dec = new TextDecoder(); for(;;){ const { done, value } = await rd.read(); if(!same()) return; if(done) break; buf += dec.decode(value, { stream:true }).replace(/\r/g, ''); await take(false); } await take(true);
      for(const x of want.values()) await put(x, '');   // (nothing in it)
    } else for(const x of old){ const r = await fetch(LICHESS + `/api/study/${x.id}.pgn?${q}`, H); if(!r.ok) throw new Error(r.status); await put(x, await r.text()); if(!same()) return; }
    if(same()) repImJob = null;
  }catch(e){ if(same()) repImJob = { err:1 }; }
  if(repImMem!==mem) return;
  { const ids = new Set((mem.list || []).map(x=>x.id)); for(const id of Object.keys(mem.by)) if(!ids.has(id)) delete mem.by[id]; } repXDb('readwrite', s=>s.put(mem, 'studies')).catch(()=>{});
  repImShow(); if(!repImJob) repImCheck();   // (your repertoire changed meanwhile: again)
}
const repImNote = ()=>!repImJob ? '' : repImJob.err ? "Lichess didn't answer: not all checked" : `Checking ${Math.min(repImJob.n + 1, repImJob.of)} of ${repImJob.of}…`;
// (the note and a study's mark changed in place: the list isn't drawn again under your finger)
function repImShow(id){
  const n = document.getElementById('repImChk'); if(n) n.textContent = repImNote();
  if(id){ const b = document.querySelector(`[data-study="${id}"]`); if(b) b.querySelector('.rep-op-mv').innerHTML = repImMark(id); }
}
const repImBadge = (n, of)=>!n ? '' : n >= of ? '<span class="rep-badge easy rep-im-in">In your repertoire</span>' : `<span class="rep-badge rep-im-in">${n} in your repertoire</span>`;   // (after its number of lines, a study's or a chapter's)
function repImMark(id){   // (as last counted, while it's counted again)
  const k = repImMem && repImMem.by[id], ch = k && k.ch; if(!ch || !ch.length) return '';
  const of = ch.reduce((a, x)=>a + x.lines, 0); return `<span>${ch.length} ${ch.length > 1 ? 'chapters' : 'chapter'} · ${of} ${of > 1 ? 'lines' : 'line'}</span>${repImBadge(ch.reduce((a, x)=>a + (x.in || 0), 0), of)}`;
}
async function repImImport(){
  const im = rep.im, st = repLoad(), tok = lichessAuth && lichessAuth.studyToken; if(!im.sel || !st.study || !tok) return;
  const pick = im.sel.ch.filter((x, i)=>im.sel.on.has(i)); if(!pick.length) return;
  const say = i=>{ im.busy = pick.length > 1 ? `Importing chapter ${i} of ${pick.length}…` : 'Importing 1 chapter…'; if(screen==='repertoire') render(); }; say(1);
  const H = { Authorization:'Bearer ' + tok }, taken = new Set(['w', 'b'].flatMap(c=>(REPERTOIRE[c] ? REPERTOIRE[c].ch : []).map(n=>n.split(': ').join(' · '))));
  let done = 0, err = '';
  const room = st.studyB ? { w:REP_MAX_CH - repStudyChCount('w'), b:REP_MAX_CH - repStudyChCount('b') } : null, room1 = REP_MAX_CH - repStudyChCount(), took = { w:0, b:0 };   // (Lichess's limit: as many as fit)
  for(const x of pick){
    if(x!==pick[0]) say(pick.indexOf(x) + 1);
    const xc = x.col==='b' ? 'b' : 'w';
    if(room ? took[xc] >= room[xc] : done >= room1){ err = REP_FULL; repRoomOpen = true; if(room) continue; break; }
    let name = x.name, k = 2; while(taken.has(name)) name = `${x.name} (${k++})`; taken.add(name);   // (a name already there: numbered)
    try{ const r = await fetch(LICHESS + `/api/study/${repSid(xc)}/import-pgn`, { method:'POST', headers:Object.assign({ 'Content-Type':'application/x-www-form-urlencoded' }, H), body:new URLSearchParams({ pgn:x.pgn, name, orientation:x.col==='b' ? 'black' : 'white', variant:'standard' }) });
      if(r.ok){ done++; took[xc]++; repUnhide(xc, x.pgn); } else err = `${r.status} ${(await r.text()).slice(0, 200)}`; }catch(e){ err = e.message; }
  }
  if(done) stat('rep', { a:'import', n1:done });
  for(const sid of (st.blank || []).slice()) if((sid===repSid('w') && took.w) || (sid===repSid('b') && took.b)){ st.blank = st.blank.filter(x=>x!==sid); await repDropBlank(sid, H); }
  repStudyNote = done ? `${done} ${done > 1 ? 'chapters' : 'chapter'} imported to your Lichess study.${err ? ' Not all: ' + err : ''}` : `Not imported: ${err}`;
  st.studyAt = 0; repSave();   // (said until your lines are read back: then straight to Repertoire)
  for(let i = 0; i < 100 && repSyncing; i++) await new Promise(r=>setTimeout(r, 100));   // (a sync under way: after it, read again)
  try{ await repSyncStudy(true); if(done) repActComplete(); }catch(e){}
  im.busy = ''; im.sel = null; const here = screen==='repertoire' && rep.view==='import'; if(rep.view==='import') rep.view = 'review'; if(screen==='repertoire') render(); if(here) pageTop();
}
function renderRepImport(){
  const app = document.getElementById('app'), im = rep.im = rep.im || { path:[], q:'' }, cat = openingCatalog();
  if(/poptool/.test(location.search + location.hash)) im.popTool = true;   // (?poptool: the owner's tool to make the shipped order)
  im.src = im.src || 'open';
  if(im.src==='games') return renderRepImportGames(app, im);
  if(im.src!=='open') return renderRepImportFrom(app, im);
  let node = cat.root; for(const l of im.path){ const k = node.go.get(l); if(!k){ im.path = []; node = cat.root; break; } node = k; }
  const q = im.q.trim(), words = repFold(q).split(/\s+/).filter(Boolean);
  const near = n=>{ const f = repFold(n), t = repFold(q); return f===t ? 0 : f.startsWith(t) ? 1 : 2; };   // (the name typed first, then those starting with it: the Slav Defense before the Semi-Slav's)
  const hits = words.length && q.length >= 2 ? [...cat.best.keys()].filter(n=>{ const f = repFold(n); return words.every(w=>f.includes(w)); }).sort((a, b)=>near(a) - near(b) || a.localeCompare(b)).slice(0, 60) : null;
  // (the families, for one colour: the openings that colour chooses (White's Italian, Black's Sicilian); then, at every
  // level, the most played first (how often its move is played on Lichess, all levels), once they're all in)
  const nodeOf = nm=>{ let n = cat.root; const i = nm.indexOf(': '), lv = [i < 0 ? nm : nm.slice(0, i)].concat(i < 0 ? [] : nm.slice(i + 2).split(', ')); for(const l of lv){ n = n.kids.get(l); if(!n) return null; } return n; };
  let rows = hits ? hits.map(nodeOf).filter(Boolean) : node.list;
  const games = k=>{ const d = k.pre && opPop.get(k.pre.split(' ').slice(0, 4).join(' ')); return d ? d[k.last] || 0 : null; };
  // (of the games reaching the line it goes on from (the start: all), how many reach it: as in the lines' "· <1%", the
  // list's order)
  const all = (()=>{ const d = opPop.get(EXPLORER_START.split(' ').slice(0, 4).join(' ')); return d ? Object.values(d).reduce((a, b)=>a + b, 0) : 0; })();
  const pct = k=>{ const t = k.up ? games(k.up) : all, n = games(k); if(!t || n==null) return ''; const v = 100 * n / t; return v < 1 ? '<1%' : Math.round(v) + '%'; };
  // (the numbers ship with the app: asked of Lichess only for a position they miss, when signed in)
  const miss = [...new Set(rows.filter(k=>k.pre && games(k)==null).map(k=>k.pre))], need = lichessAuth && lichessAuth.token ? miss : [];
  if(need.length) opPopAsk(need);
  if(!miss.length) rows = rows.map((k, i)=>[k, games(k), i]).sort((a, b)=>(b[1] || 0) - (a[1] || 0) || a[2] - b[2]).map(x=>x[0]);
  // (a row: tapped, its line opens (a name of no line of its own: a level down); its variations, a level down)
  const row = (label, name, sans, kids, n, fresh, pc)=>`<div class="rep-op-row">
      <button class="rep-op-main" ${name ? `data-add="${escHtml(name)}"` : kids ? `data-go="${escHtml(name)}"` : ''}><span class="rep-op-name">${escHtml(label)}${pc ? `<span class="rep-op-pct"> · ${pc}</span>` : ''}</span>${sans ? `<span class="rep-op-mv">${repMoveHtml(sans, 0, -1, fresh)}</span>` : ''}${sans ? (h=>h.length ? `<span class="rep-op-note">${h.length > 1 ? 'In your White and Black repertoires' : h[0]==='w' ? 'In your White repertoire' : 'In your Black repertoire'}</span>` : '')(['w', 'b'].filter(c=>repHasLine(c, sans))) : ''}</button>
      ${kids ? `<button class="title-chip rep-op-go" data-go="${escHtml(name)}" aria-label="Its variations">${n} ›</button>` : ''}</div>`;
  const list = (need.length ? `<p class="rep-sub">Ordering by popularity… ${need.length} to go</p>` : '') + (hits ? (rows.length ? rows.map(k=>row(k.full, k.name, k.sans, false, 0, k.up ? k.up.sans.length : 0, pct(k))).join('') : '<p class="rep-sub">No opening by that name.</p>')
    : rows.map(k=>row(k.label, k.name, k.sans, k.list.length > 0, k.count, k.up ? k.up.sans.length : 0, pct(k))).join(''));
  const crumbs = im.path.length && !hits ? `<p class="rep-op-path"><button class="rep-op-crumb" data-up="0">Openings</button>${im.path.map((l, i)=>{ const t = escHtml((cat.byName.get(l) || { label:l }).label); return ` › ${i < im.path.length - 1 ? `<button class="rep-op-crumb" data-up="${i + 1}">${t}</button>` : t}`; }).join('')}</p>` : '';
  app.innerHTML = `
    <div class="title-row">
      <button class="icon-btn back keep" id="repImBack" aria-label="Back">${BACK_ARROW}</button>
      <h1>Import</h1>
    </div>
    <div class="rep-review rep-import">
      ${repImTabs(im)}
      ${!im.path.length && !im.q ? repDepthHtml() : ''}
      <input class="cc-field rep-op-q" id="repOpQ" type="search" autocomplete="off" spellcheck="false" placeholder="Search openings" aria-label="Search openings" value="${escHtml(im.q)}">
      ${crumbs}
      <div class="rep-op-list">${list}</div>
      ${repOpPopTool()}
    </div>`;
  const on = (id, f)=>{ const el = document.getElementById(id); if(el) el.onclick = f; };
  on('repImBack', ()=>{ if(im.path.length && !im.q){ im.path.pop(); render(); return; } im.q = ''; rep.view = 'review'; render(); });   // (a level up; from a search or the families: Review)
  app.querySelectorAll('[data-rep-cancel]').forEach(b=>b.onclick = ()=>{ const k = b.dataset.repCancel; if(rep.cancelAsk!==k){ rep.cancelAsk = k; render(); return; } repCancelBuild(k); });   // (Cancel, then Confirm)
  app.querySelectorAll('[data-rep-drop]').forEach(b=>b.onclick = ()=>{ const k = b.dataset.repDrop; if(rep.dropAsk!==k){ rep.dropAsk = k; render(); return; } rep.dropAsk = null; repSetDepth(k, -1); });   // (Remove, then Confirm)
  app.querySelectorAll('[data-rep-depth]').forEach(b=>b.onclick = ()=>{ const i = b.dataset.repDepth.lastIndexOf('|'); repSetDepth(b.dataset.repDepth.slice(0, i), +b.dataset.repDepth.slice(i + 1)); });
  repImWire(app, im); repOpPopWire(); repImScroll(im);
  const inp = document.getElementById('repOpQ');
  if(inp){ inp.oninput = ()=>{ im.q = inp.value; const at = inp.selectionStart; render(); const i2 = document.getElementById('repOpQ'); if(i2){ i2.focus(); try{ i2.setSelectionRange(at, at); }catch(e){} } }; if(im.focus){ im.focus = false; inp.focus(); } }
  app.querySelectorAll('[data-go]').forEach(b=>b.onclick = ()=>{ im.path.push(b.dataset.go); render(); window.scrollTo(0, 0); });
  app.querySelectorAll('[data-up]').forEach(b=>b.onclick = ()=>{ im.path = im.path.slice(0, +b.dataset.up); render(); });
  app.querySelectorAll('[data-add]').forEach(b=>b.onclick = e=>{ e.stopPropagation(); const name = b.dataset.add, sans = cat.best.get(name); if(!sans) return;
    const g = new Chess(); sans.slice(0, -1).forEach(m=>g.move(m));
    const c = sans.length % 2 ? 'w' : 'b';   // (the side that played its last move; the line's flip button for the other)
    const op = { id:'o|' + c + '|' + name, kind:'open', c, name, sans:sans.slice(), k:repKey(g.fen()), san:sans[sans.length - 1], replies:{}, n:0 };
    delete repLoad().prop[op.id];   // (picked from the list: its own moves, not the ones last played after it)
    im.y = window.scrollY; rep.view = 'line'; xpBar.shown = null; rep.lv = { id:op.id, op, ply:sans.length }; render(); });
}
const repImTabs = im=>`<div class="rep-im-tabs">${[['open', 'Openings'], ['games', 'Games'], ['study', 'Study']].map(([k, l])=>`<button class="title-chip${im.src===k ? ' on' : ''}" data-src="${k}">${l}</button>`).join('')}</div>`;
function repImWire(app, im){
  app.querySelectorAll('[data-src]').forEach(b=>b.onclick = ()=>{ if(im.src!==b.dataset.src) im.sel = null; im.src = b.dataset.src; im.err = ''; render(); });   // (another tab: not the chapters picked in this one)
}
// (a study or a PGN: where it comes from, then its chapters to tick, then Import)
// Game proposals you skipped (a reply you have no line for, a place you left your line), both colours: listed in
// Import › Games, not in Repertoire, until more games against them
// Replies worth preparing: at their turn in your line, reached by one of your games or more (up to move 12), the
// engine's best reply (as deep as the board's arrows: repCheckAll, st.eng on this device) and the most played one
// (everyone on Lichess), when your repertoire doesn't answer it and your games haven't met it. Proposed in Repertoire like
// your games' replies (the same id: met later, they merge), ranked by how likely you are to meet it (your games reaching
// it times its share); skipped, it waits in Import › Games, until your games meet it. `need`: positions still being
// looked at.
let repPopMemo = null;
function repPopGaps(){
  const gs = repGameStats(), list = []; let need = 0;
  const tok = !!(lichessAuth && lichessAuth.token);   // (without Lichess, the engine's best alone)
  // (the same games' reading, repertoire and numbers: the list as last time; a line added or removed, read again)
  const st = repLoad(), key = [gs.n, repDataVer, popCache.size, Object.keys(st.eng || {}).length, repLinesVer, st.lines.length, (st.rm || []).length].join('|');
  if(repPopMemo && repPopMemo.gs===gs && repPopMemo.key===key && !repPopMemo.need) return repPopMemo;
  for(const o of Object.values(gs.oreach || {})){ if(o.sans.length > 23) continue;
    const pop = tok ? movePopularity(o.fen) : null; if(tok && !pop){ need++; continue; }
    const st0 = repLoad(), eng = st0.engV===2 && (st0.eng || {})[o.c + '|' + o.k]; if(!eng){ need++; continue; }
    const mine = repMoves(o.c, o.k).map(x=>x[0]), best = eng[0] && eng[0][0], top = pop ? pop.top[0] : null;
    for(const san of new Set([best, top].filter(Boolean))){
      if(o.faced[san] || mine.includes(san)) continue;
      const sh = pop ? pop.pct[san] || 0 : undefined, why = san===best && san===top ? 'both' : san===best ? 'best' : 'top';   // (why: the engine's best, the most played, or both)
      list.push({ id:o.c + '|' + o.k + '|' + san, kind:'gap', c:o.c, k:o.k, san, sans:o.sans.concat(san), replies:{}, n:0, pop:sh, popTop:true, exp:o.n * (sh ?? 100) / 100, why }); } }
  return repPopMemo = { gs, key, list:list.sort((a, b)=>b.exp - a.exp), need };
}
// Why a reply not answered in your games is proposed: the engine's best there, the most played, or both (none: met
// and answered, or one of your own moves)
function repWhy(x){
  if(x.why) return x.why;
  const ck = repLoad().chk[x.id]; if(!ck || !ck.show || x.kind==='dev') return null;
  if(ck.why==='weak') return 'weak';
  const st = repLoad(), e = (st.engV===2 && st.eng || {})[x.c + '|' + x.k], g = new Chess(); x.sans.slice(0, -1).forEach(m=>g.move(m));
  const pop = lichessAuth && lichessAuth.token ? movePopularity(g.fen()) : null, best = e && e[0] ? e[0][0]===x.san : ck.why==='best', top = !!(pop && pop.top && pop.top[0]===x.san);
  return best && top ? 'both' : best ? 'best' : top ? 'top' : ck.why || null;
}
function repSkippedGames(){
  const st = repLoad(); repOffers();   // (its skips in today's form)
  return repCandidates().filter(x=>st.chk[x.id] && !repChkDue(st, x) && st.chk[x.id].show && st.skip.some(k=>k.id===x.id && k.n >= x.n)).sort((a, b)=>(b.exp ?? b.n) - (a.exp ?? a.n));
}
// An opening from your games, new for its colour, that your repertoire has for the other: all its moves there
// The first of these moves your repertoire of that colour doesn't have (from there, what Add puts in), or none
// (repFresh: where the moves shown in white start: there, or the first move when the line makes a chapter of its own)
const repFresh = (x, line, firstNew)=>firstNew < 0 || firstNew >= 1e9 ? 1e9 : (x.kind==='open' ? repOpenPlace(x, line, firstNew) : repPropPlace(x)).i < 0 ? 0 : firstNew;
const repOpOf = (c, o)=>{ const g = new Chess(); o.sans.slice(0, -1).forEach(m=>g.move(m)); return { id:'o|' + c + '|' + o.name, kind:'open', c, name:o.name, sans:o.sans.slice(), k:repKey(g.fen()), san:o.sans[o.sans.length - 1], replies:{}, n:0 }; };
const repHasLine = (c, sans)=>{ const h = new Chess(); for(const m of sans){ if(!repMoves(c, repKey(h.fen())).some(x=>x[0]===m && x[1]!==2)) return false; h.move(m); } return true; };
document.addEventListener('click', e=>{ if(e.target.closest && e.target.closest('[data-rep-connect]')) openConnect(); });   // (the trainer's Connect: the popup)
// Import › Games' Skipped sections, each colour's: open or folded (folded at first), as you left them on this device
function repSkipOpen(c, v){ const k = 'cst.repSkipOpen.' + c; repSkipOpen.m = repSkipOpen.m || {};
  try{ if(v!==undefined){ localStorage.setItem(k, v ? '1' : ''); return v; } return localStorage.getItem(k)==='1'; }catch(e){ if(v!==undefined) repSkipOpen.m[c] = v; return !!(v ?? repSkipOpen.m[c]); } }
// (back from a line opened in Import's lists: the list where you left it)
const repImScroll = im=>{ if(im.y!=null){ const y = im.y; im.y = null; requestAnimationFrame(()=>window.scrollTo(0, y)); } };
// Your games' proposals (Import › Games, not Repertoire) as a repertoire of their own, by colour and opening (the line's own opening name),
// each opening's lines as a tree, each with why it's proposed; your games counted at opening only
const REP_CAUSE = { off:'Off your line', weak:'Weak answer', common:'Worth preparing' };
const repCause = x=>x.kind==='dev' ? 'off' : (repLoad().chk[x.id] || {}).why==='weak' ? 'weak' : 'common';
function repGamesTree(xs){
  const ops = new Map();
  for(const x of xs){ const nm = openingOf(x.sans) || 'Other lines', i = nm.indexOf(': '), op = i < 0 ? nm : nm.slice(0, i), ch = '';   // (one tree per opening: variations' names don't follow their moves ("Ruy Lopez: Exchange Variation" after 3…a6))
    if(!ops.has(op)) ops.set(op, new Map()); const chs = ops.get(op); if(!chs.has(ch)) chs.set(ch, []); chs.get(ch).push(x); }
  const n = l=>l.reduce((s, x)=>s + (x.n || 0), 0), by = (a, b)=>(b.n || 0) - (a.n || 0) || (b.exp ?? 0) - (a.exp ?? 0);
  return [...ops].map(([op, chs])=>{ const cs = [...chs].map(([ch, l])=>({ ch, l:l.sort(by), n:n(l) })).sort((a, b)=>(a.ch ? 1 : 0) - (b.ch ? 1 : 0) || b.n - a.n);
    return { op, chs:cs, n:cs.reduce((s, c)=>s + c.n, 0) }; }).sort((a, b)=>b.n - a.n || a.op.localeCompare(b.op));
}
function repGamesHtml(xs){
  const cnt = n=>n ? `<span class="rep-op-pct"> · ${n} ${n > 1 ? 'games' : 'game'}</span>` : '';
  // (a variation's lines as a tree, as Repertoire's: a row from where a line leaves the one above, to its end or where
  // another leaves it; a row ending on a proposal opens it, with its badge; the moves already yours muted)
  const lines = l=>{ const root = { kids:[] }, out = [];
    for(const x of l){ let n = root; x.sans.forEach((m, i)=>{ let c = n.kids.find(k=>k.m===m); if(!c){ c = { m, i, kids:[], props:[] }; n.kids.push(c); } n = c; }); n.props.push(x); }
    const first = n=>n.props[0] || n.kids.map(first).find(Boolean);
    const chain = (n, d)=>{ const sans = [], from = n.i; let cur = n;
      for(;;){ sans[cur.i] = cur.m; if(cur.props.length || cur.kids.length!==1) break; cur = cur.kids[0]; }
      const y = first(cur), mv = `<span class="rep-op-mv">${repMoveHtml(sans, from, -1, repFresh(y, y.sans, y.sans.length - 1))}</span>`;
      if(!cur.props.length) out.push(`<div class="rep-branch" style="--d:${d}"><p class="rep-gl rep-gl-pre">${mv}</p></div>`);
      cur.props.forEach(x=>{ const k = repCause(x); out.push(`<div class="rep-branch" style="--d:${d}"><button class="rep-gl" data-gskip="${escHtml(x.id)}">${mv}<span class="rep-badge rep-cause ${k}">${REP_CAUSE[k]}</span></button></div>`); });
      cur.kids.forEach(k=>chain(k, d + 1)); };
    root.kids.forEach(k=>chain(k, 0)); return out.join(''); };
  return repGamesTree(xs).map(o=>`<div class="card rep-op"><h3 class="rep-hs">${escHtml(o.op)}${cnt(o.n)}</h3>${o.chs.map(c=>c.ch ? `<div class="rep-ch"><h4 class="rep-hch">${escHtml(c.ch)}${cnt(c.n)}</h4><div class="rep-lines">${lines(c.l)}</div></div>` : `<div class="rep-lines">${lines(c.l)}</div>`).join('')}</div>`).join('');
}
function renderRepImportGames(app, im){
  const props = myGames.length ? repOffers().filter(x=>!x.skipped) : [], skipped = myGames.length ? repSkippedGames() : [], left = myGames.length ? repChkLeft() : 0;
  const body = !myGames.length ? `<p class="rep-sub">Connect your Lichess or Chess.com account to see them here.</p>${connectNeeded() ? `<div class="actions-row rep-im-go"><button class="btn" data-rep-connect>Connect</button></div>` : ''}`
    : !props.length && !skipped.length ? (left ? '' : `<p class="rep-sub">Nothing to examine: your games follow your repertoire.</p>`)
    : ['w', 'b'].map(c=>{ const pr = props.filter(x=>x.c===c), sk = skipped.filter(x=>x.c===c), open = repSkipOpen(c); if(!pr.length && !sk.length) return '';
      return `<h2 class="rep-hc">${c==='w' ? 'White' : 'Black'}</h2>${repGamesHtml(pr)}${sk.length ? `<button class="rep-fold" data-fold="${c}" aria-expanded="${open}"><span>Skipped</span><span class="rep-op-pct">${sk.length}</span><span class="rep-chev" aria-hidden="true"></span></button>${open ? repGamesHtml(sk) : ''}` : ''}`; }).join('');
  app.innerHTML = `
    <div class="title-row">
      <button class="icon-btn back keep" id="repImBack" aria-label="Back">${BACK_ARROW}</button>
      <h1>Import</h1>
    </div>
    <div class="rep-review rep-import rep-games">
      ${repImTabs(im)}
      <p class="rep-sub rep-games-why">Where you didn't follow your repertoire, and your opponents' moves worth preparing for or punishing.</p>
      ${left ? `<p class="rep-sub rep-checking">Checking ${left} more ${left > 1 ? "positions" : "position"} of your games…</p>` : ''}
      ${body}
    </div>`;
  repImWire(app, im); repImScroll(im);
  const on = (id, f)=>{ const el = document.getElementById(id); if(el) el.onclick = f; };
  on('repImBack', ()=>{ rep.view = 'review'; render(); });
  app.querySelectorAll('[data-fold]').forEach(b=>b.onclick = ()=>{ const c = b.dataset.fold, y = b.getBoundingClientRect().top; repSkipOpen(c, !repSkipOpen(c)); render();
    const nb = document.querySelector(`[data-fold="${c}"]`); if(nb) window.scrollBy(0, nb.getBoundingClientRect().top - y); });
  app.querySelectorAll('[data-gskip]').forEach(b=>b.onclick = ()=>{ const x = repPropById(b.dataset.gskip); if(!x) return;
    im.y = window.scrollY; rep.view = 'line'; xpBar.shown = null; rep.lv = { id:x.id, ply:x.sans.length - (x.kind==='dev' ? 1 : 0), from:'import' }; render(); window.scrollTo(0, 0); });
}
function renderRepImportFrom(app, im){
  const st = repLoad(), canWrite = !!(st.study && lichessAuth && lichessAuth.studyToken);
  if(im.src==='study' && lichessAuth && !im.studies) repImStudies(); else if(im.src==='study' && !im.sel && !(repImJob && repImJob.err)) repImCheck();
  const chRows = im.sel ? im.sel.ch.map((x, i)=>`<button class="rep-op-row rep-im-ch${im.sel.on.has(i) ? ' on' : ''}" data-ch="${i}"><span class="rep-im-box" aria-hidden="true"></span><span class="rep-op-main"><span class="rep-op-name">${escHtml(x.name)}</span><span class="rep-op-mv"><span>${x.col==='b' ? 'Black' : 'White'} · ${x.lines} ${x.lines > 1 ? 'lines' : 'line'}</span>${repImBadge(repImIn(x), x.lines)}</span></span></button>`).join('') : '';
  const n = im.sel ? im.sel.on.size : 0;
  // (what Import needs: your repertoire study, signed in with Lichess and studies allowed; asked at Import, the forms
  // open to all; what you pasted kept through the sign-in)
  const gate = `<p class="rep-sub">${repMaking ? escHtml(repMaking) : /couldn't be made/.test(repStudyNote) ? escHtml(repStudyNote) : !lichessAuth ? 'Imports go into a repertoire study of your own on Lichess: sign in with Lichess first.' : !lichessAuth.studyToken ? 'Imports go into your repertoire study on Lichess: allow studies first.' : 'Imports go into your repertoire study on Lichess: create it first.'}</p><div class="actions-row rep-im-go"><button class="btn" id="repImStudy"${repMaking ? ' disabled' : ''}>${!lichessAuth ? 'Sign in with Lichess' : !lichessAuth.studyToken ? 'Allow studies' : 'Create my study'}</button></div>`   /* (signed in before studies were asked for: asked now) */;
  const body = im.busy ? `<p class="rep-sub">${escHtml(im.busy)}</p>`
    : im.sel ? `<p class="rep-op-path"><button class="rep-op-crumb" id="repImBackSrc">Studies</button> › ${escHtml(im.sel.title)}</p>
        <div class="rep-op-list">${im.sel.ch.length > 1 ? `<button class="rep-op-row rep-im-ch rep-im-all${im.sel.on.size===im.sel.ch.length ? ' on' : ''}" id="repImAll"><span class="rep-im-box" aria-hidden="true"></span><span class="rep-op-main"><span class="rep-op-name">All chapters</span></span></button>` : ''}${chRows}</div>
        ${canWrite ? `<div class="actions-row rep-im-go"><button class="btn" id="repImGo" ${n ? '' : 'disabled'}>${n ? `Import ${n} ${n > 1 ? 'chapters' : 'chapter'}` : 'Tick the chapters to import'}</button></div>` : gate}`
    : im.src==='study' ? `<div class="rep-im-link"><input class="cc-field" id="repImLink" type="url" autocomplete="off" spellcheck="false" placeholder="A study's link" aria-label="A study's link" value="${escHtml(im.link || '')}"><button class="title-chip" id="repImOpen" data-no-i18n>${L({ en:'Open', fr:'Ouvrir', de:'Öffnen', es:'Abrir', it:'Apri' })}</button></div>
        ${im.err ? `<p class="rep-sub">${escHtml(im.err)}</p>` : ''}
        <h3 class="rep-hs rep-im-hs"><span>Your studies</span>${lichessAuth ? `<span class="rep-im-chk" id="repImChk" role="status">${repImNote()}</span>` : ''}</h3>
        ${!lichessAuth ? '<p class="rep-sub">Sign in with Lichess to see your studies.</p>' : im.studies==='loading' ? '<p class="rep-sub">Looking…</p>' : !im.studies.length ? '<p class="rep-sub">No other study of yours.</p>'
          : `<div class="rep-op-list">${im.studies.map(x=>`<div class="rep-op-row"><button class="rep-op-main" data-study="${escHtml(x.id)}"><span class="rep-op-name">${escHtml(x.name)}</span><span class="rep-op-mv rep-im-st">${repImMark(x.id)}</span></button></div>`).join('')}</div>`}`
    : '';
  app.innerHTML = `
    <div class="title-row">
      <button class="icon-btn back keep" id="repImBack" aria-label="Back">${BACK_ARROW}</button>
      <h1>Import</h1>
    </div>
    <div class="rep-review rep-import">
      ${repImTabs(im)}
      ${body}
    </div>`;
  repImWire(app, im);
  const on = (id, f)=>{ const el = document.getElementById(id); if(el) el.onclick = f; };
  on('repImBack', ()=>{ if(im.sel){ im.sel = null; render(); return; } rep.view = 'review'; render(); });
  on('repImBackSrc', ()=>{ im.sel = null; render(); });
  on('repImStudy', async ()=>{ const tok = lichessAuth && lichessAuth.studyToken; if(!tok){ try{ sessionStorage.setItem('cst.repIm', JSON.stringify({ src:im.src, link:im.link || '' })); }catch(e){} lichessLogin(!!googleAuth, 'study:read study:write', 'welcome'); return; } await repCreateStudy(); render(); });   // (as the welcome's: signed in, your study made, back here)
  on('repImOpen', ()=>{ const v = (document.getElementById('repImLink') || {}).value || ''; im.link = v; const m = v.match(/study\/([A-Za-z0-9]{8})/); if(!m){ im.err = "That isn't a Lichess study's link."; render(); return; } repImLoadStudy(m[1]); });
  app.querySelectorAll('[data-study]').forEach(b=>b.onclick = ()=>repImLoadStudy(b.dataset.study));
  on('repImAll', ()=>{ { const all = im.sel.ch.map((x, i)=>i), fresh = all.filter(i=>!repImDone(im.sel.ch[i]) || !repImYours(im.sel.ch[i])), to = fresh.length ? fresh : all; im.sel.on = to.every(i=>im.sel.on.has(i)) ? new Set() : new Set(to); } render(); });   // (all ticked: none; else all, those yours already left out unless they all are)
  app.querySelectorAll('[data-ch]').forEach(b=>b.onclick = ()=>{ const i = +b.dataset.ch; im.sel.on.has(i) ? im.sel.on.delete(i) : im.sel.on.add(i); render(); });
  on('repImGo', ()=>repImImport());
}
// The line screens' text (Your line, Edit, Proposition, Import line): its first line on the panel's top line, then an
// item a row, four lines in all; more: cut, a toggle by the first line showing it all, grown up over the moves and board
function repTxtHtml(ls, open){
  return `<div class="rep-txt"><div class="rep-txt-in${open ? ' open' : ''}"><div class="rep-top"><p class="prompt rep-prompt1">${ls[0] || ''}</p><button class="icon-btn rep-more" id="repMore" style="display:none" aria-label="${open ? 'Show less' : 'Show all'}" title="${open ? 'Show less' : 'Show all'}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${open ? 'M4 6l4 4 4-4' : 'M4 10l4-4 4 4'}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div><div class="rep-rows">${ls.slice(1).map(t=>`<div class="rep-row"><span>${t}</span></div>`).join('')}</div></div></div>`;
}
function repTxtWire(state){
  const more = document.getElementById('repMore'), box = document.querySelector('.rep-txt-in'); if(!more || !box) return;
  more.style.display = state.open || box.scrollHeight > box.clientHeight + 2 ? '' : 'none'; more.onclick = ()=>{ state.open = !state.open; render(); };
}
function renderRepSee(){
  // one of your lines, as in the drills: the study's comment and marks (the Comment toggle, shared with the drills),
  // the next move of the line; Lichess, Explore, ◀ ▶
  const app = document.getElementById('app'), st = repLoad(), o = st.o, vw = rep.vw;
  if(!vw){ rep.view = 'review'; return renderRepReview(); }
  const line = vw.line, ply = vw.ply = Math.max(0, Math.min(vw.ply, line.length)), c = vw.c;
  const g = new Chess(); let last = null, lastM = null;
  line.slice(0, ply).forEach(m=>{ const k = repKey(g.fen()); lastM = repMoves(c, k).find(x=>x[0]===m); last = g.move(m); });
  const own = repSameStudy(c, lastM, vw.ch);   // (a move this line shares with another opening: not that one's word)
  const fen = g.fen(), top = c==='b' ? 'w' : 'b', marks = own ? repMarks(c, fen) : [];
  const hush = (vw.auto || vw.pend) && line[ply] && fen.split(' ')[1]!==c;   // (their move about to be played for you: not this position's comment and marks)
  const note = !hush && own && lastM && lastM[2] >= 0 ? repComment(c, lastM) : '';
  const nx = line[ply], mine = fen.split(' ')[1]===c;
  // the position's evaluation in the bar, as on the other line screens; in the panel, the opening it's in
  const ev = explorerEval(fen, EXPLORER_MS), done = ev && !evalFailed(ev) && ev.lines.length ? ev.lines[0] : null, live = !ev ? explorerLive[fen] : null, cur = done || live;
  const info = cur ? toWhitePerspective(cur, fen) : null;
  if(info){ vw.lastPct = info.mate===0 ? (fen.split(' ')[1]==='b' ? 99 : 1) : cpToPct(info.cp, info.mate); vw.lastInfo = info; }
  const pct = vw.lastPct ?? 50, opening = openingOf(line.slice(0, ply));
  const prompt = opening ? escHtml(opening.replace(': ', ' · ')) : ply ? '' : 'Starting position';

  const lichess = `https://lichess.org/analysis/pgn/${line.slice(0, ply).map(m=>encodeURIComponent(m.replace(/[+#]/g, ''))).join('_')}?color=${c==='b' ? 'black' : 'white'}#${ply}`;
  const none = !note && !marks.length, notes = repLineHasNotes(c, line);
  app.innerHTML = `
    <div class="title-row">
      <button class="icon-btn back keep" id="repSeeBack" aria-label="Back">${BACK_ARROW}</button>
      <h1>Your line</h1>
      <button class="title-chip" id="repSeeEdit">Edit</button>
    </div>
    <div class="posbar"><div class="pos-title">${repSeeChapter(vw)}</div></div>
    <div class="stage"><div class="board-col">${explorerHbarHtml(info || vw.lastInfo, pct, c==='b', false)}${repPlayer(fen, top)}<div class="board-outer"><div class="board" id="board"></div><svg class="arrows" id="arrows" viewBox="0 0 480 480"></svg></div>${repPlayer(fen, top==='w' ? 'b' : 'w')}</div></div>
    ${REP_SIDES_ROOM}
    ${stackedPanel(`
      ${repMvIn(repMoveHtml(line, 0, ply - 1, vw.from || 0))}
      ${repTxtHtml([prompt].concat(o.comment && note ? [`<span class="rep-q">${escHtml(note)}</span>`] : []), vw.open)}
      <div class="actions-row xp-nav">
        <a class="btn secondary lichess-open icon-only xp-li" href="${lichess}" target="_blank" rel="noopener" aria-label="Analyze on Lichess" title="Analyze on Lichess">${LICHESS_LOGO}</a><button class="icon-btn" id="repSeeXp" aria-label="Explore" title="Explore">${SIDE_ICONS.explorer}</button>${notes ? `<button class="icon-btn rep-pop rep-tg${o.comment ? ' on' : ''}${none ? ' rep-none' : ''}" id="repSeeCm" aria-pressed="${!!o.comment}" aria-label="Comment and marks" title="Comment and marks">${REP_ICONS.comment}</button>` : '<span class="icon-btn rep-gap" aria-hidden="true"></span>'}
        <span class="xp-steps"><span class="icon-btn rep-gap" aria-hidden="true"></span><button class="icon-btn" id="repSeePrev" aria-label="Previous move" ${ply ? '' : 'disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 3L5 8l6 5z" fill="currentColor"/></svg></button><button class="icon-btn" id="repSeeNext" aria-label="Next move" ${ply < line.length ? '' : 'disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l6 5-6 5z" fill="currentColor"/></svg></button></span>
      </div>`, [])}`;
  renderBoard(document.getElementById('board'), boardObjFromGame(g), last ? { squares:[last.from, last.to] } : null, {});
  if(last) repMoveBadge((()=>{ const h = new Chess(); line.slice(0, ply - 1).forEach(m=>h.move(m)); return h.fen(); })(), last);
  { const svg = document.getElementById('arrows'), list = [], rings = [];
    if(o.comment && !hush) for(const m of marks){ const col = REP_MARK[m[0]] || REP_MARK.G; m.length > 3 ? list.push({ from:m.slice(1, 3), to:m.slice(3, 5), color:col }) : rings.push({ sq:m.slice(1, 3), col }); }
    drawArrows(svg, list, 'rs_');
    svg.insertAdjacentHTML('beforeend', rings.map(({ sq, col })=>{ const q = squareCenter(sq); return `<circle cx="${q.x}" cy="${q.y}" r="26" fill="none" stroke="${col}" stroke-width="5" opacity=".85" filter="url(#rs_sh)"/>`; }).join('')); }
  const li = app.querySelector('.layer:not(.ghost) .xp-li') || app.querySelector('.xp-li'); if(li && li.offsetHeight) app.style.setProperty('--xp-btn-h', li.offsetHeight + 'px');
  repTxtWire(vw); xpBarEase(pct);   // (the bar eased to its reading, as on the other line screens)
  const mvEl = document.getElementById('repMv');
  if(mvEl){ const cm = mvEl.querySelector('.rep-cur'); if(cm) repMvTo(mvEl, cm); repMvFade(mvEl);
    mvEl.querySelectorAll('[data-ply]').forEach(b=>b.onclick = ()=>{ vw.ply = +b.dataset.ply; render(); }); }
  const on = (id, f)=>{ const el = document.getElementById(id); if(el) el.onclick = f; };
  const step = dl=>{ const n = Math.max(0, Math.min(line.length, ply + dl)); if(n===ply) return; vw.ply = n;
    if(dl > 0){ const mv = new Chess(fen).move(line[ply]); if(mv) repSlide(mv); } render(); };
  on('repSeeBack', ()=>{ rep.view = 'review'; render(); });
  on('repSeeEdit', ()=>{ rep.view = 'line'; xpBar.shown = null; rep.lv = { edit:vw, ply, ply0:ply, pr:{ line:line.slice(), auto:false } }; render(); });
  on('repSeePrev', ()=>step(-1)); on('repSeeNext', ()=>step(1));
  on('repSeeCm', ()=>{ o.comment = !o.comment; repSave(); render(); });
  on('repSeeXp', ()=>exploreFrom({ fen, sans:line.slice(0, ply), ply, flip:c==='b' }));
  repLineKeys.step = step;
  if(vw.auto){ vw.auto = false; if(nx && !mine){ vw.pend = true; setTimeout(()=>{ vw.pend = false; if(rep.vw===vw && vw.ply===ply) step(1); else if(rep.vw===vw) render(); }, 350); } }
}
// ← and → step through a new line; through a drill's moves so far
const repLineKeys = { step:null }, repDrillKeys = { step:null };
document.addEventListener('keydown', e=>{
  if(screen!=='repertoire' || !rep || rep.view!=='train' || !repDrillKeys.step || e.target.closest('input, select, textarea')) return;
  if(e.key==='ArrowLeft'){ repDrillKeys.step(-1); e.preventDefault(); } else if(e.key==='ArrowRight'){ repDrillKeys.step(1); e.preventDefault(); }
});
document.addEventListener('keydown', e=>{
  if(screen!=='repertoire' || !rep || (rep.view!=='line' && rep.view!=='see') || !repLineKeys.step || e.target.closest('input, select, textarea')) return;
  if(e.key==='ArrowLeft'){ repLineKeys.step(-1); e.preventDefault(); } else if(e.key==='ArrowRight'){ repLineKeys.step(1); e.preventDefault(); }
});
