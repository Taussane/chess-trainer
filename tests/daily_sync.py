# The position of the day played on one device, opened on another one logged in to the same account (the real account
# server code, see accounts.py): its card shows the score, and it opens on the same review, both exercises. A result
# saved without its answer (before 31 Dec 2026) opens as a question, without an error.
import asyncio, sys, re, subprocess, time, urllib.request, datetime, mimetypes
import accounts as A
from playwright.async_api import async_playwright
SEEN = """a=>({ rows:[...document.querySelectorAll(a==='final' ? '#reviewRows .move-chip' : '.layer:not(.ghost) .review-col:first-child .move-chip')].map(x=>x.textContent).join(), acc:document.querySelector('.layer:not(.ghost) .score-num').textContent, n:results.length })"""
DONE = "a=>screen===a && (a==='final' ? st(a).revDone : st(a).countDone)"
READY = "()=>progressLoaded && candEvals && Object.keys(candEvals).length && masterEvals && Object.keys(masterEvals).length"
async def main():
    fails = []; site = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n', '', (A.ROOT/'index.html').read_text())
    for off in (0, 1):   # (one exercise a day, in turn)
        server = subprocess.Popen(['node', str(A.ROOT/'worker'/'test'/'local.mjs'), str(A.PORT)], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        try:
            for _ in range(50):
                try: urllib.request.urlopen(A.API + '/api/health'); break
                except Exception: time.sleep(0.1)
            async with async_playwright() as pw:
                p = {'b': await pw.chromium.launch()}; when = datetime.datetime.now() + datetime.timedelta(days=off)
                async def files(r):   # (the site's data files, the page for anything else)
                    f = A.ROOT / r.request.url.split('site.test/')[1].split('?')[0]
                    if f.is_file() and f.name != 'index.html': return await r.fulfill(body=f.read_bytes(), content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
                    await r.fulfill(body=site, content_type='text/html')
                async def device():
                    ctx, pg, errs = await A.new_browser(p, site, ['tok-taussane']); await ctx.route('https://site.test/**', files); await pg.clock.set_fixed_time(when)
                    await pg.reload(); await pg.wait_for_function(READY, timeout=60000); return pg, errs
                one, e1 = await device(); await one.evaluate("screen='account'; render()"); await one.click('#lichessLogin'); await one.wait_for_timeout(2500); await one.wait_for_function(READY, timeout=60000)
                await one.evaluate("screen='home'; render()"); await one.click('#app [data-daily]'); await one.wait_for_timeout(1500); a = await one.evaluate("screen")
                if a == 'final': await one.wait_for_function("()=>Array.isArray(finalMoves(pos())) && st('final').order")
                await one.evaluate("""a=>{ const q = pos(), s = st(a); if(a==='candidates'){ const t = candEvals[q.key][3].split(',').map(x=>x.split(':')[0]); s.picks = [t[3], t[0], t[1]].map((u, i)=>({ id:'c_'+u, san:sanForUci(q.fen, u), from:u.slice(0,2), to:u.slice(2,4), uci:u, slot:i })); } else { s.order.reverse(); s.swapped = true; } render(); document.getElementById('check').click(); }""", a)
                await one.wait_for_function(DONE, arg=a, timeout=60000); await one.wait_for_timeout(1500); v1 = await one.evaluate(SEEN, a); rows = A.api('GET', '/api/results?after=-1')['rows']
                if len(rows) != 1 or not rows[0].get('ans'): fails.append(f'{a}: the answer is not in the account: {rows}')
                two, e2 = await device(); await two.evaluate("screen='account'; render()"); await two.click('#lichessLogin'); await two.wait_for_timeout(2500); await two.wait_for_function(READY, timeout=60000); await two.wait_for_function("results.length===1", timeout=20000)
                await two.evaluate("screen='home'; render()"); card = await two.inner_text('#app [data-daily] .pv-score'); await two.click('#app [data-daily]')
                await two.wait_for_function(DONE, arg=a, timeout=10000); await two.wait_for_timeout(400); v2 = await two.evaluate(SEEN, a); print(a, v1, card, v2)
                if v1 != v2 or card.strip() != v1['acc']: fails.append(f'{a}: another device shows something else: {v1} {card} {v2}')
                await two.evaluate("()=>{ delete results[0].ans; delete results[0].ansEv; screen='home'; render(); }"); await two.click('#app [data-daily]'); await two.wait_for_timeout(1500)
                if not await two.evaluate("a=>screen===a && !st(a).checked && !!document.querySelector('.layer:not(.ghost) #check')", a): fails.append(f'{a}: a result without its answer does not open as a question')
                errs = [e for e in e1 + e2 if 'importScripts' not in e]   # (no engine from these stand-in addresses)
                if errs: fails.append(f'{a}: page errors {errs}')
                await p['b'].close()
        finally: server.terminate(); server.wait()
    print('\n'.join('FAIL ' + f for f in fails) or 'ok'); sys.exit(1 if fails else 0)
if __name__ == '__main__': asyncio.run(main())
