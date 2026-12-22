// tests/repertoire_kept.js (node; needs playwright): an opening outside the wizard's 24, worked out on this device: its
// card keeps its depths after a refresh (the browser's storage full or not), on another device, after a rule changed
// (REP_TREE_V); taken out, worked out again when added. Lichess's figures out of the small storage. (The engine's part
// stood in: the lines given.)
const { lichess } = require('./lib/lichess_fake.js'), { start, check, at } = require('./lib/journey.js');
(async () => { const T = await start(8798), K = 'w|g4', L = [['g4 d5 Bg2 e5 d4', 1], ['g4 e5 d4', 0.5], ['g4 c5 d4', 0.3]], lv = [[L[0][0]], [L[0][0], L[1][0]]];
  const card = async D => { await D.p.evaluate(() => { screen = 'home'; render(); }); await D.open(); await D.toImport('open'); await D.p.waitForTimeout(900); return D.p.evaluate(K => { const b = document.querySelector(`[data-rep-drop="${K}"]`); return b ? b.closest('.card').innerText.replace(/\s+/g, ' ') : null; }, K); }, ok = t => /Core 1 Solid 2 Advanced 3/.test(t || '');
  const build = D => D.p.evaluate(async ([L, lv]) => { repStarterLinesX = async () => ({ l: L, lv }); repQueueBuild('w', ['g4'], 'Grob Opening', 1); await new Promise(r => setTimeout(r, 2000)); }, [L, lv]);
  at('refresh: '); const A = await T.device('/beta/', lichess(), { signedIn: false }); await A.open(); await build(A); await A.reload(); let t = await card(A); check('its depths still there', ok(t), t);
  const st = await A.p.evaluate(() => JSON.parse(localStorage.getItem('cst.rep')));
  at('storage filled by the figures: '); const figs = {}; for (let i = 0; i < 9000; i++) figs['position ' + i] = [['e4', 1e6 + i], ['d4', 2e6 + i], ['pad' + 'x'.repeat(60), 1]];
  const B = await T.device('/beta/', lichess(), { signedIn: false, storage: { 'cst.stpop': JSON.stringify(figs) } });
  await B.p.evaluate(() => { for (const n of [200000, 20000, 1000, 50]) { try { for (let i = 0; ; i++) localStorage.setItem('zz' + n + '_' + i, 'x'.repeat(n)); } catch (e) {} } }); await B.open(); await B.p.evaluate(() => repStartersLoad()); await B.p.waitForTimeout(1500);
  const mv = await B.p.evaluate(async () => [localStorage.getItem('cst.stpop') === null, (await repXLoad()).size]); check('the figures moved out, none lost', mv[0] && mv[1] === 9000, mv); await build(B); await B.reload(); t = await card(B); check('its depths still there', ok(t), t);
  check('the figures still there', await B.p.evaluate(async () => (await repXLoad()).size) === 9000, null);
  at('another device: '); const C = await T.device('/beta/', lichess(), { signedIn: false, storage: { 'cst.rep': JSON.stringify({ ...st, tm: st.tm }) } }); t = await card(C); check('its depths there, from your account\'s copy', ok(t), t);
  at('a rule changed: '); const old = JSON.parse(JSON.stringify(st)); old.sto[K].t.v = 1; const D = await T.device('/beta/', lichess(), { signedIn: false, storage: { 'cst.rep': JSON.stringify(old) } }); t = await card(D); check('its depths still there', ok(t), t);
  await D.tap(`[data-rep-depth="${K}|2"]`); check('deeper: 3 lines', await D.p.evaluate(() => repChunks('w').length) === 3, null);
  await D.tap(`[data-rep-drop="${K}"]`); await D.tap(`[data-rep-drop="${K}"]`); check('taken out: worked out again when added', await D.p.evaluate(K => !repStarters[K] && !repChunks('w').length, K), null);
  at('saved the old way: '); const o2 = JSON.parse(JSON.stringify(st)); const tr = o2.sto[K].t; delete o2.sto[K].t; const E = await T.device('/beta/', lichess(), { signedIn: false, storage: { 'cst.rep': JSON.stringify(o2), 'cst.repTrees': JSON.stringify({ [K]: { ...tr, v: 12 } }) } }); t = await card(E); check('its depths back', ok(t), t);
  const F = await T.device('/beta/', lichess(), { signedIn: false, storage: { 'cst.rep': JSON.stringify(o2) } }); t = await card(F); check('lost already: its number of lines said', /2 lines/.test(t || ''), t);
  at('refresh while two are being added: '); const G = await T.device('/beta/', lichess(), { signedIn: false }); await G.open(); const slow = () => G.p.evaluate(() => { repStarterLines = () => new Promise(() => {}); });
  await slow(); await G.p.evaluate(() => { repQueueBuild('w', ['g4'], 'Grob Opening', 1); repQueueBuild('w', ['Na3'], 'Sodium Attack', 1); }); await G.reload(); await slow(); await G.open(); await G.p.waitForTimeout(500);
  const q = () => G.p.evaluate(() => repBuilds.filter(b => !b.cancel).map(b => b.name)); check('both start again', (await q()).join() === 'Grob Opening,Sodium Attack', await q());
  await G.p.evaluate(() => repCancelBuild('w|Na3')); await G.reload(); await slow(); await G.open(); await G.p.waitForTimeout(500); check('one cancelled: not back', (await q()).join() === 'Grob Opening', await q());
  at('added on the desktop before its depths were sent, one account: '); let remote = null; const acct = async (D) => { await D.p.exposeFunction('__get', () => remote).catch(() => {}); await D.p.exposeFunction('__set', v => { remote = v; }).catch(() => {}); };
  const join = D => D.p.evaluate(async () => { metaCol = { doc: () => ({ get: async () => { const v = await window.__get(); return { exists: !!v, data: () => v && JSON.parse(v) }; }, set: async v => window.__set(JSON.stringify(v)) }) }; await repPull(true); });
  const o3 = JSON.parse(JSON.stringify(o2)); o3.tm = { ['sto|' + K]: 1000 }; remote = JSON.stringify({ v: 1, tm: o3.tm, sto: o3.sto, lines: o3.lines, add: o3.add, newCh: o3.newCh });
  const phone = await T.device('/beta/', lichess(), { signedIn: false, storage: { 'cst.rep': JSON.stringify(o3) } }); await acct(phone); await join(phone); t = await card(phone); check('the phone: its number of lines only', /2 lines/.test(t || ''), t);
  const desk = await T.device('/beta/', lichess(), { signedIn: false, storage: { 'cst.rep': JSON.stringify(o3), 'cst.repTrees': JSON.stringify({ [K]: { ...tr, v: 13 } }) } }); await acct(desk); await join(desk); t = await card(desk); check('the desktop, opened again: its depths', ok(t), t);
  await desk.p.waitForTimeout(5500); check('sent to the account', !!((JSON.parse(remote).sto || {})[K] || {}).t, null); await phone.p.evaluate(() => repPull(true)); await phone.p.waitForTimeout(600); t = await card(phone); check('the phone: its depths too', ok(t), t);
  await T.stop(); })().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
