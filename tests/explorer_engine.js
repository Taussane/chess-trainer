// tests/explorer_engine.js (node; needs playwright and the engine): the explorer opened from a position while the engine
// is idle still gets its evaluation (its search used to wait in the queue until something else woke the engine).
const { chromium } = require('playwright'); const fs=require('fs'), { spawn } = require('child_process');
const server = spawn('python3', ['-m','http.server','8799'], { cwd: require('path').join(__dirname, '..'), stdio:'ignore' });
const cj = fs.readFileSync(require('path').join(__dirname, '../vendor/chess.js/chess.js'),'utf8');
(async()=>{ await new Promise(r=>setTimeout(r,800)); const b=await chromium.launch();
 const p=await b.newPage({viewport:{width:412,height:915},isMobile:true,hasTouch:true});
 await p.route('**/*', r=>{ const u=r.request().url(); if(u.startsWith('http://localhost')) return r.continue(); if(u.includes('chess.js')) return r.fulfill({body:cj,contentType:'application/javascript'}); return r.abort(); });
 await p.goto('http://localhost:8799/'); await p.waitForFunction(()=>typeof sfState!=='undefined' && sfState==='ready' && progressLoaded, null, {timeout:60000});
 await p.evaluate(()=>{ firstVisit=null; routine=false; openActivity('imbalances'); });
 await p.waitForFunction(()=>!sfBusy && !sfQueue.length && !bgQueue.length, null, {timeout:90000}).catch(()=>console.log('never idle'));
 const fen = await p.evaluate(()=>{ exploreFrom(curPos, 'imbalances'); return explorer.fens[explorer.at]; });
 const ok = await p.waitForFunction(f=>explorerEvals[f] && explorerEvals[f].status==='done', fen, {timeout:20000}).then(()=>true).catch(()=>false);
 // (a master game loaded, move by move: the value beside the move is the bar's; Black's moves too, a big change too)
 await p.evaluate(()=>{ explorerLoadGame('masters', 'g0'); render(); });
 const off = []; let seen = 0;
 for(const k of [3, 14, 17, 18, 31, 40]){ await p.evaluate(k=>explorerGo(k), k); await p.waitForFunction(()=>{ const f = explorer.fens[explorer.at], e = explorerEvals[f]; return e && e.status==='done' && document.querySelector('.xpg-ev') && document.querySelector('.xp-hbar-num'); }, null, {timeout:20000}).catch(()=>{}); await p.waitForTimeout(200);
   const v = await p.evaluate(()=>[explorer.at, (document.querySelector('.xpg-ev') || {}).textContent, document.querySelector('.xp-hbar-num').textContent]); seen++; if(v[0]!==k || !/\d/.test(v[1] || '') || v[1]!==v[2]) off.push(v); if(process.argv.includes('-v')) console.log(v.join(' | ')); }
 if(process.env.SHOT) await p.screenshot({ path:process.env.SHOT });
 const same = seen===6 && !off.length;
 console.log(ok ? same ? 'ok' : 'FAIL: the value beside the move isn\'t the bar\'s: ' + JSON.stringify(off) : 'FAIL: the explorer never got its evaluation'); await b.close(); server.kill(); process.exit(ok && same ? 0 : 1);
 await b.close(); server.kill(); })();
