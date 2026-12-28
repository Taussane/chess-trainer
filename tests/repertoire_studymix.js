// tests/repertoire_studymix.js (node; needs playwright): your own study imported into your repertoire study (as Import ›
// Study puts its chapters there: here put straight into a fake Lichess study), after or before an opening's common lines
// (the Scotch): the same repertoire either way, both kept where they disagree; the Scotch removed: your study's chapters
// kept, the Scotch's gone from Lichess too; read again from the study (another device): the same.
const { chromium, devices } = require('playwright'); const fs=require('fs'),{spawn}=require('child_process');
const path=require('path'); const ROOT=path.join(__dirname,'..'), PORT=8775; const server=spawn('python3',['-m','http.server',String(PORT)],{cwd:ROOT,stdio:'ignore'});
const cj=fs.readFileSync(path.join(ROOT,'vendor/chess.js/chess.js'),'utf8');
const fail=[], check=(name, ok, got)=>{ console.log((ok?'ok   ':'FAIL ')+name+(ok?'':' — got '+JSON.stringify(got))); if(!ok) fail.push(name); };
(async()=>{ await new Promise(r=>setTimeout(r,800)); const b=await chromium.launch(); const res={};
 for(const ORD of ['after','before','generic']){ const p=await (await b.newContext({...devices['Pixel 5']})).newPage();
 p.on('pageerror',e=>fail.push('page error '+e.message));
 await p.route('**/*',r=>{const u=r.request().url(); if(u.includes('rep-starters.json')) return r.fulfill({body:fs.readFileSync(path.join(__dirname,'data/rep-starters-scotch.json'),'utf8'),contentType:'application/json'}); /* (its own Scotch lines, whatever the site's are rebuilt to) */ if(u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if(u.includes('chess.js')) return r.fulfill({body:cj,contentType:'application/javascript'}); return r.abort();});
 await p.goto(`http://localhost:${PORT}/beta/`); await p.waitForFunction(()=>typeof progressLoaded!=='undefined'&&progressLoaded,null,{timeout:60000});
 const r = await p.evaluate(async (ORDER)=>{
  const fake=window.__fake=[{id:'c0xxxxxx',name:'Empty',o:'white',body:'*'}]; let n=1; const id=()=>('c'+(n++)).padEnd(8,'x'), body=t=>t.replace(/^(\[[A-Za-z]+ "[^"]*"\]\s*\n)+/,'').trim();
  const exp=()=>fake.map(ch=>`[Event "R: ${ch.name}"]\n[ChapterName "${ch.name}"]\n[ChapterURL "https://lichess.org/study/abcdefgh/${ch.id}"]\n[Orientation "${ch.o}"]\n\n${ch.body}`).join('\n\n\n');
  const of=window.fetch.bind(window); window.fetch=async(u,o)=>{ u=String(u); if(!/lichess\.org/.test(u)) return of(u,o); const q=o&&typeof o.body==='string'?Object.fromEntries(new URLSearchParams(o.body)):o&&o.body instanceof URLSearchParams?Object.fromEntries(o.body):null;
   if(/\/api\/study\/abcdefgh\.pgn/.test(u)) return {ok:true,status:200,text:async()=>exp()};
   if(/import-pgn/.test(u)){ fake.push({id:id(),name:q.name,o:q.orientation,body:body(q.pgn)}); return {ok:true,status:200,text:async()=>'{}'}; }
   if(o&&o.method==='DELETE'){ const d=u.match(/abcdefgh\/(\w{8})$/), i=fake.findIndex(x=>d&&x.id===d[1]); if(i>=0) fake.splice(i,1); return {ok:i>=0,status:i>=0?204:404,text:async()=>''}; }
   const m=u.match(/abcdefgh\/(\w{8})\/moves/); if(m){ const ch=fake.find(x=>x.id===m[1]); if(!ch) return {ok:false,status:404,text:async()=>''}; ch.body=body(q.pgn); return {ok:true,status:200,text:async()=>'{}'}; }
   return {ok:false,status:404,text:async()=>''}; };
  lichessAuth={username:'me',studyToken:'s'}; const st=repLoad(); st.study='abcdefgh'; repSave(); await repStartersLoad();
  const wait=async()=>{ await new Promise(r=>setTimeout(r,1500)); for(let i=0;i<100&&repSyncing;i++) await new Promise(r=>setTimeout(r,100)); await repSyncStudy(true); await new Promise(r=>setTimeout(r,500)); };
  const addScotch=async()=>{ const s='e4 e5 Nf3 Nc6 d4'.split(' '); repStarterNote('w',s,'Scotch Game',1); repAddLinesBulk('w',repStarterReady('w',s,1),true); await wait(); };
  // (an imported study chapter, as Import › Study puts it in your study: my own Scotch line, 5. Be3 against 4... Bc5 (the starter: 5. Nxc6), and a Ruy Lopez line)
  const imp=async()=>{ fake.push({id:id(),name:'My Scotch',o:'white',body:'1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Bc5 5. Be3 Qf6 6. c3 *'}); fake.push({id:id(),name:'My Ruy',o:'white',body:'1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 *'}); fake.push({id:id(),name:'Same',o:'white',body:'1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Nf6 5. Nxc6 bxc6 6. e5 { keep pressure [%cal Ge5f6] } *'}); fake.push({id:id(),name:'Shorter',o:'white',body:'1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Bc5 5. Nxc6 { trade [%csl Gc6] } *'}); fake.push({id:id(),name:'Longer',o:'white',body:'1. e4 e5 2. Nf3 Nc6 3. d4 Nf6 4. dxe5 Nxe4 5. Bd3 Nc5 6. O-O Ne6 7. Nc3 *'}); const s=repLoad(); s.studyAt=0; repSave(); await repSyncStudy(true); await wait(); };
  if(ORDER==='generic'){ await addScotch();
    const src = ['[Event "Scotch: Chapter 20"]\n[ChapterName "Chapter 20"]\n[Orientation "white"]\n\n1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Nxd4 5. Qxd4 d6 (5... c5 6. Qe3) 6. Nc3 Nf6 7. Bf4 Be7 8. O-O-O O-O *',
      '[Event "Scotch: Chapter 18"]\n[ChapterName "Chapter 18"]\n[Orientation "white"]\n\n1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Nf6 5. Nxc6 bxc6 6. e5 Qe7 7. Qe2 Nd5 8. c4 *'].join('\n\n\n');
    const chs = repImChapters(src, true); rep = { c:'w', view:'import', im:{ path:[], q:'', src:'study', sel:{ ch:chs, on:new Set(chs.map((_, i)=>i)) } } };
    await repImImport(); await wait(); screen = 'repertoire'; rep.view = 'review'; render();
    const heads = [...document.querySelectorAll('.rep-op')].map(c=>[c.querySelector('h3').textContent, [...c.querySelectorAll('h4.rep-hch')].map(h=>h.textContent)]);
    // (your Chapter 20's line opened: its chapter as Repertoire names it, from your study; an opening's own line: from the openings list)
    const open = re=>{ const el = [...document.querySelectorAll('.rep-view')].find(x=>re.test(repViewLines[+x.dataset.vline].p)); el.click(); const t = (document.querySelector('.posbar .pos-title') || {}).innerText || ''; rep.view = 'review'; render(); return t.replace(/\s+/g, ' '); };
    // (the same line drilled: its title as Repertoire names it, never "Chapter 20")
    const drill = re=>{ const ch = repDrillChunks('w').find(x=>re.test(x.key)), pick = repPickChunk; repPickChunk = ()=>ch; rep.view = 'train'; rep.drill = null; render(); const t = document.querySelector('.posbar .pos-title').innerText; repPickChunk = pick; rep.drill = null; rep.view = 'review'; render(); return [ch.ch, t]; };
    const drilled = drill(/Bf4 Be7 O-O-O O-O$/);
    return { heads, drilled, mine:open(/Bf4 Be7 O-O-O O-O$/), theirs:open(/Bc5 Nxc6 dxc6 Qxd8\+ Kxd8 Bc4$/) }; }
  if(ORDER==='after'){ await addScotch(); await imp(); } else { await imp(); await addScotch(); }
  const note=(sans)=>{ const g=new Chess(); sans.slice(0,-1).forEach(m=>g.move(m)); const row=repMoves('w',repKey(g.fen())).find(m=>m[0]===sans[sans.length-1]); g.move(sans[sans.length-1]); return [row&&row[2]>=0?REPERTOIRE.w.c[row[2]]:'', ((REPERTOIRE.w.mk||{})[repKey(g.fen())]||[]).join(',')].join(' | '); };
  const notes=()=>[note('e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5'.split(' ')), note('e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Nxc6'.split(' '))];
  const show=()=>repChunks('w').filter(x=>/Bc5|Bb5/.test(x.key)).map(x=>x.ch+' :: '+x.key);
  const out={order:ORDER, lines:repChunks('w').length, bc5:show(), all:repChunks('w').map(x=>x.ch+' :: '+x.key), notes:notes(), chapters:fake.map(x=>x.name)};
  repSetDepth('w|e4 e5 Nf3 Nc6 d4',-1); await wait();
  out.afterRemove=repChunks('w').map(x=>x.ch+' :: '+x.key).sort(); out.notesAfter=notes(); out.chaptersAfter=fake.map(x=>x.name);
  // (then as on another device: only your study, read again)
  const s2=repLoad(); s2.studyPgn=''; repSave(); repStore=null; repLoad(); s2.studyAt=0; await repSyncStudy(true); await new Promise(r=>setTimeout(r,500));
  out.reread=repChunks('w').map(x=>x.ch+' :: '+x.key).sort(); return out; }, ORD);
  res[ORD]=r; }
 const A=res.after, B=res.before;
 check('a line of your study (also an opening\'s or not): "Scotch Game · Lolli Variation", "From your study"; the opening\'s own: "From the openings list"', /Scotch Game · Lolli Variation From your study/.test(res.generic.mine) && /From the openings list/.test(res.generic.theirs), [res.generic.mine, res.generic.theirs]);
 check('drilled, a line of your study\'s "Chapter 20": titled "Scotch Game · Lolli Variation"', /Chapter 20/.test(res.generic.drilled[0]) && /Scotch Game · Lolli Variation/.test(res.generic.drilled[1]) && !/Chapter \d/.test(res.generic.drilled[1]), res.generic.drilled);
 check('your study\'s chapters with Lichess\'s own names (Chapter 20), through Import › Study: in the Scotch\'s card, under its variations\' names (no card of their own)', JSON.stringify(res.generic.heads.map(h=>h[0]))==='["Scotch Game"]' && !res.generic.heads[0][1].some(h=>/Chapter/.test(h)) && res.generic.heads[0][1].includes('Lolli Variation') && new Set(res.generic.heads[0][1]).size===res.generic.heads[0][1].length, res.generic.heads);
 const mine=['Longer :: e4 e5 Nf3 Nc6 d4 Nf6 dxe5 Nxe4 Bd3 Nc5 O-O Ne6 Nc3','My Ruy :: e4 e5 Nf3 Nc6 Bb5 a6 Ba4','My Scotch :: e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3','Same :: e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5','Shorter :: e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Nxc6'].sort();
 const has=(x, s)=>x.all.includes(s);
 check('your study imported after or before the Scotch\'s common lines: the same repertoire (both kept where they disagree: 5. Be3 and 5. Nxc6; 3. Bb5 and 3. d4)', A.lines===B.lines && JSON.stringify(A.all.slice().sort())===JSON.stringify(B.all.slice().sort()) && ['My Scotch :: e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3','My Ruy :: e4 e5 Nf3 Nc6 Bb5 a6 Ba4'].every(s=>has(A,s)) && A.all.some(x=>/Bc5 Nxc6/.test(x)), [A.all, B.all]);
 check('a line in your study and the opening both: once, in your chapter; a shorter one of yours: not a line of its own; a longer one: yours only (the opening\'s shorter one not drilled too)', [A,B].every(x=>has(x,'Same :: e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5') && !x.all.some(s=>/Mieses Variation :: .* e5$/.test(s)) && !x.all.some(s=>s.startsWith('Shorter')) && has(x,'Longer :: e4 e5 Nf3 Nc6 d4 Nf6 dxe5 Nxe4 Bd3 Nc5 O-O Ne6 Nc3') && !x.all.some(s=>/ Nc5 O-O$/.test(s))), [A.all, B.all]);
 check('the Scotch removed: all your study\'s lines kept, each to its own length (the same, the shorter, the longer ones too); the Scotch\'s chapters and the reset\'s blank one ("Empty") gone from Lichess; in either order', [A,B].every(x=>JSON.stringify(x.afterRemove)===JSON.stringify(mine) && JSON.stringify(x.chaptersAfter)===JSON.stringify(['My Scotch','My Ruy','Same','Shorter','Longer'])), [A.afterRemove, A.chaptersAfter, B.afterRemove, B.chaptersAfter]);
 check('your study\'s comments and arrows shown on its moves, merged or not, before and after the Scotch is removed', [A,B].every(x=>[x.notes, x.notesAfter].every(n=>/keep pressure/.test(n[0]) && /e5f6/i.test(n[0]) && /trade/.test(n[1]) && /c6/i.test(n[1]))), [A.notes, A.notesAfter, B.notes, B.notesAfter]);
 check('read again from your study (another device): the same lines', [A,B].every(x=>JSON.stringify(x.reread)===JSON.stringify(mine)), [A.reread, B.reread]);
 await b.close(); server.kill();
 if(fail.length){ console.log('\n'+fail.map(f=>'FAIL '+f).join('\n')); process.exit(1); } console.log('\nall passed'); })();
