// tests/repertoire_studymix.js (node; needs playwright): your own study imported into your repertoire study (as Import ›
// Study puts its chapters there: here put straight into a fake Lichess study), after or before an opening's common lines
// (the Scotch): the same repertoire either way, both kept where they disagree; the Scotch removed: your study's chapters
// kept, the Scotch's gone from Lichess too; read again from the study (another device): the same.
const { chromium, devices } = require('playwright'); const fs=require('fs'),{spawn}=require('child_process');
const path=require('path'); const ROOT=path.join(__dirname,'..'), PORT=8775; const server=spawn('python3',['-m','http.server',String(PORT)],{cwd:ROOT,stdio:'ignore'});
const cj=fs.readFileSync(path.join(ROOT,'vendor/chess.js/chess.js'),'utf8');
const fail=[], check=(name, ok, got)=>{ console.log((ok?'ok   ':'FAIL ')+name+(ok?'':' — got '+JSON.stringify(got))); if(!ok) fail.push(name); };
(async()=>{ await new Promise(r=>setTimeout(r,800)); const b=await chromium.launch(); const res={};
 for(const ORD of ['after','before']){ const p=await (await b.newContext({...devices['Pixel 5']})).newPage();
 p.on('pageerror',e=>fail.push('page error '+e.message));
 await p.route('**/*',r=>{const u=r.request().url(); if(u.startsWith(`http://localhost:${PORT}`)) return r.continue(); if(u.includes('chess.js')) return r.fulfill({body:cj,contentType:'application/javascript'}); return r.abort();});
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
  const imp=async()=>{ fake.push({id:id(),name:'My Scotch',o:'white',body:'1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Bc5 5. Be3 Qf6 6. c3 *'}); fake.push({id:id(),name:'My Ruy',o:'white',body:'1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 *'}); const s=repLoad(); s.studyAt=0; repSave(); await repSyncStudy(true); await wait(); };
  if(ORDER==='after'){ await addScotch(); await imp(); } else { await imp(); await addScotch(); }
  const show=()=>repChunks('w').filter(x=>/Bc5|Bb5/.test(x.key)).map(x=>x.ch+' :: '+x.key);
  const out={order:ORDER, lines:repChunks('w').length, bc5:show(), chapters:fake.map(x=>x.name)};
  repSetDepth('w|e4 e5 Nf3 Nc6 d4',-1); await wait();
  out.afterRemove=repChunks('w').map(x=>x.ch+' :: '+x.key); out.chaptersAfter=fake.map(x=>x.name);
  // (then as on another device: only your study, read again)
  const s2=repLoad(); s2.add=[]; s2.studyPgn=''; repSave(); repStore=null; repLoad(); s2.studyAt=0; await repSyncStudy(true); await new Promise(r=>setTimeout(r,500));
  out.reread=repChunks('w').map(x=>x.ch+' :: '+x.key); return out; }, ORD);
  res[ORD]=r; }
 const A=res.after, B=res.before, mine=['My Scotch :: e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3','My Ruy :: e4 e5 Nf3 Nc6 Bb5 a6 Ba4'];
 check('your study imported after or before the Scotch\'s common lines: the same repertoire (both kept where they disagree: 5. Be3 and 5. Nxc6; 3. Bb5 and 3. d4)', A.lines===B.lines && A.bc5.length===B.bc5.length && mine.every(m=>A.bc5.includes(m) && B.bc5.includes(m)) && A.bc5.some(x=>/Bc5 Nxc6/.test(x)), [A.lines, B.lines, A.bc5, B.bc5]);
 check('the Scotch removed: your study\'s chapters kept (in the repertoire and on Lichess), the Scotch\'s chapters gone, in either order', [A,B].every(x=>JSON.stringify(x.afterRemove)===JSON.stringify(mine) && JSON.stringify(x.chaptersAfter)===JSON.stringify(['Empty','My Scotch','My Ruy'])), [A.afterRemove, A.chaptersAfter, B.afterRemove, B.chaptersAfter]);
 check('read again from your study (another device): the same lines', [A,B].every(x=>JSON.stringify(x.reread)===JSON.stringify(mine)), [A.reread, B.reread]);
 await b.close(); server.kill();
 if(fail.length){ console.log('\n'+fail.map(f=>'FAIL '+f).join('\n')); process.exit(1); } console.log('\nall passed'); })();
