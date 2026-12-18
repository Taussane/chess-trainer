# Lists the master positions offered first, to a player's first 10 positions of each exercise
# (FIRST_POSITIONS in the app): clear, representative ones, while the hints are on.
#  - Imbalance reading: 3 or more imbalances not "=" (the side they favour noted, and whether both sides
#    have some), from the app's own grading in the page.
#  - Candidate moves: 3 or more good moves among the top 5 (decentMoves), so not a lone move among traps.
#  - Move selection: any position (the app takes care that the moves start out of order).
# Writes the lists into app/index.html (/*STARTERS*/ ... /*END STARTERS*/). Run after finder/inject.py and
# scripts/build-site.py (Imbalance reading reads the built site).
# Usage: python3 scripts/starters.py
import asyncio, json, pathlib, re, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = ROOT / 'app' / 'index.html'
CJ = (ROOT / 'vendor' / 'chess.js' / 'chess.js').read_text()
IMB_MIN = 3        # imbalances not "="
DECENT_MIN = 3     # good moves among the top 5

pools = json.loads((ROOT / 'data' / 'pools.json').read_text())['pools']
key = lambda e: f"{int(e['game'][1:])}:{e['ply']}"   # a position as game number:half-moves (the app's p.game, p.ply), far shorter than its FEN
candidates = [key(e) for e in pools['candidates'] if (e.get('metrics', {}).get('decentMoves') or 0) >= DECENT_MIN]

JS = r"""async (min)=>{
  const out = {};
  for(const p of POOLS.imbalances){
    const d = explorerVals(p.fen, true); if(!d || d.special) continue;   // (the reading alone: the pool has no mate, scripts/strategy-pass.js)
    const ls = ASPECTS.filter(x=>!d.off.includes(x.key)).map(x=>aspectLevel(d[x.key], x.key)).filter(l=>l);
    if(ls.length < min) continue;
    const w = ls.filter(l=>l>0).length, b = ls.length - w;
    out[p.game.slice(1) + ':' + p.ply] = [w > b ? 1 : w < b ? -1 : 0, w && b ? 1 : 0];   // the side most grades favour; both sides have some
  }
  return out;
}"""
async def imbalances():
    server = subprocess.Popen([sys.executable, '-m', 'http.server', '8798'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(); pg = await b.new_page(); pg.set_default_timeout(0)
            async def route(r):
                u = r.request.url
                if u.startswith('http://localhost'): await r.continue_()
                elif 'chess.js' in u: await r.fulfill(body=CJ, content_type='application/javascript')
                else: await r.abort()
            await pg.route('**/*', lambda r: asyncio.ensure_future(route(r)))
            await pg.goto('http://localhost:8798/index.html'); await pg.wait_for_timeout(1500)
            out = await pg.evaluate(JS, IMB_MIN)
            await b.close()
            return out
    finally:
        server.terminate()
imb = asyncio.run(imbalances())
starters = { 'imbalances': imb, 'candidates': candidates }
import sys; sys.path.insert(0, str(ROOT / 'scripts')); import appsrc
s = appsrc.read()
s = re.sub(r'/\*STARTERS\*/.*?/\*END STARTERS\*/', lambda m: '/*STARTERS*/' + json.dumps(starters, separators=(',', ':')) + '/*END STARTERS*/', s, flags=re.S)
appsrc.write(s)
print('imbalances', len(imb), '(both sides:', sum(1 for v in imb.values() if v[1]), ') | candidates', len(candidates))
