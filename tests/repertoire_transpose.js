// tests/repertoire_transpose.js (node; needs playwright): the owner's real studies imported by taps on a phone, Lichess stood
// in at the network (splitting a chapter's text as it does): each chapter keeps its name, none is empty; a line that ends
// on your turn where another line of yours has the answer (another order of moves) gets it, in Repertoire, in the drill
// and in the study; one nobody answers is left as it is: in the drill, your last move, then theirs, then Line complete.
const { lichess } = require('./lib/lichess_fake.js'), { start, check, at } = require('./lib/journey.js');
(async () => { const T = await start(+process.env.PORT || 8836), F = lichess(), D = await T.device('/beta/', F);
  for (const id of ['ynIzoTxW', 'jrJsbfGa', 'EE3XFPUE']) await D.importStudy(id);
  await D.settle(); const S = F.repertoire()[0].chapters;
  at('import'); check('13 chapters, all with their names, none empty', S.length === 13 && !S.some(c => /^Chapter \d/.test(c.name) || c.body.trim() === '*' || !c.body.trim()), S.map(c => c.name + (c.body.length < 3 ? ' (empty)' : '')));
  const ends = () => D.p.evaluate(() => ['w', 'b'].flatMap(c => repDrillChunks(c).filter(x => { const g = new Chess(); x.sans.forEach(m => g.move(m)); return g.turn() === c; }).map(x => x.key)));
  const keys = async () => Object.values(await D.lines()).flat().map(x => x.split(' :: ')[1]);
  at('lines ending on your turn'); const E = (await ends()).sort(), K = await keys();
  const OPEN = ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nxd4 Qxd4 Qf6 e5 Qb6 Qxb6 axb6', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nxd4 Qxd4 d6 Nc3 Nf6 Bf4 Be7 O-O-O O-O'];
  check('only the two no line of yours answers', JSON.stringify(E) === JSON.stringify(OPEN.slice().sort()), E);
  const DONE = ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qf6 Be3 Bc5 c3', 'e4 c6 d4 d5 Nd2 dxe4 Nxe4 Bf5', 'e4 c6 Nc3 d5 d4 dxe4', 'e4 c6 Nf3 d5 Nc3 dxe4', 'd4 c6 e4 d5', 'd4 c6 c4 d5 Nf3 Nf6 Nc3 dxc4', 'd4 c6 c4 d5 cxd5 cxd5 Nc3 Nf6 Nf3 Nc6 Bf4 Bf5'];
  check('the seven others end with your move', DONE.every(k => K.includes(k)), DONE.filter(k => !K.includes(k)));
  check('as many lines as before', K.length === new Set(K).size && !DONE.some(k => K.includes(k.split(' ').slice(0, -1).join(' '))), K.length);
  await D.audit('completed'); const L = await D.lines(); await D.reload(); await D.open(); await D.settle();
  check('reloaded: the same', JSON.stringify(await D.lines()) === JSON.stringify(L), await D.lines());
  const N = await T.device('/beta/', F, { storage: { 'cst.rep': JSON.stringify({ study: F.repertoire()[0].id }) } }); await N.open(); await N.settle(); const LN = await N.lines();
  // (less 5. c3, a side move of the study: an alternative once this device's engine graded it Good)
  const less = (a, b) => ['w', 'b'].flatMap(c => a[c].filter(x => !b[c].includes(x) && !/Qf6 c3 Bc5 Be3$/.test(x)));
  check('another device, from the study alone: the same lines, the Setup chapters too', !less(L, LN).length && !less(LN, L).length, [less(L, LN), less(LN, L)]);
  // (Lichess's blank chapter left behind, its one removal after a reset refused: gone at the next reading, not only on the
  // device that reset; an empty chapter you named stays, and so does the blank one alone in the study)
  at('blank chapter'); const s = F.repertoire()[0], keep = s.chapters.length; s.chapters.unshift({ id: 'blankCh1', name: 'Chapter 1', o: 'white', fen: '', body: '*' }); s.chapters.push({ id: 'myNotes1', name: 'My notes', o: 'white', fen: '', body: '*' });
  await D.p.evaluate(() => repSyncStudy(true)); await D.settle();
  check('"Chapter 1", blank: gone; your own empty one kept', s.chapters.length === keep + 1 && !s.chapters.some(c => c.name === 'Chapter 1') && s.chapters.some(c => c.name === 'My notes'), s.chapters.map(c => c.name));
  s.chapters = s.chapters.filter(c => c.name !== 'My notes'); await D.p.evaluate(() => repSyncStudy(true)); await D.settle();
  check('the lines unchanged', JSON.stringify(await D.lines()) === JSON.stringify(L), 0);
  at('the drill'); const pl = await D.p.evaluate(async key => { const ch = repDrillChunks('w').find(x => x.key === key), pick = repPickChunk; repPickChunk = () => ch; rep.view = 'train'; rep.drill = null; render(); repPickChunk = pick;
    const d = rep.drill, out = []; const wait = ms => new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 30 && !d.done; i++) { if (d.wait) { await wait(100); continue; } const g = new Chess(d.fens[d.fens.length - 1]), m = g.move(ch.sans[d.sans.length]); repTry({ from: m.from, to: m.to }); if (d.sans.length === ch.sans.length - 1) out.push(['your last move', d.done, d.wait]); }
    await wait(200); return { out, sans: d.sans.join(' '), txt: document.getElementById('app').innerText.includes('Line complete') }; }, OPEN[0]);
  check('your last move, then theirs after the usual delay, then Line complete', JSON.stringify(pl.out) === '[["your last move",false,true]]' && pl.sans === OPEN[0] && pl.txt, pl);
  await T.stop(); })().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
