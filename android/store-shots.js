// android/store-shots.js (node; needs playwright and the engine): Google Play's pictures, taken from the built site.
//   node android/store-shots.js OUT [en,fr,...] [1-home,...]
// Phone 1080 x 1920 in each language, tablet 1920 x 1080 in English, banner 1024 x 500 in each language.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), OUT = path.resolve(process.argv[2] || 'store'), LANGS = (process.argv[3] || 'en,fr,de,es,it').split(',');
const PORT = +process.env.PORT || 8841, U = `http://localhost:${PORT}/`;
const PHONE = { viewport:{ width:432, height:768 }, isMobile:true, hasTouch:true, deviceScaleFactor:2.5 }, TABLET = { viewport:{ width:1280, height:720 }, deviceScaleFactor:1.5 };
const REP = '[Event "White · Italian Game"]\n[Orientation "white"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ *\n';
const TAG = { en:'Train on master games and your own', fr:'Entraînez-vous sur des parties de maîtres et sur les vôtres', de:'Trainiere mit Meisterpartien und deinen eigenen', es:'Entrena con partidas de maestros y las tuyas', it:'Allenati con partite di maestri e le tue' };
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd:ROOT, stdio:'ignore' });
const open = async (b, vp, lang, rep) => {
  const p = await (await b.newContext(vp)).newPage(); p.on('pageerror', e=>console.log('page error', String(e).slice(0, 200)));
  await p.route('**/*', r=>r.request().url().startsWith(U) ? r.continue() : r.abort());
  if(rep) await p.addInitScript(pgn=>{ try{ localStorage.setItem('cst.rep', JSON.stringify({ study:{ id:'guide' }, studyPgn:pgn, c:'w' })); }catch(e){} }, REP);
  await p.goto(U + '?app=android');
  await p.waitForFunction(()=>typeof sfState!=='undefined' && sfState==='ready' && progressLoaded && masterEvals && Object.keys(masterEvals).length > 1000 && candEvals, null, { timeout:90000 });
  await p.evaluate(l=>{ settings.lang = l; setLanguage(); render(); }, lang); await p.waitForTimeout(1500); return p;
};
const pos = (p, a, g, ply)=>p.evaluate(([a, g, ply])=>{ const q = masterPosAt(g, ply); openActivity(a); const t = ctx(a); orders[t][seqBy[t]] = q; store[t][q.key] = undefined; syncPos(); prefetchCurrent(); render(); }, [a, g, ply]);
const check = async p=>{ await p.waitForTimeout(300); await p.evaluate(()=>{ const c = document.getElementById('check'); c.disabled = false; c.click(); }); await p.waitForTimeout(8000); };
const SHOTS = {
  '1-home': async p=>{},
  '2-move-selection': async p=>{ await pos(p, 'final', 'g340', 42); await p.waitForFunction(()=>Array.isArray(finalMoves(pos())), null, { timeout:60000 }); await p.waitForTimeout(3000);
    await p.evaluate(()=>{ const s = st('final'), mv = finalMoves(pos()), ids = ['Qc6','Qd1','Qc2','Qxb4'].map(w=>(mv.find(m=>m.san===w) || {}).id); if(ids.every(Boolean)) s.order = ids; render(); }); await check(p); },
  '3-candidate-moves': async p=>{ await pos(p, 'candidates', 'g290', 42); await p.waitForTimeout(3500);
    await p.evaluate(()=>{ const s = st('candidates'), c = new Chess(pos().fen); ['exd4','Nf4','Nxc5'].forEach((san, k)=>{ const mv = c.moves({ verbose:true }).find(m=>m.san===san); s.picks.push({ id:'c_' + mv.from + mv.to, san:mv.san, from:mv.from, to:mv.to, uci:mv.from + mv.to, slot:k }); }); render(); }); await check(p); },
  '4-opening-trainer': async p=>{ await p.evaluate(()=>{ screen = 'repertoire'; render(); }); await p.waitForTimeout(1500);
    for(const m of [['e2','e4'], ['g1','f3'], ['f1','c4']]){ await p.evaluate(([f, t])=>repTry({ from:f, to:t }), m); await p.waitForTimeout(2500); } },
  '5-strategy-explorer': async p=>{ await p.evaluate(()=>{ explorerLoadGame('masters', 'g601', 34, { mode:'imbalances' }); screen = 'explorer'; render(); }); await p.waitForTimeout(6000); await p.evaluate(()=>{ explorer.aspView = 'king'; render(); }); await p.waitForTimeout(6000); },
};
(async()=>{
  await new Promise(r=>setTimeout(r, 800)); const b = await chromium.launch();
  const jobs = [...LANGS.map(l=>[PHONE, l, 'phone-' + l]), ...(LANGS.includes('en') ? [[TABLET, 'en', 'tablet-en']] : [])];
  for(const [vp, lang, dir] of jobs){ fs.mkdirSync(path.join(OUT, dir), { recursive:true });
    for(const [n, go] of Object.entries(SHOTS)){ if(process.argv[4] && !process.argv[4].split(',').includes(n)) continue; const p = await open(b, vp, lang, n[0]==='4'); await go(p); await p.screenshot({ path:path.join(OUT, dir, n + '.png') }); console.log(dir, n); await p.context().close(); } }
  // the banner: the icon, the name, the starting position from the explorer
  const e = await open(b, { viewport:{ width:1440, height:900 }, deviceScaleFactor:1.5 }, 'en');
  await e.evaluate(()=>{ explorerLoadGame('masters', 'g601', 0, { mode:'imbalances' }); screen = 'explorer'; render(); }); await e.waitForTimeout(2500); await e.addStyleTag({ content:'svg.arrows{display:none !important}' });
  const el = await e.evaluateHandle(()=>[...document.querySelectorAll('.board, #board, [class*=board]')].filter(x=>{ const r = x.getBoundingClientRect(); return r.width > 300 && Math.abs(r.width - r.height) < 6; }).pop());
  const board = (await el.asElement().screenshot()).toString('base64'), icon = fs.readFileSync(path.join(ROOT, 'icons/icon-512.png')).toString('base64');
  for(const lang of LANGS){ const p = await b.newPage({ viewport:{ width:1024, height:500 } }); await p.goto(U + 'robots.txt');
    await p.setContent(`<style>@font-face{font-family:I;font-weight:700;src:url(/vendor/fonts/inter/InterDisplay-Bold.woff2)}@font-face{font-family:T;src:url(/vendor/fonts/inter/Inter-Regular.woff2)}
      body{margin:0;width:1024px;height:500px;background:#12161B;overflow:hidden;position:relative;color:#EDE7DC}.b{position:absolute;left:590px;top:-40px;width:580px;transform:rotate(-8deg);opacity:.42}
      .i{position:absolute;left:64px;top:150px;width:200px;border-radius:40px}.t{position:absolute;left:304px;top:138px;font:700 76px/82px I;text-shadow:0 2px 14px #12161B}.t span{font-size:40px;color:#C9A227}.g{position:absolute;left:306px;top:322px;font:23px/32px T;color:#C9A227;text-shadow:0 1px 8px #12161B,0 0 14px #12161B}</style>
      <img class="b" src="data:image/png;base64,${board}"><img class="i" src="data:image/png;base64,${icon}"><div class="t">Chess<br>Strategy<span>.org</span></div><div class="g">${TAG[lang]}</div>`);
    await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(400); await p.screenshot({ path:path.join(OUT, `banner-${lang}.png`) }); await p.close(); }
  await b.close(); server.kill();
})().catch(e=>{ console.error(e); server.kill(); process.exit(1); });
