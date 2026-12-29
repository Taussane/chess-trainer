// tests/lib/journey.js: a player's device for the journey tests: the real page (live '/' or beta '/beta/'), his phone's
// size, everything by taps, Lichess stood in at the network (lichess_fake.js), the real engine. After each step,
// audit(): what must hold whatever was done.
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { ROOT } = require('./lichess_fake.js');
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8');
const EXPECT = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/data/studies-expected.json'), 'utf8'));
const fail = []; let where = '';
const check = (what, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + where + what + (ok ? '' : ' — got ' + (JSON.stringify(got) || '').slice(0, 1500))); if (!ok) fail.push(where + what); return ok; };
const at = w => { where = w ? w + ': ' : ''; };
async function start(port) {
  const server = spawn('python3', ['-m', 'http.server', String(port)], { cwd: ROOT, stdio: 'ignore' }); process.on('exit', () => server.kill()); process.on('SIGTERM', () => process.exit(3)); await new Promise(r => setTimeout(r, 900));
  const browser = await chromium.launch();
  return { browser, stop: async () => { await browser.close(); server.kill(); if (fail.length) { console.log(`\n${fail.length} FAILED:\n` + fail.map(f => ' - ' + f).join('\n')); process.exit(1); } console.log('\nall passed'); },
    device: (site, F, o = {}) => device(browser, port, site, F, o) };
}
async function device(browser, port, site, F, { signedIn = true, storage = null } = {}) {
  const cx = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 412, height: 839 } }), p = await cx.newPage(), D = { p, cx, F, site };
  p.on('pageerror', e => check('no page error', false, e.message));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' });
    if (/^https:\/\/(lichess\.org|explorer\.lichess\.ovh)\//.test(u)) return F.route(r); return r.abort(); });
  await p.addInitScript(([u, s]) => { if (sessionStorage.getItem('j')) return; sessionStorage.setItem('j', '1'); if (u) localStorage.setItem('cst.lichessAuth', JSON.stringify({ username: u, token: 't', studyToken: 's' })); for (const k in s || {}) localStorage.setItem(k, s[k]); }, [signedIn ? F.user : null, storage]);
  const ready = () => p.waitForFunction(() => typeof progressLoaded !== 'undefined' && progressLoaded, null, { timeout: 60000 });
  const url = `http://localhost:${port}${site}`;
  await p.goto(url); await ready();
  D.tap = async (sel, ms = 250) => { await p.locator(sel).first().tap({ timeout: 15000 }); await p.waitForTimeout(ms); };
  D.text = () => p.evaluate(() => document.getElementById('app').innerText);
  D.reload = async () => { await p.waitForTimeout(300); await p.reload(); await ready(); };
  D.open = async () => { if (await p.$('#homeBtn')) await D.tap('#homeBtn'); await D.tap('#repOpen', 900); };
  // (nothing left under way: study written and read, two quiet looks in a row)
  D.settle = async (max = 60000) => { const t0 = Date.now(); let quiet = 0, n = -1; while (Date.now() - t0 < max && quiet < 3) { await p.waitForTimeout(500); const b = await p.evaluate(F_down => repSyncing || (typeof repImJob !== 'undefined' && !!repImJob && !repImJob.err) || !!repResetting || !!repRoomBusy || (typeof repPushN !== 'undefined' && (repPushN > 0 || !F_down && (repLoad().unsent || []).length > 0)), F.down); quiet = !b && n === F.log.length ? quiet + 1 : 0; n = F.log.length; } if (quiet < 3) check('Lichess up to date within a minute', false, await p.evaluate(() => [repSyncing, repPushN, repLoad().unsent, repStudyNote])); return quiet >= 3; };
  D.toRepertoire = async () => { for (let i = 0; i < 6; i++) { const v = await p.evaluate(() => screen === 'repertoire' && rep ? rep.view : ''); if (v === 'review') return; if (v === 'train') await D.tap('#repReview'); else if (v === '') await D.open(); else await D.tap(['#repImBack', '#repSeeBack', '#repLineBack', '#homeBtn', '#wzBack'].join(',')); } };
  D.lines = () => p.evaluate(() => Object.fromEntries(['w', 'b'].map(c => [c, repChunks(c).map(x => x.ch + ' :: ' + x.key).sort()])));
  // your moves the drills ask: "position move", each colour (less a side line of your study that this device's engine
  // graded Good: an alternative here, not on a device yet to check it; every: those too)
  D.asked = every => p.evaluate(every => { const alt = (c, k, m) => ((REPERTOIRE[c].n[k] || []).find(x => x[0] === m) || [])[1] === 2; return Object.fromEntries(['w', 'b'].map(c => { const s = new Set(); for (const x of repChunks(c)) { const g = new Chess(); let off = false; x.sans.forEach(m => { const k = repKey(g.fen()); if (g.turn() === c) { off = off || !every && alt(c, k, m); if (!off) s.add(k + ' ' + m); } g.move(m); }); } return [c, [...s]]; })); }, !!every);
  D.audit = async (what, { study = true } = {}) => {
    const a = await p.evaluate(() => { const bad = [], n = {}; for (const c of ['w', 'b']) { const L = repChunks(c), keys = L.map(x => x.key); n[c] = L.length;
        const dup = keys.filter((k, i) => keys.indexOf(k) !== i); if (dup.length) bad.push(['twice', dup]);
        for (const x of L) { const g = new Chess(); if (!x.sans.every(m => g.move(m))) bad.push(['not legal', x.key]); if (!x.sans.some((m, i) => (i % 2 === 0) === (c === 'w'))) bad.push(['no move of yours', x.key]); if (!x.ch || !REPERTOIRE[c].ch.includes(x.ch)) bad.push(['no chapter', x.ch, x.key]);
          const h = new Chess(); for (const m of x.sans) { const k = repKey(h.fen()); if (!repMoves(c, k).some(y => y[0] === m && y[1] !== 2)) { bad.push(['a move not in the repertoire', m, x.key]); break; } h.move(m); } } }
      const t = document.getElementById('app').innerText; if (/undefined|NaN|\[object|null/.test(t)) bad.push(['text', t.match(/.{0,40}(undefined|NaN|\[object|null).{0,40}/)[0]]);
      if (document.documentElement.scrollWidth > innerWidth + 1) bad.push(['wider than the phone', document.documentElement.scrollWidth]);
      return { bad, n, cn: repCounts(['w', 'b']).total, note: repStudyNote }; });
    check(what + ' (sound)', !a.bad.length && !/couldn't|Not (updated|imported)/.test(a.note), [a.bad.slice(0, 5), a.note]); return a; };
  // the screen's own count against the lines there
  D.countShown = async () => { await D.toRepertoire(); return p.evaluate(() => { const m = document.getElementById('app').innerText.match(/(\d+) lines?/); return [m ? +m[1] : 0, repColours().reduce((t, c) => t + repChunks(c).length, 0)]; }); };
  // an import by taps: a study of yours, its chapters (all, or those named)
  D.importStudy = async (id, names) => { await D.toImport('study'); await D.tap(`[data-study="${id}"]`, 700); if (!names) { const all = await p.$('#repImAll'); await D.tap(all ? '#repImAll' : '[data-ch="0"]'); }
    else for (const n of names) { const i = await p.evaluate(n => rep.im.sel.ch.findIndex(x => x.name.endsWith(n)), n); await D.tap(`[data-ch="${i}"]`); }
    if (await p.$('#repImStudy')) { await D.tap('#repImStudy', 500); await D.settle(); }
    await D.tap('#repImGo', 800); await D.settle(); return p.evaluate(() => repStudyNote); };
  D.toImport = async src => { if (await p.evaluate(() => screen !== 'repertoire' || !rep)) await D.open();
    if (await p.evaluate(() => rep.view !== 'import')) { if (await p.evaluate(() => rep.view === 'wizard')) await D.leaveWizard(); await D.toRepertoire(); await D.tap('#repImport'); }
    await D.tap(`[data-src="${src}"]`, 700); };
  // (your study, made by its button only)
  D.createStudy = async () => { await D.toRepertoire(); await D.tap('#repStudy', 800); await D.settle(); };
  // (the beta's empty repertoire opens on the wizard, which has no way to Import: the empty Repertoire page, put there)
  D.leaveWizard = () => p.evaluate(() => { rep.wz = null; rep.view = 'review'; render(); });
  // a line drilled to its end by tapping the board, as asked by the line; o.wrong: a wrong move first
  D.drill = async ({ wrong } = {}) => { const seen = []; for (let i = 0; i < 60; i++) { const s = await p.evaluate(() => { const d = rep.drill; if (!d) return { none: 1 }; if (d.done) return { done: 1, key: d.sans.join(' '), of: d.chunk.key, tries: d.miss }; if (d.wait) return { wait: 1 }; if (d.wrong) return { wrong: 1 };
        const fen = d.fens[d.fens.length - 1], g = new Chess(fen), m = g.move(repExpect(d)), h = new Chess(fen), w = h.moves({ verbose: true }).find(x => !x.promotion && !repMoves(d.c, repKey(fen)).some(y => y[0] === x.san)); return { from: m && m.from, to: m && m.to, w: [w.from, w.to], promo: m && m.promotion }; });
      if (s.none || s.done) return { ...s, seen }; if (s.wrong) { await D.tap('#repRetry', 500); continue; } if (s.wait) { await p.waitForTimeout(150); continue; }
      if (!s.from) return { stuck: 1, seen };
      const [f, t] = wrong && !seen.includes('wrong') ? s.w : [s.from, s.to]; if (wrong && !seen.includes('wrong')) seen.push('wrong'); else seen.push(f + t);
      await D.tap(`#board [data-sq="${f}"]`, 60); await D.tap(`#board [data-sq="${t}"]`, 300); }
    return { stuck: 2, seen }; };
  return D;
}
// what a study asks you, by its own reading (python-chess): what's missing from the drills
const missing = (asked, ...names) => names.flatMap(n => { const E = EXPECT[n], have = new Set(asked[E.col]); return E.chapters.flatMap(c => c.need.filter(x => !have.has(x)).map(x => `${n} · ${c.ch}: ${x}`)); });
const extra = (asked, ...names) => ['w', 'b'].flatMap(col => { const all = new Set(names.filter(n => EXPECT[n].col === col).flatMap(n => EXPECT[n].chapters.flatMap(c => c.need))); return asked[col].filter(x => !all.has(x)); });
module.exports = { start, check, at, missing, extra, EXPECT };
