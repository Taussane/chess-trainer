// The explorer's Load a game > PGN (beta), on a phone, by taps: one game pasted or opened from a file loads at once, several
// are listed, a game cut by an unreadable move says so, other text finds nothing; comments, variations, a set-up position,
// Lichess's analysis. The engine is stood in for (it never answers). SHOTS=dir keeps screenshots, phone and desktop.
const { chromium, devices } = require('playwright'); const { spawn } = require('child_process'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PORT = 8973, SHOTS = process.env.SHOTS;
const cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8'), LI = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/lichess-analysed.json'), 'utf8'))[0].pgn;
const ONE = `[Event "Club night"]\n[White "Anna <b>"]\n[Black "Ben"]\n[Date "2024.05.??"]\n[WhiteElo "1850"]\n[Result "1-0"]\n\n1. e4 {best; by test\n\n[Event "no"]} e5 2. Nf3 (2. f4 exf4 3. Bc4) 2... Nc6 $1 3. Bc4 Bc5 ; a note\n4. b4 Bxb4 5. c3 Ba5 6. 0-0 d6 7. d4 exd4 8. Qb3 1-0`;
const BXC = `[Event "B"]\n[White "C"]\n[Black "D"]\n[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6 bxc6 0-1`;
const FEN = `[Event "Endgame"]\n[SetUp "1"]\n[FEN "8/8/8/4k3/8/8/4P3/4K3 b - - 0 40"]\n\n40... Ke4 41. Kd2 Kd4 42. e3+ *`;
const CUT = `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Qh8 Nf6 5. O-O Be7 *`;
(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(); let bad = 0; const check = (n, ok, x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, ok ? '' : JSON.stringify(x)); };
  const open = async (o, at) => { const c = await b.newContext(o), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e)));
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    await p.goto(`http://localhost:${PORT}/${at}`); await p.waitForTimeout(2500);
    await p.evaluate(() => { bgEval = () => new Promise(() => {}); screen = 'explorer'; render(); }); await p.waitForTimeout(400); return p; };
  try {
    const p = await open({ ...devices['Pixel 5'] }, 'beta/');
    const pick = async () => { await p.tap('#xpLoad'); await p.tap('[data-gp="pgn"]'); await p.waitForTimeout(100); };
    const state = () => p.evaluate(() => ({ open: !!document.getElementById('gpModal'), g: explorer && explorer.game && { t: explorer.game.title, n: explorer.fens.length - 1, last: explorer.sans[explorer.sans.length - 1] },
      rows: [...document.querySelectorAll('.gp-row')].map(x => x.innerText.replace(/\s+/g, ' ')), none: (document.querySelector('#gpList .xpg-note') || {}).textContent || '', v: (document.getElementById('gpPgn') || {}).value }));
    await pick(); let s = await state(); check('an empty field, nothing said', s.open && !s.rows.length && !s.none, s);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/phone-empty.png' });
    await p.fill('#gpPgn', ONE); await p.waitForTimeout(300); s = await state();
    check('one game pasted opens at once, whole', !s.open && s.g && s.g.t === 'Anna <b> – Ben · 2024' && s.g.n === 15 && s.g.last === 'Qb3', s);
    const seen = await p.evaluate(() => [document.querySelector('.pos-title').innerText, ...[...document.querySelectorAll('.pl-line')].map(x => x.innerText)].join('|')); check('its event, date, names and rating shown', /Club night · May 2024/.test(seen) && /Anna <b>/.test(seen) && /1850/.test(seen), seen);
    if (SHOTS) { await p.evaluate(() => explorerGo(15)); await p.waitForTimeout(500); await p.screenshot({ path: SHOTS + '/phone-game.png' }); }
    await pick(); await p.fill('#gpPgn', [ONE, BXC, FEN, CUT.replace(/^/, '[White "E"]\n[Black "F"]\n\n')].join('\n\n')); await p.waitForTimeout(400); s = await state();
    check('several are listed, the field empty again', s.open && s.rows.length === 4 && s.v === '', s);
    check('a game that can\'t be read to its end says where', /Unreadable after move 3/.test(s.rows[3]) && !/Unreadable/.test(s.rows.slice(0, 3).join()), s.rows);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/phone-list.png' });
    await p.tap('.gp-row >> nth=1'); await p.waitForTimeout(200); s = await state(); check('a pawn takes on c6', s.g.n === 8 && s.g.last === 'bxc6', s);
    await pick(); s = await state(); check('the list is still there', s.rows.length === 4, s);
    await p.tap('.gp-row >> nth=2'); await p.waitForTimeout(200);
    const f = await p.evaluate(() => { const o = { fen: explorer.fens[0], n: explorer.fens.length - 1, li: explorerLichessUrl(explorer) }; for (const m of ['game', 'stats', 'imbalances']) { explorer.mode = m; render(); } return o; });
    check('from a set-up position', f.fen.startsWith('8/8/8/4k3') && f.n === 4 && /analysis\/standard/.test(f.li), f);
    await pick(); await p.fill('#gpPgn', 'hello, this is not a game at all'); await p.waitForTimeout(400); s = await state(); check('other text: no game found, the text kept', s.open && s.none === 'No game found.' && !!s.v, s);
    await p.fill('#gpPgn', ''); await p.waitForTimeout(400); s = await state(); check('emptied: nothing said', !s.none, s);
    await p.fill('#gpPgn', CUT); await p.waitForTimeout(400); s = await state(); check('moves alone, one unreadable: listed, not opened', s.open && s.rows.length === 1 && /White – Black/.test(s.rows[0]), s);
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.tap('#gpFile')]); await fc.setFiles({ name: 'g.pgn', mimeType: 'application/x-chess-pgn', buffer: Buffer.from('\uFEFF' + LI.replace(/\n/g, '\r\n')) }); await p.waitForTimeout(400);
    const l = await p.evaluate(() => ({ open: !!document.getElementById('gpModal'), src: explorer.game.src, ev: explorer.game.E.filter(e => e && e.li).length, n: explorer.game.fens.length, mine: myGames.length }));
    check('a file opens too, with Lichess\'s analysis, not added to My games', !l.open && l.src === 'pgn' && l.ev >= l.n - 1 && l.mine === 0, l);
    await p.tap('#xpLoad'); await p.tap('[data-gp="masters"]'); await p.waitForTimeout(200); await p.tap('.gp-row'); await p.waitForTimeout(300); s = await state(); check('a master game still opens', !s.open && s.g && s.g.n > 5, s);
    check('no page error', !p.errs.length, p.errs);
    const q = await open({ ...devices['Pixel 5'] }, ''); await q.tap('#xpLoad'); check('beta only for now', await q.locator('[data-gp]').count() === 2);
    if (SHOTS) { const d = await open({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, 'beta/'); await d.click('#xpLoad'); await d.click('[data-gp="pgn"]'); await d.fill('#gpPgn', [ONE, BXC, FEN].join('\n\n')); await d.waitForTimeout(400); await d.screenshot({ path: SHOTS + '/desktop.png' });
      const w = await open({ viewport: { width: 873, height: 380 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'fr-FR' }, 'beta/'); await w.click('#xpLoad'); await w.click('[data-gp="pgn"]'); await w.fill('#gpPgn', CUT); await w.waitForTimeout(400); await w.screenshot({ path: SHOTS + '/sideways-fr.png' }); }
  } catch (e) { bad++; console.log('FAIL', e.message); } finally { await b.close(); server.kill(); }
  console.log(bad ? bad + ' failed' : 'ok'); process.exit(bad ? 1 : 0);
})();
