# 190 games saved in the browser, then the page loads and the profile is opened at once: it must never
# freeze for long (half a second at most: the games are gone through one at a time, their positions shown
# as they're found), and the next load reuses the positions already found (as many or more).
# The page's own start (parsing a large page) is measured first with no games and left out: only what the games
# add is tested, so a slower machine doesn't fail it.
import asyncio, sys, json, pathlib
sys.path.insert(0, '/home/claude/chess-trainer/tests')
import my_games as T
from playwright.async_api import async_playwright
async def main():
    fails = []
    async with async_playwright() as p:
        b, pg, errs = await T.page_with_app(p)
        await pg.click('#accountBtn'); await pg.evaluate("(t=>{ importPgnText(t, false, 'TestPlayer'); render(); })", pathlib.Path(T.SAMPLE).read_text()); await pg.wait_for_timeout(300)
        await pg.evaluate("importPgnText(%s, false, 'TestPlayer')" % json.dumps(pathlib.Path('/home/claude/chess-trainer/tests/chesscom-sample.pgn').read_text()))
        await pg.wait_for_timeout(2000)
        saved = await pg.evaluate("""(()=>{ myGames.forEach(g=>{ if(!g.evals){ g.evals = g.sans.map((s,i)=>({cp: Math.round(80*Math.sin(i*1.7))})); g.evalBy='pass'; g.verified=true; g.status='evaluated'; }
             // the pass's searches (made-up moves and values): finding the positions reads them, as for real games
             const c = new Chess(), fens = [c.fen()]; g.sans.forEach(s=>{ c.move(s); fens.push(c.fen()); }); g.pass = { v:PASS_V, at:Date.now(), l:{}, pv:{} };
             for(let ply = 1; ply <= g.sans.length; ply++){ const mv = new Chess(fens[ply]).moves({ verbose:true }).slice(0, 5), e = g.evals[ply-1] || { cp:0 }, w = fens[ply].split(' ')[1]==='w' ? 1 : -1;
               g.pass.l[ply] = mv.map((m, i)=>m.from + m.to + (m.promotion || '') + ':' + Math.round(w * (e.cp || 0) - i * 40)).join(','); } });
           const out=[]; for(let k=0;k<11;k++) myGames.forEach(g=>out.push({...g, id:g.id+'x'+k})); return JSON.stringify(out.slice(0,200)); })()""")
        await b.close()
        first = None; base = None
        for label in ('the page alone (no games)', 'first load (nothing found yet)', 'next load (positions kept)'):
            b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':390,'height':760}); pg = await ctx.new_page()
            async def route(r):
                if 'chess.js' in r.request.url: await r.fulfill(body=T.CHESS, content_type='application/javascript')
                elif r.request.url.startswith('https://app.test/') and '/vendor/' not in r.request.url: await r.fulfill(body='<!doctype html><html><head><meta charset="utf-8"></head><body>'+T.SRC+'</body></html>', content_type='text/html')
                else: await r.abort()
            await pg.route('http*://**/*', lambda r: asyncio.ensure_future(route(r)))
            await pg.add_init_script("window.claude = { use: async()=>null }; window.__longest=0; new PerformanceObserver(l=>l.getEntries().forEach(e=>{ window.__longest=Math.max(window.__longest, Math.round(e.duration)); window.__busy=(window.__busy||0)+Math.round(e.duration); })).observe({type:'longtask', buffered:true});")
            if base is not None: await pg.add_init_script(f"localStorage.setItem('cst.mygames.v1', {saved!r});")
            await pg.goto('https://app.test/'); await pg.wait_for_timeout(4000)
            home = await pg.evaluate("[screen, window.__busy||0, window.__longest||0]"); print(label, '| on the home page, 4 s after loading: busy (ms), longest (ms):', home[1:])
            if base is None: base = home[1]; print(label, '| its start, left out of the next two: busy', base, 'ms'); await b.close(); continue
            # (the games' first search, in chunks: at most 4 times the page's own start, both scaling with the machine)
            if home[1] - base > 4 * base: fails.append(f'{label}: the games add {home[1] - base} ms of busy time on the home page in its first 4 s (page start {base} ms)')
            await pg.evaluate("window.__longest = 0")   # (from here: the profile's own work)
            # the profile opened right away: its counts (Imbalance reading's checks) fill in without freezing
            await pg.click('#accountBtn'); await pg.wait_for_timeout(4400)
            r = await pg.evaluate("[myGames.length, myPositions.length, (window.__longest||0)]")
            print(label, '| games, positions, longest freeze (ms):', r)
            if r[0] != 190 or r[1] < (first or 1) or r[2] > 500: fails.append(f'{label}: {r}')
            if first is None: first = r[1]
            saved = await pg.evaluate("localStorage.getItem('cst.mygames.v1')")
            await b.close()
    print('\n'.join(['FAIL '+f for f in fails]) or 'ok'); sys.exit(1 if fails else 0)
asyncio.run(main())
