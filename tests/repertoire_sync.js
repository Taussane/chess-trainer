// tests/repertoire_sync.js: the Opening trainer's state with your account, two devices sharing one (a stand-in
// account in the test): skips, unskips, drill progress and colour merged item by item, the latest change winning;
// no engine checks or study text sent.
//   NODE_PATH=$(npm root -g) node tests/repertoire_sync.js
const { chromium } = require('playwright'); const fs=require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m','http.server','8861'], { cwd:require('path').resolve(__dirname, '..'), stdio:'ignore' });
const cj = fs.readFileSync(require('path').resolve(__dirname, '../vendor/chess.js/chess.js'), 'utf8');
let remote = null; let fails = 0; const ok = (n, c, d)=>{ if(!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(d))); };
(async()=>{ await new Promise(r=>setTimeout(r,800)); const b=await chromium.launch();
 const dev = async name=>{ const c = await b.newContext(); const p = await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); p.errs=errs;
   await p.route('**/*', r=>{ const u=r.request().url(); if(u.startsWith('http://localhost')) return r.continue(); if(u.includes('chess.js')) return r.fulfill({body:cj, contentType:'application/javascript'}); return r.abort(); });
   await p.exposeFunction('__get', ()=>remote ? JSON.stringify(remote) : null); await p.exposeFunction('__set', v=>{ remote = JSON.parse(v); });
   await p.addInitScript(()=>{ localStorage.setItem('cst.repBuiltin','1'); });
   await p.goto('http://localhost:8861/beta/'); await p.waitForFunction(()=>typeof repLoad==='function' && typeof progressLoaded!=='undefined' && progressLoaded, null, {timeout:60000});
   await p.evaluate(()=>{ metaCol = { doc: ()=>({ get: async()=>{ const v = await window.__get(); return { exists: !!v, data: ()=>v && JSON.parse(v) }; }, set: async v=>window.__set(JSON.stringify(v)) }) }; repLoad(); });
   return p; };
 const A = await dev('A'), B = await dev('B');
 const flush = p=>p.evaluate(async()=>{ clearTimeout(repPushTimer); const st = repLoad(), d = await metaCol.doc('repertoire').get(), v = d.exists && d.data(); if(v) repMerge(st, v); await metaCol.doc('repertoire').set(repSyncDoc(st)); });
 const pull = p=>p.evaluate(async()=>{ await repPull(true); return { skip: repLoad().skip.map(x=>typeof x==='string' ? x : x.id).sort(), s: repLoad().s, c: repLoad().c }; });
 // A skips x and drills position P; B drills Q
 await A.evaluate(()=>{ const st = repLoad(); st.skip.push({ id:'x', n:2 }); st.s['w|P'] = [1, 5e12, 1, Date.now(), 0]; repSave(); });
 await flush(A);
 await B.evaluate(()=>{ const st = repLoad(); st.s['w|Q'] = [2, 6e12, 2, Date.now(), 0]; repSave(); });
 let rb = await pull(B);
 ok('B gets A\'s skip and keeps its own drill progress, with A\'s too', rb.skip.join()==='x' && rb.s['w|P'] && rb.s['w|Q'], rb);
 await flush(B);
 // later: B unskips x and changes colour; A skips y and plays P again
 await new Promise(r=>setTimeout(r, 20));
 await B.evaluate(()=>{ const st = repLoad(); st.skip = st.skip.filter(k=>k.id!=='x'); st.c = 'w'; repSave(); });
 await A.evaluate(()=>{ const st = repLoad(); st.skip.push({ id:'y', n:1 }); st.s['w|P'] = [2, 7e12, 2, Date.now(), 0]; repSave(); });
 await flush(B); await flush(A);
 const ra = await pull(A); rb = await pull(B);
 ok('the unskip on B wins over A\'s older skip; A\'s new skip kept', ra.skip.join()==='y' && rb.skip.join()==='y', { ra:ra.skip, rb:rb.skip });
 ok('the latest play of P (A) wins on both', ra.s['w|P'][0]===2 && rb.s['w|P'][0]===2, { a:ra.s['w|P'], b:rb.s['w|P'] });
 ok('B\'s colour reaches A', ra.c==='w' && rb.c==='w', { a:ra.c, b:rb.c });
 ok('no engine checks or study text in the account', remote && !('chk' in remote) && !('studyPgn' in remote) && !('vg' in remote), Object.keys(remote||{}));
 // a pull doesn't stamp what came from the account as a change here
 const tA = await A.evaluate(()=>JSON.stringify(repLoad().tm)); await A.evaluate(()=>repSave()); const tA2 = await A.evaluate(()=>JSON.stringify(repLoad().tm));
 ok('saving after a pull changes no stamps', tA===tA2);
 // skips in their old form (an id alone) on one device, today's on the other: all kept
 await flush(A); await flush(B);   // (the save above sent first: it can't land after the reset)
 remote = null;
 await A.evaluate(()=>{ const st = repLoad(); st.skip = ['old1', 'old2', 'old3']; st.tm = {}; repSnap = repItems(st); try{ localStorage.setItem('cst.rep', JSON.stringify(st)); }catch(e){} });
 await B.evaluate(()=>{ const st = repLoad(); st.skip = [{ id:'new1', n:2 }, { id:'old2', n:1 }]; st.tm = {}; repSnap = repItems(st); });
 await flush(B); const ro = await pull(A);
 ok('old-form skips: none lost in the merge (old1, old2, old3, new1)', ['new1', 'old1', 'old2', 'old3'].every(k=>ro.skip.includes(k)) && ro.skip.length === 4, ro.skip);
 ok('no page errors', !A.errs.length && !B.errs.length, [A.errs, B.errs]);
 await b.close(); server.kill(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0); })();
