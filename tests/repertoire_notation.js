// tests/repertoire_notation.js (node; needs playwright): Settings' notation (symbols, your language's letters) followed on
// every trainer screen, in English and French: no move left in English letters, sentences still translated.
const { lichess } = require('./lib/lichess_fake.js'), { start, check, at } = require('./lib/journey.js');
(async () => { const T = await start(8906);
  for (const [nt, lang] of [['symbols', 'en'], ['symbols', 'fr'], ['local', 'fr']]) { at(nt + ' ' + lang + ': ');
    const D = await T.device('/beta/', lichess(), { signedIn: false }), p = D.p; await p.evaluate(([n, l]) => { settings.notation = n; settings.lang = l; saveSettings(); setLanguage(); render(); }, [nt, lang]);
    const seen = [], look = async what => { await p.waitForTimeout(350); const r = await p.evaluate(nt => { const t = document.body.innerText, raw = nt === 'local' ? /(^|[^A-Za-zÀ-ÿ])([QNKB][a-h1-8]?x?[a-h][1-8][+#]?)(?![a-z0-9])/g : /(^|[^A-Za-zÀ-ÿ])([KQRBN][a-h1-8]?x?[a-h][1-8][+#]?)(?![a-z0-9])/g;
      return { raw: [...t.matchAll(raw)].map(m => m[2]).slice(0, 5), left: /[\uE100-\uE113]/.test(t), figs: document.querySelectorAll('#app .fig').length, t: document.getElementById('app').innerText.replace(/\s+/g, ' ').slice(0, 260) }; }, nt);
      seen.push([what, r.raw, r.figs]); check(what + ': no move in English letters', !r.raw.length && !r.left, [r.raw, r.left, r.t]); return r; };
    const view = (v, f) => p.evaluate(([v, f]) => { screen = 'repertoire'; rep = rep || { c: 'both', drill: null }; rep.view = v; if (f) eval(f); render(); }, [v, f || '']);
    await D.open(); await look('wizard'); await p.evaluate(async () => { await repStartersLoad(); repQueueBuild('w', 'e4 e5 Nf3 Nc6 d4'.split(' '), 'Scotch Game', 1); repQueueBuild('b', ['e4', 'c6'], 'Caro-Kann Defense', 0); }); await p.waitForTimeout(1500);
    const rv = await (view('review'), look('Repertoire')); if (nt === 'symbols') check('Repertoire: pieces drawn', rv.figs > 50, rv.figs);
    await p.locator('.rep-view').nth(4).tap(); for (let i = 0; i < 3; i++) { await look('Your line ' + i); if (await p.$('#repSeeNext:not([disabled])')) await D.tap('#repSeeNext', 200); }
    if (await p.$('#repSeeEdit')) { await D.tap('#repSeeEdit', 1800); const e = await look('Edit line'); await D.tap('#repPop', 300); await look('Edit line, popularity'); }
    await view('import', "rep.im={path:[],q:'Scotch',src:'open'}"); await look('Import › Openings');
    await D.tap('[data-add]', 2500); const l = await look('New line'); await D.tap('#repPop', 400); await look('New line, popularity');
    if (lang === 'fr') check('its sentence still in French', !/Top move|Most played|No games/.test(l.t), l.t);
    // (a move off the line, from your games)
    await p.evaluate(() => { const sans = 'e4 e5 Nf3 Nc6 Bc4'.split(' '), g = new Chess(); sans.slice(0, -1).forEach(m => g.move(m)); const x = { id: 'd|w|' + repKey(g.fen()) + '|Bc4', kind: 'dev', c: 'w', k: repKey(g.fen()), san: 'Bc4', sans, main: 'd4', replies: {}, n: 3 };
      repStats = { ...(repStats || {}) }; rep.view = 'line'; rep.lv = { id: x.id, op: x, ply: 4, from: 'import' }; render(); }).catch(() => {}); await p.waitForTimeout(1800); await look('Off your line');
    // (a drill: a wrong move, its answer)
    await p.evaluate(() => { rep.view = 'train'; repStart(); render(); }); await p.waitForTimeout(700); await look('Drill'); await D.drill({ wrong: true }).catch(() => {}); await look('Drill, done');
    await D.cx.close(); }
  await T.stop(); })().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
