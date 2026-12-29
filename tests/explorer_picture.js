// tests/explorer_picture.js (node; needs playwright): Load a game's camera (beta), by taps on a phone, with the real
// reader: a video's page (White at the bottom, the last move lit: White to move without asking) and a phone's picture
// (Black at the bottom, nothing lit: who is to move asked first), each read whole; a square corrected; what can't be a
// position not allowed, or said; no board in the picture: the frame, placed by hand; a file that isn't a picture; a picture pasted.
const { chromium, devices } = require('playwright'); const { spawn } = require('child_process'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PORT = 8977, cj = fs.readFileSync(path.join(ROOT, 'vendor/chess.js/chess.js'), 'utf8'), PIC = n => path.join(ROOT, 'tests/data', n);
(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800)); const b = await chromium.launch(); let bad = 0;
  const check = (n, ok, x) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, ok ? '' : JSON.stringify(x)); };
  try {
    const p = await (await b.newContext({ ...devices['Pixel 5'] })).newPage(); p.on('pageerror', e => check('no page error', false, e.message));
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://localhost')) return r.continue(); if (u.includes('chess.js')) return r.fulfill({ body: cj, contentType: 'application/javascript' }); return r.abort(); });
    const go = async at => { await p.goto(`http://localhost:${PORT}/${at}`); await p.waitForTimeout(2000); await p.evaluate(() => { bgEval = () => new Promise(() => {}); screen = 'explorer'; render(); }); await p.tap('#xpLoad'); };
    await go(''); check('not on the live site yet', !(await p.$('#gpCam'))); await go('beta/');
    const shown = () => p.evaluate(() => ({ at: [...document.querySelectorAll('#ppFlip .active, #ppTurn .active')].map(x => x.textContent).join('|'), off: (document.getElementById('ppGo') || {}).disabled, doubt: document.querySelectorAll('.pp-doubt').length, cas: [...document.querySelectorAll('[data-k]')].map(x => x.dataset.k).join(''), note: (document.querySelector('.pp-note') || {}).innerText }));
    const load = async f => { if (!(await p.$('#gpCamIn'))) await p.tap('#xpLoad'); await p.setInputFiles('#gpCamIn', f); }, board = () => p.waitForSelector('.pp-board', { timeout: 20000 });
    const fen = () => p.evaluate(() => explorer.fens.join('|') + ' ' + (explorer.flip ? 'flipped' : ''));
    await load(PIC('picture-video.jpg')); await board(); let s = await shown();
    check('a video\'s page: White at the bottom, White to move, Black\'s castling offered, no doubt', s.at === 'White|White' && !s.off && s.cas === 'kq' && !s.doubt, s);
    await p.tap('[data-k="q"]'); await p.tap('#ppGo'); await p.waitForTimeout(300); let f = await fen(); check('the position, whole, castling as said', f === 'r2qk2r/ppp1bppp/2np1n2/4p3/2B1P1b1/2NP1N2/PPP2PPP/R1BQ1RK1 w k - 0 1 ', f);
    check('said where it comes from; Reset offered', /^From a picture/.test(await p.evaluate(() => document.querySelector('.pos-title').innerText)) && await p.evaluate(() => { document.getElementById('xpLoad').click(); return !!document.getElementById('gpReset'); }));
    await load(PIC('picture-phone.jpg')); await board(); s = await shown(); check('a phone\'s: Black at the bottom, who is to move asked', s.at === 'Black' && s.off && !s.doubt && await p.evaluate(() => !!document.querySelector('.pp-row.ask')), s);
    await p.tap('#ppTurn [data-v="b"]'); await p.tap('#ppGo'); await p.waitForTimeout(300); f = await fen(); check('the position, the board turned', f === '2r3k1/pp3ppp/4p3/3q4/3P4/P4Q2/1P3PPP/4R1K1 b - - 0 1 flipped', f);
    await load(PIC('picture-phone.jpg')); await board(); await p.tap('[aria-label="g8"]'); await p.tap('[data-p=""]'); s = await shown(); check('a king taken off: said, nothing to load', /needs one king/.test(s.note) && s.off, s);
    await p.tap('[aria-label="h8"]'); await p.tap('[data-p="k"]'); await p.tap('[aria-label="c8"]'); await p.tap('[data-p="R"]'); s = await shown(); check('a king in check: its side to move, without asking', s.at === 'Black|Black' && !s.off, s);
    await p.tap('[aria-label="a1"]'); check('a pawn can\'t be put on the first rank', await p.evaluate(() => ['P', 'p'].every(x => document.querySelector(`[data-p="${x}"]`).disabled) && !document.querySelector('[data-p="Q"]').disabled));
    await p.tap('[data-p="k"]'); const kings = () => p.evaluate(() => [...document.querySelectorAll('.pp-board .pc-bK')].map(x => x.closest('[data-q]').getAttribute('aria-label')).join()); check('a second king: the first one moves there', await kings() === 'a1', await kings());
    // the frame: Cancel, then the phone's Back, go to the board as corrected; Back once more closes
    for (const [n, f] of [['Cancel', () => p.tap('#ppClose')], ['the phone\'s Back', () => p.goBack()]]) { await p.tap('#ppFrame'); await p.waitForSelector('.pp-fr'); await f(); await p.waitForTimeout(400); check(`the frame, ${n}: the board as corrected`, !!(await p.$('.pp-board')) && await kings() === 'a1'); }
    await p.goBack(); await p.waitForTimeout(400); check('Back again: closed, still in the explorer', !(await p.$('#ppModal')) && await p.evaluate(() => screen === 'explorer'));
    // can castle: one king a side, off in grey, kept while the board is turned
    await load(PIC('picture-video.jpg')); await board(); const cas = () => p.evaluate(() => ({ k: document.querySelectorAll('.pp-cas .pc').length, on: document.querySelectorAll('.pp-cas .chip-btn.on').length, all: document.querySelectorAll('.pp-cas .chip-btn').length, off: document.querySelectorAll('.pp-cas .chip-btn:disabled').length }));
    await p.tap('[data-k="q"]'); let z = await cas(); check('one king, two badges, one off', z.k === 1 && z.on === 1 && z.all === 2, z); await p.tap('#ppFlip [data-v="b"]'); z = await cas(); check('turned: still there, greyed', z.k === 1 && z.on === 0 && z.all === 2 && z.off === 2, z); await p.tap('#ppFlip [data-v="w"]'); z = await cas(); check('turned back: as it was', z.on === 1 && !z.off, z); await p.tap('#ppClose');
    check('two kings or a pawn on the edge read: never kept', await p.evaluate(() => { const R = [...Array(64)].map(() => { const e = Array(13).fill(0); e[0] = 1; return e; }), put = (q, o) => { R[q] = Array(13).fill(0); for (const i in o) R[q][i] = o[i]; }; put(4, { 12: .9, 11: .1 }); put(20, { 12: .8, 11: .2 }); put(60, { 6: .95, 0: .05 }); put(3, { 7: .9, 0: .1 }); const S = picSettle(R); return S[4].join() === 'k,true' && S[20].join() === 'q,false' && S[60][0] === 'K' && S[3].join() === ',false'; }));
    const blank = await p.evaluate(() => new Promise(r => { const c = document.createElement('canvas'); c.width = 600; c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#456'; x.fillRect(0, 0, 600, 400); r(c.toDataURL('image/png').split(',')[1]); }));
    await load({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(blank, 'base64') }); await p.waitForSelector('.pp-fr'); s = await shown(); check('no board: said, the frame to place', /No board found/.test(s.note), s);
    { const g = await (await p.$('.pp-fr')).boundingBox(); await p.mouse.move(g.x, g.y); await p.mouse.down(); await p.mouse.move(g.x + 40, g.y + 30, { steps: 4 }); await p.mouse.up(); const h = await (await p.$('.pp-fr')).boundingBox(); check('its corner follows', Math.abs(h.x - g.x - 40) < 3 && Math.abs(h.y - g.y - 30) < 3 && Math.abs(h.x + h.width - g.x - g.width) < 2, { g, h }); }
    await p.tap('#ppGo'); await board(); s = await shown(); check('an empty board read', /needs one king/.test(s.note), s); await p.tap('#ppClose');
    await load({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') }); await p.waitForTimeout(500); s = await shown(); check('not a picture: said', /can't be opened/.test(s.note), s); await p.tap('#ppClose');
    await p.tap('#xpLoad'); await p.evaluate(async u => { const d = new DataTransfer(); d.items.add(new File([await (await fetch(u)).blob()], 'x.jpg', { type: 'image/jpeg' })); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, '/tests/data/picture-video.jpg'); await board(); check('a picture pasted: read too', (await shown()).at === 'White|White');
  } catch (e) { bad++; console.log('CRASH', e.message.slice(0, 500)); }
  await b.close(); server.kill(); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
})();
