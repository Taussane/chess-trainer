// scripts/guide-shots.js (node; needs playwright and the engine): the guides' example screens (learn/img/), retaken:
// each exercise's review on the guide's own position and answers, in 5 languages.
//   node scripts/guide-shots.js [en,fr,...|all] [port|land|desk] [out dir] [imbalances,candidates,final,explorer,repertoire]
// (the explorer, a master game on its Imbalances, one tapped; Imbalance reading's guide, the explorer on its own position,
// none tapped; the Opening trainer, a short Italian line, a move not in it)
// Then to webp (quality 80): port and land as they are, desk cropped of its left menu (x 396..2160) and resized to
// 1520 x 1163; names: <guide>[-land|-desk][-lang].webp (see SHOTS in build-pages.py).
const only = process.argv[2] && process.argv[2]!=='all' ? process.argv[2] : null, mode = process.argv[3] || 'land';
const VP = { port:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}, land:{viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2}, desk:{viewport:{width:1440,height:900},deviceScaleFactor:1.5} }[mode];
const { chromium } = require('playwright'); const fs=require('fs'), { spawn } = require('child_process'); const path=require('path'), ROOT=path.join(__dirname, '..'), S=process.argv[4] || path.join(require('os').tmpdir(), 'guide-shots');
fs.mkdirSync(S, {recursive:true});
const server = spawn('python3', ['-m','http.server',({port:'8830', land:'8831', desk:'8832'}[mode])], { cwd: ROOT, stdio:'ignore' });
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'),'utf8');
const REP_PGN = '[Event "White · Italian Game"]\n[Orientation "white"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ *\n';
(async()=>{ await new Promise(r=>setTimeout(r,800)); const b=await chromium.launch();
 for (const lang of (only ? only.split(',') : ['en','fr','de','es','it'])) {
  for (const ex of (process.argv[5] ? process.argv[5].split(',') : ['imbalances','candidates','final','explorer','repertoire'])) for (let attempt = 0; attempt < 5; attempt++) {
   const p=await b.newPage(VP); const errs=[]; p.on('pageerror',e=>errs.push(''+e));
   await p.route('**/*', r=>{ const u=r.request().url(); if(u.startsWith('http://localhost')) return r.continue(); if(u.includes('chess.js')) return r.fulfill({body:cj,contentType:'application/javascript'}); return r.abort(); });
   if (ex==='repertoire') await p.addInitScript(pgn=>{ try{ localStorage.setItem('cst.rep', JSON.stringify({ study:{ id:'guide' }, studyPgn:pgn, c:'w' })); }catch(e){} }, REP_PGN);
   await p.goto('http://localhost:'+({port:'8830', land:'8831', desk:'8832'}[mode])+'/'); await p.waitForFunction(()=>typeof sfState!=='undefined' && sfState==='ready' && progressLoaded, null, {timeout:60000});
   await p.evaluate(l=>{ settings.lang=l; setLanguage(); firstVisit=null; hintsOn=false; }, lang).catch(()=>{});
   if (ex==='explorer' || ex==='repertoire' || ex==='imbalances') {
     if (ex==='imbalances') {
       await p.evaluate(()=>{ explorerLoadGame('masters', 'g509', 41, { mode:'imbalances' }); screen = 'explorer'; render(); });
     } else if (ex==='explorer') {
       await p.evaluate(()=>{ explorerLoadGame('masters', 'g601', 34, { mode:'imbalances' }); screen = 'explorer'; render(); });
       await p.waitForTimeout(6000);
       await p.evaluate(()=>{ explorer.aspView = 'king'; render(); });
     } else {
       await p.evaluate(()=>{ screen = 'repertoire'; render(); }); await p.waitForTimeout(1500);
       for (const [f, t] of [['e2','e4'], ['g1','f3']]) { await p.evaluate(([f, t])=>repTry({ from:f, to:t }), [f, t]); await p.waitForTimeout(2500); }
       await p.evaluate(()=>repTry({ from:'f3', to:'g5' }));
     }
     await p.waitForTimeout(9000);
     const name = { explorer:'strategy-explorer', repertoire:'opening-trainer', imbalances:'imbalance-reading' }[ex] + (mode==='port' ? '' : '-' + mode) + (lang==='en' ? '' : '-' + lang);
     await p.screenshot({path:`${S}/${name}.png`}); console.log(lang, ex, errs.join(' | ').slice(0,200)); await p.close(); break;
   }
   const code = { imbalances:'imbalances.g509.41', candidates:'candidates.g354.51', final:'final.g601.60' }[ex];
   // the position as a normal one (the exercise's own title, not "Shared"): in its track
   await p.evaluate(([a, c])=>{ const [, g, ply] = c.split('.'), q = masterPosAt(g, +ply);
     openActivity(a); const t = ctx(a); orders[t][seqBy[t]] = q; store[t][q.key] = undefined; syncPos(); prefetchCurrent(); render(); }, [ex, code]);
   await p.waitForTimeout(4000);
   let info = '';
   if (ex==='imbalances') {
     await p.evaluate(()=>{ const s=st('imbalances'); s.asp={ activity:1, pawns:1, material:-1 }; render(); });
     await p.waitForTimeout(300); await p.evaluate(()=>{ const c=document.getElementById('check'); c.disabled=false; c.click(); });
   } else if (ex==='candidates') {
     await p.evaluate(()=>{ const s=st('candidates'), c=new Chess(pos().fen); ['bxa3','Qa5','h5'].forEach((san,k)=>{ const mv=c.moves({verbose:true}).find(m=>m.san===san); s.picks.push({ id:'c_'+mv.from+mv.to, san:mv.san, from:mv.from, to:mv.to, uci:mv.from+mv.to, slot:k }); }); render(); });
     await p.waitForTimeout(300); await p.evaluate(()=>{ const c=document.getElementById('check'); c.disabled=false; c.click(); });
   } else {
     await p.waitForFunction(()=>Array.isArray(finalMoves(pos())), null, {timeout:60000});
     info = await p.evaluate(()=>{ const s=st('final'), mv=finalMoves(pos()), want=['Nxe4','Rh2','Qg2','Qh2']; const ids=want.map(w=>(mv.find(m=>m.san===w)||{}).id); if(ids.every(Boolean)) s.order=ids; render(); return mv.map(m=>m.san).join(','); });
     await p.waitForTimeout(300); await p.evaluate(()=>{ const c=document.getElementById('check'); c.disabled=false; c.click(); });
   }
   await p.waitForTimeout(9000);
   await p.waitForTimeout(300);
   const name = { imbalances:'imbalance-reading', candidates:'candidate-moves', final:'move-selection' }[ex] + (mode==='port' ? '' : '-' + mode) + (lang==='en' ? '' : '-' + lang);
   // the guide's caption holds only if the engine's grades are the ones it describes (the search can vary a little)
   const ok = await p.evaluate(ex=>{ const t = document.querySelector('.layer:not(.ghost)') ? document.querySelector('.layer:not(.ghost)').innerText : document.body.innerText;
     if(ex==='candidates'){ const s = st('candidates'), r = (s.review || s.rows || null); return /h5[\s\S]{0,40}(Inaccuracy|Imprécision|Ungenauigkeit|Imprecisión|Imprecisione)/.test(t); }
     if(ex==='final') return (t.match(/Inaccuracy|Imprécision|Ungenauigkeit|Imprecisión|Imprecisione/g) || []).length===2;
     return true; }, ex);
   if(!ok && attempt < 4){ console.log('retry', lang, ex); await p.close(); continue; }
   await p.screenshot({path:`${S}/${name}.png`});
   console.log(lang, ex, info.slice(0,300), errs.join(' | ').slice(0,200));
   await p.close(); break;
  } }
 await b.close(); server.kill(); })();
