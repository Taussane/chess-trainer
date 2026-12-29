// tests/repertoire_marks.js (node; needs playwright): Import › Study, by taps on a phone: what's in your repertoire
// already is said on each study and each chapter; All chapters leaves those out; a chapter with new lines says how many.
const { lichess } = require('./lib/lichess_fake.js'), { start, check, at } = require('./lib/journey.js');
(async () => { const T = await start(+(process.env.PORT || 9437)), F = lichess(), D = await T.device('/beta/', F, { signedIn: true }), p = D.p;
  const list = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-study]')].map(b => [b.dataset.study, (b.parentNode.querySelector('.rep-im-in') || {}).textContent || ''])));
  const chs = () => p.evaluate(() => [...document.querySelectorAll('[data-ch]')].map(b => ({ n: b.querySelector('.rep-op-name').textContent, sub: b.querySelector('.rep-op-mv').textContent, in: !!b.querySelector('.rep-im-in'), on: b.classList.contains('on') })));
  at('nothing imported yet'); await D.open(); await D.toImport('study'); await D.settle(); let l = await list();
  check('no mark on any study', Object.keys(l).length === 4 && Object.values(l).every(x => !x), l);
  at('two chapters of the Scotch imported'); await D.tap('[data-study="ynIzoTxW"]', 900); let c = await chs(); const N = c.length; check('no chapter marked', N > 3 && c.every(x => !x.in), c);
  await D.tap('[data-ch="0"]'); await D.tap('[data-ch="1"]'); if (await p.$('#repImStudy')) { await D.tap('#repImStudy', 500); await D.settle(); } await D.tap('#repImGo', 800); await D.settle();
  await D.toImport('study'); await D.settle(); l = await list(); const k = +(l.ynIzoTxW.match(/^(\d+) of (\d+) chapters$/) || [])[1]; check('the Scotch: some of its chapters, the others nothing', k >= 2 && k < N && !l.jrJsbfGa, l);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/studies.png' });
  await D.tap('[data-study="ynIzoTxW"]', 900); c = await chs(); check('its two chapters marked, as many as the list says', c[0].in && c[1].in && c.filter(x => x.in).length === k, c);
  await D.tap('#repImAll'); c = await chs(); check('All chapters: those not in yet only', c.every(x => x.on === !x.in), c);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/chapters.png' });
  await D.tap('#repImAll'); check('again: none', (await chs()).every(x => !x.on)); await D.tap('#repImAll'); await D.tap('#repImGo', 800); await D.settle();
  at('the whole study imported'); await D.toImport('study'); await D.settle(); l = await list(); check('the Scotch: in your repertoire', l.ynIzoTxW === 'In your repertoire', l);
  await D.tap('[data-study="ynIzoTxW"]', 900); c = await chs(); check('every chapter marked, side moves to avoid included', c.every(x => x.in), c.filter(x => !x.in));
  at('a line added to it on Lichess since'); F.studies.ynIzoTxW.chapters[1].body = F.studies.ynIzoTxW.chapters[1].body.replace(/\*?\s*$/, '') ; F.studies.ynIzoTxW.chapters[1] = { ...F.studies.ynIzoTxW.chapters[1], fen: '', body: '1. e4 (1. a3 a5 2. h3) 1... e5 2. Nf3 Nc6 3. d4 *' };
  await D.tap('#repImBackSrc'); await D.tap('[data-study="ynIzoTxW"]', 900); c = await chs(); check('says how many lines are new', /2 lines · 1 new$/.test(c[1].sub) && !c[1].in, c[1]);
  at('Lichess not answering that read'); { const F2 = lichess(), h = F2.route; F2.route = r => /export\.pgn/.test(r.request().url()) && r.request().method() !== 'OPTIONS' ? r.fulfill({ status: 429, body: '' }) : h(r); const D2 = await T.device('/beta/', F2, { signedIn: true }); await D2.open(); await D2.toImport('study'); await D2.settle();
    const n = await D2.p.evaluate(() => [document.querySelectorAll('[data-study]').length, document.querySelectorAll('.rep-im-in').length]); check('the list as before, no mark', n.join() === '4,0', n); }
  await T.stop(); })().catch(e => { console.log('CRASH', e.stack.slice(0, 700)); process.exit(2); });
