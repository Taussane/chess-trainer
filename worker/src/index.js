// The account server (Cloudflare Worker + D1). See docs/accounts.md.
//
// Two ways to sign in, both ending in a Bearer token on every request (the token is never stored,
// only its SHA-256):
//  - Lichess (X-Auth-Site: lichess): the player's own Lichess token, checked with Lichess itself
//    (/api/account), then remembered for a day.
//  - Google (X-Auth-Site: app): POST /api/login/google with the ID token Google gave the page; it is
//    checked here (Google's signature, this site's client id, not expired, email verified), and the
//    page gets a token of ours, valid until logging out (or 180 days unused).
// The player is a *connection* (lichess, google) of one of our accounts; the first sign-in creates
// the account. Each request then reads or writes that account's rows only.
//
//   GET    /api/health                  is the server up (no sign-in)
//   POST   /api/login/google {idToken}  sign in with Google -> {token, email}
//   POST   /api/link/lichess {token}    add a Lichess login to this account ("Connect Lichess" from a
//                                       Google account); if that login already has an account, the
//                                       two are merged into this one: progress, games and settings
//   GET    /api/me                      account, its connections
//   GET    /api/results?after=&limit=   results after a time, oldest first (at most 1000)
//   POST   /api/results   {rows:[…]}    add results (a row already there is ignored)
//   GET    /api/games                   all games
//   POST   /api/games     {games:[…]}   add or replace games
//   DELETE /api/games/:id               remove one game
//   GET    /api/meta/:name              a small document (profile, chesscom, replay, games-cleared, repertoire…)
//   PUT    /api/meta/:name              replace it
//   GET    /api/chesscom/player?user=   a Chess.com player's name as Chess.com spells it (404: none; no sign-in)
//   GET    /api/chesscom/games?user=&since=&max=  (max: default 100, at most 200)
//                                       their newest games played after `since` (ms), as PGN text:
//                                       live games only (no daily, no variants), newest first
//   POST   /api/ev  {did, sid, ctx, ev:[…]}  anonymous usage counts from this site (no sign-in; see events)
//   GET    /api/metrics?days=           the usage dashboard's figures (the owner's account only)
//   POST   /api/kofi  (Ko-fi's form: data=…)  a Ko-fi payment, sent by Ko-fi; checked with its verification token
//                                       (secret KOFI_TOKEN); only the amount, currency, type and date are kept
//   GET    /api/hidden                  positions hidden for everyone: ["<exercise>|<key>", …] (no sign-in)
//   POST   /api/hidden {a, key, fen, label}  hide a position for everyone; DELETE /api/hidden?a=&key= shows it again (owner)
//   POST   /api/feedback {did, msg, email, screen, lang, desk, app}  a message from the Feedback form (no sign-in; from
//                                       this site only; a few per device a day); POST /api/feedback/done {id} files it (owner)
//   GET    /api/inbox                   new messages and reported positions waiting (owner): {feedback, reports}
//   POST   /api/report {did, a, key, fen, …}  a position reported as doubtful (no sign-in; from this site only)
//   DELETE /api/report?a=&key=          dismiss a reported position (the owner's account only)
//   POST   /api/share {code}            a shared position's link made short -> {id} (no sign-in; from this site only)
//   GET    /api/share/:id               the shared position behind a short link -> {code} (no sign-in)
//   POST   /api/share {code, pic}       the same with its picture (card.js) -> {id}, for go.chessstrategy.org/:id
//   GET    /:id  /:id.png               that link's page (its picture for the chat apps, then on to the site), its picture
//   DELETE /api/session                 forget this sign-in here (log out)
//   DELETE /api/account                 delete the account and everything in it

const SITES = {
  // How each site's sign-in is checked: its token -> { id, username } of the player.
  lichess: async token => {
    const r = await fetch('https://lichess.org/api/account', { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json',
      'User-Agent': 'chess-trainer-api (https://github.com/Taussane/chess-trainer)' } });
    if (r.status === 429) throw fail(503, 'Lichess is busy (too many requests); try again in a minute');
    if (r.status >= 500) throw fail(503, 'Lichess did not answer (' + r.status + ')');
    if (!r.ok) return null;
    const a = await r.json();
    return a && a.id && a.username ? { id: String(a.id), username: String(a.username) } : null;
  },
};
import { cardPng, cardWords, cleanPic } from './card.js';
const VERSION = '2026-11-15.9';   // shown by /api/health: which version is deployed
const DAY = 864e5, APP_SESSION_DAYS = 180, MAX_ROWS = 500, MAX_GAME_BYTES = 200000, MAX_RESULT_BYTES = 4000;
// What one account can keep. Games: the app keeps per site your newest 100 plus up to 100 older ones with
// positions still to replay; a sync adds the new ones before the oldest go, hence 300. Results: years of play.
const GAME_SITES = ['lichess', 'chesscom'], MAX_GAMES_PER_SITE = 300, MAX_RESULTS = 200000;
const META_NAMES = ['profile', 'replay', 'settings', 'chesscom', 'games-cleared', 'repertoire'];   // (repertoire: the Opening trainer's state, its Lichess study's id with it)
const gameSite = g => typeof g.site === 'string' ? g.site : String(g.id).startsWith('cc-') ? 'chesscom' : 'lichess';   // as the app's siteOf

// Requests per address and minute (Cloudflare's rate limiting, bindings in wrangler.toml; absent when run
// locally): RL_ALL for everything, RL_OUT for what makes this server ask another site (Lichess checking a
// login, Google's keys, Chess.com), so no one can use it to flood them.
async function limit(req, env, binding) {
  const rl = env[binding];
  if (!rl || typeof rl.limit !== 'function') return;
  const key = req.headers.get('CF-Connecting-IP') || 'unknown';
  const { success } = await rl.limit({ key });
  if (!success) throw fail(429, 'too many requests; try again in a minute');
}
const UA = { 'User-Agent': 'chess-trainer-api (https://github.com/Taussane/chess-trainer)' };

export default {
  async fetch(req, env) {
    const cors = corsHeaders(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: cors ? 204 : 403, headers: cors || {} });
    try {
      const res = await route(req, env);
      if (cors) for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
      return res;
    } catch (e) {
      const res = json({ error: e.status ? e.message : 'server error' }, e.status || 500);
      if (cors) for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
      return res;
    }
  },
};

function corsHeaders(req, env) {
  const origin = req.headers.get('Origin');
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin, Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Auth-Site',
    'Access-Control-Max-Age': '86400',
  };
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const fail = (status, message) => Object.assign(new Error(message), { status });

async function route(req, env) {
  const url = new URL(req.url), path = url.pathname.replace(/\/+$/, ''), m = req.method;
  if (path === '/api/health') return json({ ok: true, version: VERSION });
  await limit(req, env, 'RL_ALL');
  if (m === 'POST' && path === '/api/ev') return usageEvents(req, env);
  if (m === 'POST' && path === '/api/kofi') return kofiPayment(req, env);
  if (m === 'GET' && path === '/api/hidden') return hiddenList(env);
  if (m === 'POST' && path === '/api/feedback') return sendFeedback(req, env);
  if (m === 'POST' && path === '/api/report') return reportPosition(req, env);
  if (m === 'POST' && path === '/api/share') return makeShare(req, env);
  if (m === 'GET' && path.startsWith('/api/share/')) return getShare(env, decodeURIComponent(path.slice('/api/share/'.length)));
  if (m === 'GET' && path === '/favicon.ico') return new Response(null, { status: 302, headers: { Location: SITE_URL + 'icons/favicon-32.png', 'Cache-Control': 'public, max-age=86400' } });   // (the shared links' address shows the site's icon)
  if (m === 'GET' && /^\/[A-Za-z0-9]{7,12}(\.png)?$/.test(path)) return path.endsWith('.png') ? sharePicture(env, path.slice(1, -4)) : sharePage(req, env, path.slice(1));
  if (m === 'POST' && path === '/api/login/google') { await limit(req, env, 'RL_OUT'); return googleLogin(env, (await body(req)).idToken); }
  if (m === 'GET' && path.startsWith('/api/chesscom/')) await limit(req, env, 'RL_OUT');
  if (m === 'GET' && path === '/api/chesscom/player') {   // public data: no sign-in needed (also before logging in)
    const user = ccUser(url);
    const p = await (await ccFetch('https://api.chess.com/pub/player/' + user)).json();
    // Chess.com gives "username" in lowercase; the name as the player spells it is in their page's address.
    const spelled = (String(p.url || '').match(/\/member\/([^/?#]+)/) || [])[1];
    return json({ username: spelled && spelled.toLowerCase() === String(p.username || user).toLowerCase() ? decodeURIComponent(spelled) : (p.username || user) });
  }
  if (m === 'GET' && path === '/api/chesscom/games') {
    return new Response(await ccGames(ccUser(url), Number(url.searchParams.get('since')) || 0, Math.max(1, Math.min(200, Number(url.searchParams.get('max')) || 100))),
      { headers: { 'Content-Type': 'application/x-chess-pgn' } });
  }
  const site = req.headers.get('X-Auth-Site') || 'lichess';
  const token = ((req.headers.get('Authorization') || '').match(/^Bearer (\S+)$/) || [])[1];
  if (!token || !(SITES[site] || site === 'app')) throw fail(401, 'sign in first');
  const tokenHash = await sha256(site + ':' + token);
  if (m === 'DELETE' && path === '/api/session') {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    return json({ ok: true });
  }
  const account = await signIn(env, site, token, tokenHash, req);
  if (!account) throw fail(401, site === 'app' ? 'your login has expired; log in again' : 'Lichess did not accept this login');
  const DB = env.DB;

  if (m === 'GET' && path === '/api/me') {
    const a = await DB.prepare('SELECT id, created_at FROM accounts WHERE id = ?').bind(account).first();
    const { results: cs } = await DB.prepare('SELECT site, username, verified FROM connections WHERE account_id = ? ORDER BY added_at').bind(account).all();
    return json({ account: { id: a.id, createdAt: a.created_at }, connections: cs.map(c => ({ site: c.site, username: c.username, verified: !!c.verified })) });
  }
  if (m === 'GET' && path === '/api/results') {
    const after = Number(url.searchParams.get('after') || -1), limit = Math.max(1, Math.min(1000, Number(url.searchParams.get('limit') || 1000)));
    const { results: rows } = await DB.prepare('SELECT data FROM results WHERE account_id = ? AND ts > ? ORDER BY ts LIMIT ?').bind(account, after, limit).all();
    return json({ rows: rows.map(r => JSON.parse(r.data)) });
  }
  if (m === 'POST' && path === '/api/results') {
    const rows = (await body(req)).rows;
    if (!Array.isArray(rows) || rows.length > MAX_ROWS) throw fail(400, 'rows: a list of at most ' + MAX_ROWS);
    const ok = rows.filter(r => r && Number.isFinite(r.ts) && typeof r.a === 'string' && r.a.length <= 20 && typeof r.acc === 'number' && JSON.stringify(r).length <= MAX_RESULT_BYTES);
    const have = await DB.prepare('SELECT COUNT(*) n FROM results WHERE account_id = ?').bind(account).first();
    if (have.n + ok.length > MAX_RESULTS) throw fail(409, 'too many results kept');
    if (ok.length) await DB.batch(ok.map(r => DB.prepare('INSERT OR IGNORE INTO results (account_id, ts, a, data) VALUES (?, ?, ?, ?)').bind(account, r.ts, r.a, JSON.stringify(r))));
    return json({ added: ok.length });
  }
  if (m === 'GET' && path === '/api/games') {
    const { results: rows } = await DB.prepare('SELECT data FROM games WHERE account_id = ? ORDER BY updated_at').bind(account).all();
    return json({ games: rows.map(r => JSON.parse(r.data)) });
  }
  if (m === 'POST' && path === '/api/games') {
    const games = (await body(req)).games;
    if (!Array.isArray(games) || games.length > MAX_ROWS) throw fail(400, 'games: a list of at most ' + MAX_ROWS);
    const now = Date.now(), stmts = [];
    // Chess.com games only while a Chess.com username is connected (so a device that hasn't heard of
    // a disconnect yet can't bring them back).
    const cc = await DB.prepare("SELECT data FROM meta WHERE account_id = ? AND name = 'chesscom'").bind(account).first();
    let ccOn = false; try { ccOn = !!(cc && JSON.parse(cc.data).username); } catch (e) {}
    // Lichess games only while Lichess is connected (same reason).
    const li = await DB.prepare("SELECT COUNT(*) n FROM connections WHERE account_id = ? AND site = 'lichess'").bind(account).first();
    const liOn = !!(li && li.n);
    // Games already kept, per site: a game new to the account counts towards MAX_GAMES_PER_SITE.
    const { results: kept } = await DB.prepare('SELECT id, site FROM games WHERE account_id = ?').bind(account).all();
    const ids = new Set(kept.map(k => k.id)), count = {};
    kept.forEach(k => { count[k.site] = (count[k.site] || 0) + 1; });
    let refused = 0;
    for (const g of games) {
      if (!g || typeof g.id !== 'string' || !g.id || g.id.length > 40 || !Array.isArray(g.sans)) continue;
      const site = gameSite(g);
      if (!GAME_SITES.includes(site)) continue;   // games from Lichess and Chess.com only
      if (!ccOn && site === 'chesscom') continue;
      if (!liOn && site === 'lichess') continue;
      if (!ids.has(g.id)) {
        if ((count[site] || 0) >= MAX_GAMES_PER_SITE) { refused++; continue; }
        count[site] = (count[site] || 0) + 1; ids.add(g.id);
      }
      const { positions, ...keep } = g;   // positions are worked out again by the app
      const data = JSON.stringify(keep);
      if (data.length > MAX_GAME_BYTES) continue;
      stmts.push(DB.prepare('INSERT INTO games (account_id, id, site, data, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (account_id, id) DO UPDATE SET data = excluded.data, site = excluded.site, updated_at = excluded.updated_at')
        .bind(account, g.id, site, data, now));
    }
    if (stmts.length) await DB.batch(stmts);
    return json({ saved: stmts.length, refused });
  }
  let mm;
  if (m === 'DELETE' && (mm = path.match(/^\/api\/games\/([^/]+)$/))) {
    await DB.prepare('DELETE FROM games WHERE account_id = ? AND id = ?').bind(account, decodeURIComponent(mm[1])).run();
    return json({ ok: true });
  }
  if ((mm = path.match(/^\/api\/meta\/([a-z0-9-]{1,40})$/)) && META_NAMES.includes(mm[1])) {
    if (m === 'GET') {
      const r = await DB.prepare('SELECT data FROM meta WHERE account_id = ? AND name = ?').bind(account, mm[1]).first();
      return json({ exists: !!r, data: r ? JSON.parse(r.data) : null });
    }
    if (m === 'PUT') {
      const data = JSON.stringify((await body(req)).data ?? null);
      if (data.length > (mm[1] === 'repertoire' ? 1000000 : 20000)) throw fail(400, 'too large');   // (repertoire: the Opening trainer's state, drill progress of every line)
      await DB.prepare('INSERT INTO meta (account_id, name, data) VALUES (?, ?, ?) ON CONFLICT (account_id, name) DO UPDATE SET data = excluded.data').bind(account, mm[1], data).run();
      return json({ ok: true });
    }
  }
  if ((m === 'GET' && path === '/api/metrics') || (m === 'DELETE' && path === '/api/report') || ((m === 'POST' || m === 'DELETE') && path === '/api/hidden') || (m === 'POST' && path === '/api/feedback/done') || (m === 'GET' && path === '/api/inbox')) {
    const owners = String(env.OWNERS || 'taussane').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
    const o = await DB.prepare(`SELECT 1 FROM connections WHERE account_id = ? AND site = 'lichess' AND site_user_id IN (${owners.map(() => '?').join(',')})`).bind(account, ...owners).first();
    if (!o) throw fail(403, 'not allowed');
    if (path === '/api/inbox') {   // what waits for the owner: new messages, reported positions (the app's badge)
      await ensureFeedback(env); await ensureReports(env);
      const f = await DB.prepare('SELECT COUNT(*) n FROM feedback WHERE done = 0').first(), r = await DB.prepare('SELECT COUNT(*) n FROM (SELECT 1 FROM reports GROUP BY a, key)').first();
      return json({ feedback: f.n || 0, reports: r.n || 0 });
    }
    if (path === '/api/feedback/done') {   // filed: off the list
      await ensureFeedback(env); await ensureEvents(env);
      await DB.batch([DB.prepare('UPDATE feedback SET done = 1 WHERE id = ?').bind(Number((await body(req)).id) || 0), DB.prepare('DELETE FROM metrics_cache')]);
      return json({ ok: true });
    }
    if (path === '/api/hidden') {   // hidden for everyone (its reports go: handled), or shown again
      await ensureReports(env); await ensureEvents(env);
      if (m === 'POST') {
        const b = await body(req), a = String(b.a || ''), key = String(b.key || '').slice(0, 120);
        if (!/^(imbalances|candidates|final)$/.test(a) || !key) throw fail(400, 'bad position');
        await DB.batch([DB.prepare('INSERT OR REPLACE INTO hidden (a, key, fen, label, ts) VALUES (?, ?, ?, ?, ?)').bind(a, key, String(b.fen || '').slice(0, 100), String(b.label || '').slice(0, 160), Date.now()),
          DB.prepare('DELETE FROM reports WHERE a = ? AND key = ?').bind(a, key), DB.prepare('DELETE FROM metrics_cache')]);
      } else await DB.batch([DB.prepare('DELETE FROM hidden WHERE a = ? AND key = ?').bind(String(url.searchParams.get('a') || ''), String(url.searchParams.get('key') || '')), DB.prepare('DELETE FROM metrics_cache')]);
      return json({ ok: true });
    }
    if (m === 'DELETE') {   // dismissed: every report of that position in that exercise goes
      await ensureReports(env);
      await ensureEvents(env); await DB.prepare('DELETE FROM metrics_cache').run();   // (the dashboard shows it gone)
      const r = await DB.prepare('DELETE FROM reports WHERE a = ? AND key = ?').bind(String(url.searchParams.get('a') || ''), String(url.searchParams.get('key') || '')).run();
      return json({ ok: true, n: r.meta ? r.meta.changes : undefined });
    }
    return json(await metrics(env, Math.max(1, Math.min(400, Number(url.searchParams.get('days')) || 90))));
  }
  if (m === 'POST' && path === '/api/link/lichess') {
    await limit(req, env, 'RL_OUT');
    const b = await body(req);
    const player = await SITES.lichess(String(b.token || ''));
    if (!player) throw fail(401, 'Lichess did not accept this login');
    const linkSite = 'lichess', now = Date.now();
    const c = await DB.prepare('SELECT account_id FROM connections WHERE site = ? AND site_user_id = ?').bind(linkSite, player.id).first();
    const stmts = [];
    if (c && c.account_id !== account) stmts.push(...await mergeInto(DB, c.account_id, account));
    if (c) stmts.push(DB.prepare('UPDATE connections SET account_id = ?, username = ?, verified = 1 WHERE site = ? AND site_user_id = ?').bind(account, player.username, linkSite, player.id));
    else stmts.push(DB.prepare('INSERT INTO connections (site, site_user_id, account_id, username, verified, added_at) VALUES (?, ?, ?, ?, 1, ?)').bind(linkSite, player.id, account, player.username, now));
    stmts.push(DB.prepare('INSERT INTO sessions (token_hash, account_id, site, checked_at) VALUES (?, ?, ?, ?) ON CONFLICT (token_hash) DO UPDATE SET account_id = excluded.account_id, checked_at = excluded.checked_at')
      .bind(await sha256('lichess:' + b.token), account, 'lichess', now));
    await DB.batch(stmts);
    return json({ ok: true, merged: !!(c && c.account_id !== account) });
  }
  if (m === 'DELETE' && path === '/api/account') {
    await DB.batch(['results', 'games', 'meta', 'sessions', 'connections'].map(t => DB.prepare(`DELETE FROM ${t} WHERE account_id = ?`).bind(account))
      .concat([DB.prepare('DELETE FROM accounts WHERE id = ?').bind(account)]));
    return json({ ok: true });
  }
  throw fail(404, 'not found');
}

// The account for this token: remembered sign-in (checked within a day), else asked to the site;
// a player seen for the first time gets a new account.
async function signIn(env, site, token, tokenHash, req) {
  const DB = env.DB, now = Date.now();
  const s = await DB.prepare('SELECT account_id, checked_at FROM sessions WHERE token_hash = ?').bind(tokenHash).first();
  if (site === 'app') {   // our own token (Google sign-in): valid while used at least every 180 days
    if (!s) return null;
    if (now - s.checked_at > APP_SESSION_DAYS * DAY) { await DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run(); return null; }
    if (now - s.checked_at > DAY) await DB.prepare('UPDATE sessions SET checked_at = ? WHERE token_hash = ?').bind(now, tokenHash).run();
    return s.account_id;
  }
  if (s && now - s.checked_at < DAY) return s.account_id;
  await limit(req, env, 'RL_OUT');   // asking Lichess
  const player = await SITES[site](token);
  if (!player) { if (s) await DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run(); return null; }
  const c = await DB.prepare('SELECT account_id FROM connections WHERE site = ? AND site_user_id = ?').bind(site, player.id).first();
  let account = c && c.account_id;
  const stmts = [];
  if (!account) {
    account = crypto.randomUUID();
    stmts.push(DB.prepare('INSERT INTO accounts (id, created_at) VALUES (?, ?)').bind(account, now));
    stmts.push(DB.prepare('INSERT INTO connections (site, site_user_id, account_id, username, verified, added_at) VALUES (?, ?, ?, ?, 1, ?)').bind(site, player.id, account, player.username, now));
  } else {
    stmts.push(DB.prepare('UPDATE connections SET username = ?, verified = 1 WHERE site = ? AND site_user_id = ?').bind(player.username, site, player.id));
  }
  stmts.push(DB.prepare('INSERT INTO sessions (token_hash, account_id, site, checked_at) VALUES (?, ?, ?, ?) ON CONFLICT (token_hash) DO UPDATE SET account_id = excluded.account_id, checked_at = excluded.checked_at').bind(tokenHash, account, site, now));
  await DB.batch(stmts);
  return account;
}

// Another account joins this one: its results and games are added (where this account has the same
// one, this account's is kept), its settings fill in what this account doesn't have ("training
// since": the earlier of the two; older saves' missed-position lists: both), its logins now open this account; then it is deleted.
async function mergeInto(DB, from, to) {
  const prof = async id => { const r = await DB.prepare("SELECT data FROM meta WHERE account_id = ? AND name = 'profile'").bind(id).first(); try { return r ? JSON.parse(r.data) || {} : null; } catch (e) { return null; } };
  const [pf, pt] = await Promise.all([prof(from), prof(to)]);
  const early = [pf && pf.joinedAt, pt && pt.joinedAt].filter(x => Number.isFinite(x));
  const joined = pt && pf && early.length ? [DB.prepare("UPDATE meta SET data = ? WHERE account_id = ? AND name = 'profile'").bind(JSON.stringify({ ...pt, joinedAt: Math.min(...early) }), to)] : [];
  // Older saves kept missed positions in a "replay" document: both lists, together.
  const rep = async id => { const r = await DB.prepare("SELECT data FROM meta WHERE account_id = ? AND name = 'replay'").bind(id).first(); try { return r ? JSON.parse(r.data) : null; } catch (e) { return null; } };
  const [rf, rt] = await Promise.all([rep(from), rep(to)]);
  if (rf && rt && Array.isArray(rf.items) && Array.isArray(rt.items)) {
    const items = rt.items.concat(rf.items.filter(x => !rt.items.some(y => y.key === x.key && y.a === x.a)));
    joined.push(DB.prepare("UPDATE meta SET data = ? WHERE account_id = ? AND name = 'replay'").bind(JSON.stringify({ ...rt, items }), to));
  }
  return [
    ...joined,
    DB.prepare('INSERT OR IGNORE INTO results (account_id, ts, a, data) SELECT ?, ts, a, data FROM results WHERE account_id = ?').bind(to, from),
    DB.prepare('INSERT OR IGNORE INTO games (account_id, id, site, data, updated_at) SELECT ?, id, site, data, updated_at FROM games WHERE account_id = ?').bind(to, from),
    DB.prepare('INSERT OR IGNORE INTO meta (account_id, name, data) SELECT ?, name, data FROM meta WHERE account_id = ?').bind(to, from),
    DB.prepare('UPDATE connections SET account_id = ? WHERE account_id = ?').bind(to, from),
    DB.prepare('UPDATE sessions SET account_id = ? WHERE account_id = ?').bind(to, from),
    ...['results', 'games', 'meta'].map(t => DB.prepare(`DELETE FROM ${t} WHERE account_id = ?`).bind(from)),
    DB.prepare('DELETE FROM accounts WHERE id = ?').bind(from),
  ];
}

// ---- Google sign-in ----
// The ID token is a JWT signed by Google (RS256); its keys are published at GOOGLE_CERTS.
const GOOGLE_CERTS = 'https://www.googleapis.com/oauth2/v3/certs';
let googleKeys = { at: 0, keys: [] };
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function googleKey(kid) {
  for (let fresh = 0; fresh < 2; fresh++) {
    if (fresh || Date.now() - googleKeys.at > 36e5) {
      const r = await fetch(GOOGLE_CERTS);
      if (!r.ok) throw fail(503, 'Google did not answer (' + r.status + ')');
      googleKeys = { at: Date.now(), keys: (await r.json()).keys || [] };
    }
    const k = googleKeys.keys.find(x => x.kid === kid);
    if (k) return crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  }
  return null;
}
async function verifyGoogle(env, idToken) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3 || !env.GOOGLE_CLIENT_ID) return null;
  let head, claims;
  try { head = JSON.parse(new TextDecoder().decode(unb64(parts[0]))); claims = JSON.parse(new TextDecoder().decode(unb64(parts[1]))); } catch (e) { return null; }
  if (head.alg !== 'RS256') return null;
  const key = await googleKey(head.kid);
  if (!key || !(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1])))) return null;
  const now = Date.now() / 1000;
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) || claims.aud !== env.GOOGLE_CLIENT_ID) return null;
  if (!(claims.exp > now) || !claims.sub || !claims.email || claims.email_verified !== true) return null;
  return { id: String(claims.sub), username: String(claims.email) };
}
async function googleLogin(env, idToken) {
  const player = await verifyGoogle(env, idToken);
  if (!player) throw fail(401, 'Google did not accept this login');
  const DB = env.DB, now = Date.now();
  const c = await DB.prepare('SELECT account_id FROM connections WHERE site = ? AND site_user_id = ?').bind('google', player.id).first();
  let account = c && c.account_id;
  const stmts = [];
  if (!account) {
    account = crypto.randomUUID();
    stmts.push(DB.prepare('INSERT INTO accounts (id, created_at) VALUES (?, ?)').bind(account, now));
    stmts.push(DB.prepare('INSERT INTO connections (site, site_user_id, account_id, username, verified, added_at) VALUES (?, ?, ?, ?, 1, ?)').bind('google', player.id, account, player.username, now));
  } else {
    stmts.push(DB.prepare('UPDATE connections SET username = ? WHERE site = ? AND site_user_id = ?').bind(player.username, 'google', player.id));
  }
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  stmts.push(DB.prepare('INSERT INTO sessions (token_hash, account_id, site, checked_at) VALUES (?, ?, ?, ?)').bind(await sha256('app:' + token), account, 'app', now));
  await DB.batch(stmts);
  return json({ token, email: player.username });
}

// ---- Chess.com (its public API: no sign-in, read only; one request at a time, as it asks) ----
function ccUser(url) {
  const u = String(url.searchParams.get('user') || '').trim().toLowerCase();
  if (!/^[a-z0-9_-]{3,25}$/.test(u)) throw fail(400, 'not a Chess.com username');
  return u;
}
async function ccFetch(u) {
  const r = await fetch(u, { headers: UA });
  if (r.status === 404 || r.status === 410) throw fail(404, 'no Chess.com player by that name');
  if (r.status === 429) throw fail(503, 'Chess.com is busy; try again in a minute');
  if (!r.ok) throw fail(502, 'Chess.com did not answer (' + r.status + ')');
  return r;
}
function playedAt(pgn) {
  const h = k => (pgn.match(new RegExp('\\[' + k + ' "([^"]*)"\\]')) || [])[1] || '';
  const d = h('UTCDate').match(/^(\d{4})\.(\d{2})\.(\d{2})$/), t = h('UTCTime').match(/^(\d{2}):(\d{2}):(\d{2})$/) || [0, 12, 0, 0];
  return d ? Date.UTC(+d[1], d[2] - 1, +d[3], +t[1], +t[2], +t[3]) : 0;
}
const liveStandard = pgn => !/\[TimeControl "[^"]*\/[^"]*"\]/.test(pgn) && !/\[Variant "(?!Standard)/.test(pgn) && !/\[FEN "/.test(pgn);
async function ccGames(user, since, max) {
  const { archives = [] } = await (await ccFetch(`https://api.chess.com/pub/player/${user}/games/archives`)).json();
  const sinceMonth = since ? new Date(since).toISOString().slice(0, 7).replace('-', '/') : '';
  let games = [];
  for (const a of archives.slice().reverse().slice(0, 24)) {   // newest month first, two years at most
    const month = (a.match(/(\d{4}\/\d{2})$/) || [])[1] || '';
    if (sinceMonth && month < sinceMonth) break;
    const text = await (await ccFetch(a + '/pgn')).text();
    games.push(...text.split(/\n\s*\n(?=\[Event )/).map(g => g.trim()).filter(g => g.startsWith('[Event ') && liveStandard(g) && playedAt(g) > since));
    if (games.length >= max) break;
  }
  games.sort((x, y) => playedAt(y) - playedAt(x));
  return games.slice(0, max).join('\n\n') + (games.length ? '\n' : '');
}

// ---- Usage counts (anonymous) ----
// The website sends small batches of events: a visit opened, a position finished (exercise, score,
// masters or own game, in the routine or not), the own games found, the engine failing (n1: 1 couldn't
// load, 2 stopped). Each carries a random device id
// and visit id, never an account or a name. Kept 13 months.
// pos n1: 1 in the routine, 2 the position of the day. daily: the position of the day opened. share: a: daily or
// position, src: native (the phone's share menu) or copy. home: the home card tapped (a). open a: came by a shared link.
const EV_KINDS = ['open', 'pos', 'games', 'err', 'rush', 'rep', 'daily', 'share', 'home', 'pic'], EV_ACTS = ['imbalances', 'analysis', 'candidates', 'final'], KEEP_DAYS = 400;
// rush: a run ended (a: which rush, mixed or an exercise; n1: its score; n2: positions answered). rep: the Opening
// trainer (a: line, a line drilled to its end, src its colour, n1 1 if clean; add, a line added, src its case: answer,
// alt, new, edit; import, n1 chapters; study, your repertoire study made)
// pic: a position from a picture (a: read, its board found; none, not found; load, n1 the squares corrected)
const EV_A = { pic: ['read', 'none', 'load'], rush: [...EV_ACTS, 'mixed'], rep: ['line', 'add', 'import', 'study'], open: ['daily', 'shared'], daily: [],
  share: ['daily', 'position'], home: ['daily', 'candidates', 'final', 'explorer', 'repertoire', 'play'] };
const evA = e => (EV_A[e.k] || EV_ACTS).includes(e.a) ? e.a : null;
// src: a position's source (masters, mine); a visit's referring domain; the own games' rating bracket (lichess:1600)
const evSrc = e => e.k === 'pos' ? (['masters', 'mine'].includes(e.src) ? e.src : null)
  : e.k === 'open' ? (typeof e.src === 'string' && /^[a-z0-9.-]{1,60}$/.test(e.src) ? e.src : null)
  : e.k === 'games' ? (typeof e.src === 'string' && /^(lichess|chesscom):\d{1,4}$/.test(e.src) ? e.src : null)
  : e.k === 'rep' ? (['w', 'b', 'answer', 'alt', 'new', 'edit'].includes(e.src) ? e.src : null)
  : e.k === 'share' ? (['native', 'copy'].includes(e.src) ? e.src : null) : null;
let eventsReady = false;
async function ensureEvents(env) {
  if (eventsReady) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS events (ts INTEGER NOT NULL, day TEXT NOT NULL, did TEXT NOT NULL, sid TEXT NOT NULL, k TEXT NOT NULL, a TEXT, acc INTEGER, src TEXT, auth TEXT, cc INTEGER, lang TEXT, app INTEGER, n1 INTEGER, n2 INTEGER)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS events_day ON events(day)'),
    env.DB.prepare('DROP INDEX IF EXISTS events_did'),   // (one write less per event: nothing needs it)
    // each device's first day: the dashboard's new devices without going through every event kept
    env.DB.prepare('CREATE TABLE IF NOT EXISTS devices (did TEXT PRIMARY KEY, first TEXT NOT NULL) WITHOUT ROWID'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS metrics_cache (days INTEGER PRIMARY KEY, ts INTEGER NOT NULL, data TEXT NOT NULL)'),
  ]);
  if (!(await env.DB.prepare('SELECT 1 FROM devices LIMIT 1').first()))   // (once: the devices seen before it existed)
    await env.DB.prepare('INSERT OR IGNORE INTO devices (did, first) SELECT did, MIN(day) FROM events GROUP BY did').run();
  eventsReady = true;
}
async function usageEvents(req, env) {
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!allowed.includes(req.headers.get('Origin') || '')) throw fail(403, 'not from this site');
  const b = await body(req), id = x => typeof x === 'string' && /^[a-z0-9]{8,40}$/i.test(x);
  if (!id(b.did) || !id(b.sid) || !Array.isArray(b.ev) || b.ev.length > 30) throw fail(400, 'bad events');
  const c = b.ctx || {}, auth = ['guest', 'lichess', 'google'].includes(c.auth) ? c.auth : 'guest', lang = ['en', 'fr', 'de', 'es', 'it'].includes(c.lang) ? c.lang : null;
  const int = (x, lo, hi) => Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.round(x))) : null, now = Date.now();
  await ensureEvents(env);
  const stmts = [];
  for (const e of b.ev) {
    if (!e || !EV_KINDS.includes(e.k)) continue;
    const ts = int(e.ts, now - DAY, now) ?? now;
    stmts.push(env.DB.prepare('INSERT INTO events (ts, day, did, sid, k, a, acc, src, auth, cc, lang, app, n1, n2) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(
      ts, new Date(ts).toISOString().slice(0, 10), b.did, b.sid, e.k, evA(e), int(e.acc, 0, 100),
      evSrc(e), auth, c.cc ? 1 : 0, lang, c.app ? 1 : 0, int(e.n1, 0, 1e6), int(e.n2, 0, 1e6)));
  }
  if (stmts.length) stmts.push(env.DB.prepare('INSERT OR IGNORE INTO devices (did, first) VALUES (?, ?)').bind(b.did, new Date(now).toISOString().slice(0, 10)));
  if (Math.random() < 0.01) stmts.push(env.DB.prepare('DELETE FROM events WHERE ts < ?').bind(now - KEEP_DAYS * DAY));   // now and then: the oldest go
  if (stmts.length) await env.DB.batch(stmts);
  return json({ ok: true, n: stmts.length });
}
// ---- Reported positions (anonymous) ----
// A player taps "Report this position" in a review: the position (exercise, key, FEN, where it comes from)
// and the device's random id, never an account or a name. The owner sees them in the metrics and dismisses them.
let reportsReady = false;
async function ensureReports(env) {
  if (reportsReady) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS reports (ts INTEGER NOT NULL, did TEXT NOT NULL, a TEXT NOT NULL, key TEXT NOT NULL, fen TEXT NOT NULL, src TEXT, game TEXT, ply INTEGER, label TEXT, acc INTEGER)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS reports_key ON reports(a, key)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS hidden (a TEXT NOT NULL, key TEXT NOT NULL, fen TEXT, label TEXT, ts INTEGER NOT NULL, PRIMARY KEY (a, key)) WITHOUT ROWID'),
  ]);
  reportsReady = true;
}
// ---- Feedback (anonymous) ----
// The app's Feedback form: the message, an email only if the player gives one (to be answered), and where it was sent
// from (screen, language, phone or desktop, installed app). A field people don't see catches bots; a few per device a day.
async function ensureFeedback(env) {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, did TEXT NOT NULL, msg TEXT NOT NULL, email TEXT, screen TEXT, lang TEXT, desk INTEGER, app INTEGER, done INTEGER NOT NULL DEFAULT 0)').run();
}
async function sendFeedback(req, env) {
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!allowed.includes(req.headers.get('Origin') || '')) throw fail(403, 'not from this site');
  const b = await body(req), did = String(b.did || '').slice(0, 40), msg = String(b.msg || '').trim().slice(0, 3000), email = String(b.email || '').trim().slice(0, 120);
  if (b.hp) return json({ ok: true });   // (a bot filled the hidden field: dropped)
  if (!did || msg.length < 2) throw fail(400, 'empty message');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(400, 'bad email');
  await ensureFeedback(env);
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM feedback WHERE did = ? AND ts > ?').bind(did, Date.now() - DAY).first();
  if (n && n.n >= 5) throw fail(429, 'too many messages today');
  await env.DB.prepare('INSERT INTO feedback (ts, did, msg, email, screen, lang, desk, app) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(Date.now(), did, msg, email || null, String(b.screen || '').slice(0, 30), String(b.lang || '').slice(0, 5), b.desk ? 1 : 0, b.app ? 1 : 0).run();
  await ensureEvents(env); await env.DB.prepare('DELETE FROM metrics_cache').run();
  return json({ ok: true });
}
// Positions the owner hid for everyone (after a report): every player's app leaves them out
async function hiddenList(env) {
  await ensureReports(env);
  const rows = (await env.DB.prepare('SELECT a, key FROM hidden').all()).results;
  const res = json({ keys: rows.map(r => r.a + '|' + r.key) }); res.headers.set('Cache-Control', 'public, max-age=300'); return res;
}
const FEN_RE = /^[1-8pnbrqkPNBRQK/]{15,71} [wb] [KQkq-]{1,4} (?:-|[a-h][36])(?: \d{1,3} \d{1,4})?$/;
// Short links (?s=<id>): a shared position's code (the app's shareCode: exercise, then the position) kept under an
// id made from its own hash, so the same position always gets the same link; a longer id if two ever collide.
// With what its picture shows (pic), it's the link of go.chessstrategy.org: one for each position and language. The
// position of the day's code is "daily": its page always opens today's.
let sharesReady = false;
async function ensureShares(env) {
  if (sharesReady) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS shares (id TEXT PRIMARY KEY, code TEXT NOT NULL, ts INTEGER NOT NULL) WITHOUT ROWID').run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, pic TEXT NOT NULL, png BLOB)').run();   // (png: once drawn)
  sharesReady = true;
}
const SHARE_CODE = /^(imbalances|candidates|final)\.[A-Za-z0-9_.-]{4,1500}$/, SHARE_ID = /^[A-Za-z0-9]{7,12}$/, SITE_URL = 'https://chessstrategy.org/';
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
async function shareId(code, n) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)));
  let id = ''; for (let i = 0; i < n; i++) id += B62[h[i] % 62]; return id;
}
async function makeShare(req, env) {
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!allowed.includes(req.headers.get('Origin') || '')) throw fail(403, 'not from this site');
  const b = await body(req), code = String(b.code || ''), clean = b.pic ? cleanPic(b.pic) : null;
  if (b.pic && !clean) throw fail(400, 'not a picture');
  if (!SHARE_CODE.test(code) && !(code === 'daily' && clean && clean.k === 'daily')) throw fail(400, 'not a shared position');
  await ensureShares(env);
  const pic = clean ? JSON.stringify(clean) : null;
  for (const n of [7, 9, 12]) {
    const id = await shareId(pic ? code + '|' + pic : code, n), row = await env.DB.prepare('SELECT s.code, c.pic FROM shares s LEFT JOIN cards c ON c.id = s.id WHERE s.id = ?').bind(id).first();
    if (row && (row.code !== code || (row.pic || null) !== pic)) continue;   // (taken by another position)
    if (!row) await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO shares (id, code, ts) VALUES (?, ?, ?)').bind(id, code, Date.now()),
      ...(pic ? [env.DB.prepare('INSERT OR IGNORE INTO cards (id, pic) VALUES (?, ?)').bind(id, pic)] : [])]);
    return json({ id });
  }
  throw fail(500, 'no short link');
}
async function getShare(env, id) {
  if (!SHARE_ID.test(id)) throw fail(404, 'no such link');
  await ensureShares(env);
  const row = await env.DB.prepare('SELECT code FROM shares WHERE id = ?').bind(id).first();
  if (!row) throw fail(404, 'no such link');
  const res = json({ code: row.code }); res.headers.set('Cache-Control', 'public, max-age=86400'); return res;
}
// The link's page: the title, the question and the picture for the chat apps (they read the page, they don't run it);
// anyone else goes on to the site at once. An unknown link: the site.
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
async function sharePage(req, env, id) {
  await ensureShares(env);
  const row = await env.DB.prepare('SELECT s.code, c.pic FROM shares s LEFT JOIN cards c ON c.id = s.id WHERE s.id = ?').bind(id).first();
  const to = SITE_URL + (!row ? '' : row.code === 'daily' ? '?daily' : '?s=' + id);
  if (!row || !row.pic) return new Response(null, { status: 302, headers: { Location: to } });
  const pic = JSON.parse(row.pic), w = await cardWords(pic), img = new URL(req.url).origin + '/' + id + '.png';
  return new Response(`<!doctype html><html lang="${pic.g}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(w.title)} · ChessStrategy.org</title>
<link rel="icon" type="image/png" sizes="192x192" href="${SITE_URL}icons/icon-192.png"><link rel="apple-touch-icon" href="${SITE_URL}icons/apple-touch-icon.png">
<meta name="robots" content="noindex"><meta property="og:type" content="website"><meta property="og:site_name" content="ChessStrategy.org"><meta property="og:title" content="${esc(w.title)}"><meta property="og:description" content="${esc(w.question)}">
<meta property="og:url" content="${img.slice(0, -4)}"><meta property="og:image" content="${img}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="916"><meta property="og:image:height" content="480"><meta property="og:image:alt" content="${esc([w.side, pic.t].filter(Boolean).join(', '))}">
<meta name="twitter:card" content="summary_large_image"><style>body{background:#12161b}a{color:#c9a227;font:18px sans-serif}</style><script>location.replace(${JSON.stringify(to)})</script></head><body><noscript><a href="${to}">ChessStrategy.org</a></noscript></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
// Its picture: drawn the first time it's asked for, kept since.
async function sharePicture(env, id) {
  await ensureShares(env);
  const row = await env.DB.prepare('SELECT pic, png FROM cards WHERE id = ?').bind(id).first();
  if (!row) throw fail(404, 'no such picture');
  let png = row.png && new Uint8Array(row.png);
  if (!png) { png = await cardPng(JSON.parse(row.pic)); await env.DB.prepare('UPDATE cards SET png = ? WHERE id = ?').bind(png, id).run(); }
  return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable' } });
}

// Ko-fi payments (donations, memberships, shop orders): Ko-fi posts a form whose "data" field is JSON, with the token
// set in Ko-fi's API settings. No name, email or message is kept.
async function ensureKofi(env) {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS kofi (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, type TEXT, amount REAL, currency TEXT, sub INTEGER) WITHOUT ROWID').run();
}
async function kofiPayment(req, env) {
  let d; try { d = JSON.parse(String((await req.formData()).get('data') || '')); } catch (e) { throw fail(400, 'bad data'); }
  if (!env.KOFI_TOKEN || !d || d.verification_token !== env.KOFI_TOKEN) throw fail(403, 'not allowed');
  if (String(d.kofi_transaction_id || '').startsWith('00000000-1111-2222')) return json({ ok: true, test: true });   // Ko-fi's "Send test": checked, not counted
  const ts = Date.parse(d.timestamp) || Date.now(), amount = Number(d.amount) || 0;
  await ensureKofi(env);
  await env.DB.prepare('INSERT OR IGNORE INTO kofi (id, ts, type, amount, currency, sub) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(String(d.kofi_transaction_id || d.message_id || ts), ts, String(d.type || '').slice(0, 30), amount, String(d.currency || '').slice(0, 5), d.is_subscription_payment ? 1 : 0).run();
  await ensureEvents(env); await env.DB.prepare('DELETE FROM metrics_cache').run();
  return json({ ok: true });
}

async function reportPosition(req, env) {
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!allowed.includes(req.headers.get('Origin') || '')) throw fail(403, 'not from this site');
  const b = await body(req), str = (x, n) => typeof x === 'string' && x.length <= n ? x : null;
  if (!(typeof b.did === 'string' && /^[a-z0-9]{8,40}$/i.test(b.did)) || !EV_ACTS.includes(b.a) || !str(b.key, 120) || !(typeof b.fen === 'string' && FEN_RE.test(b.fen))) throw fail(400, 'bad report');
  await ensureReports(env);
  const now = Date.now();
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM reports WHERE did = ? AND ts >= ?').bind(b.did, now - DAY).first();
  if (n.n >= 30) throw fail(429, 'too many reports today');
  const dup = await env.DB.prepare('SELECT 1 FROM reports WHERE did = ? AND a = ? AND key = ?').bind(b.did, b.a, b.key).first();
  if (!dup) await env.DB.prepare('INSERT INTO reports (ts, did, a, key, fen, src, game, ply, label, acc) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(
    now, b.did, b.a, b.key, b.fen, ['masters', 'mine'].includes(b.src) ? b.src : null, str(b.game, 40), Number.isInteger(b.ply) && b.ply >= 0 && b.ply < 1000 ? b.ply : null,
    str(b.label, 160), Number.isFinite(b.acc) ? Math.max(0, Math.min(100, Math.round(b.acc))) : null).run();
  return json({ ok: true });
}

// The dashboard's figures over the last `days` days: visits, devices, positions, exercises, sources,
// logins, languages, own games; plus the accounts (all time).
// Each opening reads the period's events a few times over (D1 counts every row a query goes through): the figures
// are kept 10 minutes (metrics_cache), and new devices come from their own small table.
// ---- Google search (Search Console), for the metrics ----
// A service account (secret GSC_KEY: its JSON key) with read access to the Search Console property (GSC_SITE, default
// the domain property). Its figures, kept 6 hours (they change once a day and run 2-3 days behind).
const GSC_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly', GSC_KEEP = 6 * 3600e3;
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function gscToken(key) {
  const now = Math.floor(Date.now() / 1000), enc = o => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ alg: 'RS256', typ: 'JWT' }) + '.' + enc({ iss: key.client_email, scope: GSC_SCOPE, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const der = Uint8Array.from(atob(String(key.private_key).replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  const k = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const jwt = unsigned + '.' + b64url(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, new TextEncoder().encode(unsigned)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + jwt });
  const j = await r.json(); if (!r.ok || !j.access_token) throw new Error('Google sign-in: ' + (j.error_description || j.error || r.status));
  return j.access_token;
}
async function gscNow(env, days) {
  const key = JSON.parse(env.GSC_KEY), token = await gscToken(key), site = env.GSC_SITE || 'sc-domain:chessstrategy.org';
  const d = n => new Date(Date.now() - n * DAY).toISOString().slice(0, 10), range = { startDate: d(days - 1), endDate: d(0) };
  const ask = async q => { const r = await fetch(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`,
      { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...range, ...q }) });
    const j = await r.json(); if (!r.ok) throw new Error('Search Console: ' + ((j.error && j.error.message) || r.status)); return j.rows || []; };
  const row = r => ({ clicks: r.clicks, impressions: r.impressions, position: Math.round(r.position * 10) / 10 });
  const [byDay, total, queries, pages] = await Promise.all([ask({ dimensions: ['date'] }), ask({}), ask({ dimensions: ['query'], rowLimit: 15 }), ask({ dimensions: ['page'], rowLimit: 10 })]);
  return { daily: byDay.map(r => ({ day: r.keys[0], ...row(r) })), total: total[0] ? row(total[0]) : { clicks: 0, impressions: 0, position: null },
    queries: queries.map(r => ({ q: r.keys[0], ...row(r) })), pages: pages.map(r => ({ page: r.keys[0].replace(/^https?:\/\/[^/]+/, '') || '/', ...row(r) })) };
}
async function gscData(env, days) { return env.GSC_KEY ? cachedSearch(env, 'google', days, () => gscNow(env, days)) : { error: 'the server has no GSC_KEY' }; }

async function cachedSearch(env, name, days, now) {   // Google's figures, kept GSC_KEEP; the last ones if an update fails
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS search_cache (name TEXT NOT NULL, days INTEGER NOT NULL, ts INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (name, days)) WITHOUT ROWID').run();
  const c = await env.DB.prepare('SELECT ts, data FROM search_cache WHERE name = ? AND days = ?').bind(name, days).first();
  if (c && Date.now() - c.ts < GSC_KEEP) return JSON.parse(c.data);
  let g; try { g = await now(); } catch (e) { return c ? { ...JSON.parse(c.data), stale: String(e.message || e) } : { error: String(e.message || e) }; }
  await env.DB.prepare('INSERT INTO search_cache (name, days, ts, data) VALUES (?, ?, ?, ?) ON CONFLICT (name, days) DO UPDATE SET ts = excluded.ts, data = excluded.data').bind(name, days, Date.now(), JSON.stringify(g)).run();
  return g;
}

async function metrics(env, days) {
  await ensureEvents(env);
  const cached = await env.DB.prepare('SELECT ts, data FROM metrics_cache WHERE days = ?').bind(days).first();
  if (cached && Date.now() - cached.ts < 10 * 60000) return JSON.parse(cached.data);
  const m = await metricsNow(env, days);
  await env.DB.prepare('INSERT INTO metrics_cache (days, ts, data) VALUES (?, ?, ?) ON CONFLICT (days) DO UPDATE SET ts = excluded.ts, data = excluded.data').bind(days, m.generated, JSON.stringify(m)).run();
  return m;
}
async function metricsNow(env, days) {
  const DB = env.DB, day = n => new Date(Date.now() - n * DAY).toISOString().slice(0, 10), since = day(days - 1);
  const all = async (sql, ...a) => (await DB.prepare(sql).bind(...a).all()).results;
  const one = async (sql, ...a) => await DB.prepare(sql).bind(...a).first();
  const daily = await all(`SELECT day, COUNT(DISTINCT did) devices, COUNT(DISTINCT CASE WHEN k = 'pos' THEN did END) players, COUNT(DISTINCT sid) visits, SUM(k = 'pos') positions FROM events WHERE day >= ? GROUP BY day ORDER BY day`, since);
  // players: devices that played at least one position (a visit alone can be a search engine's browser)
  const firstPlay = await all(`SELECT first AS day, COUNT(*) n FROM (SELECT did, MIN(day) first FROM events WHERE k = 'pos' GROUP BY did) WHERE first >= ? GROUP BY first`, since);
  const newPlayersBy = Object.fromEntries(firstPlay.map(r => [r.day, r.n]));
  const players = async n => (await one(`SELECT COUNT(DISTINCT did) n FROM events WHERE k = 'pos' AND day >= ?`, day(n - 1))).n || 0;
  // where visits come from (the referring domain), and how many of those devices played; players' rating brackets
  const referrers = await all(`SELECT o.src, COUNT(DISTINCT o.sid) visits, COUNT(DISTINCT o.did) devices, COUNT(DISTINCT p.did) players FROM events o
    LEFT JOIN (SELECT DISTINCT did FROM events WHERE k = 'pos' AND day >= ?) p ON p.did = o.did WHERE o.k = 'open' AND o.day >= ? GROUP BY o.src ORDER BY devices DESC LIMIT 15`, since, since);
  const ratings = await all(`SELECT src, COUNT(*) n FROM (SELECT did, src, MAX(ts) FROM events WHERE k = 'games' AND src IS NOT NULL AND day >= ? GROUP BY did) GROUP BY src`, since);
  const fresh = await all(`SELECT first AS day, COUNT(*) n FROM devices WHERE first >= ? GROUP BY first`, since);
  const newBy = Object.fromEntries(fresh.map(r => [r.day, r.n]));
  const acts = await all(`SELECT a, COUNT(*) n, ROUND(AVG(acc), 1) avg, SUM(acc < 50) low, SUM(acc >= 80) high, COUNT(DISTINCT did) devices FROM events WHERE k = 'pos' AND a IN ('imbalances', 'candidates', 'final') AND day >= ? GROUP BY a ORDER BY n DESC`, since);
  const src = await all(`SELECT src, COUNT(*) n, SUM(n1 = 1) r FROM events WHERE k = 'pos' AND day >= ? GROUP BY src`, since);
  const routine = src.reduce((o, x) => ({ r: o.r + (x.r || 0), n: o.n + x.n }), { r: 0, n: 0 });
  const visits = await one(`SELECT COUNT(*) visits, ROUND(AVG(p), 2) positions, ROUND(AVG(x), 2) exercises, SUM(p > 0) playing FROM (SELECT sid, SUM(k = 'pos') p, COUNT(DISTINCT a) x FROM events WHERE day >= ? GROUP BY sid)`, since);
  // each device as last seen (SQLite: the bare columns come from the row with MAX(ts)), over the period and at least
  // 30 days: the active counts (day, week, month) come from it too
  const seen = await all(`SELECT did, auth, cc, lang, app, MAX(ts) ts, MAX(day) last FROM events WHERE day >= ? GROUP BY did`, day(Math.max(days, 30) - 1));
  const devs = seen.filter(d => d.last >= since);
  const active = n => seen.filter(d => d.last >= day(n - 1)).length;
  const share = key => devs.reduce((o, d) => (o[d[key] ?? '?'] = (o[d[key] ?? '?'] || 0) + 1, o), {});
  const games = await all(`SELECT did, n1, n2, MAX(ts) ts FROM events WHERE k = 'games' AND day >= ? GROUP BY did`, since);
  const g = games.reduce((o, x) => ({ devices: o.devices + 1, games: o.games + (x.n1 || 0), positions: o.positions + (x.n2 || 0) }), { devices: 0, games: 0, positions: 0 });
  const errors = await one(`SELECT COUNT(DISTINCT sid) visits, SUM(n1 = 1) load, SUM(n1 = 2) stopped FROM events WHERE k = 'err' AND day >= ?`, since);
  const accounts = await one('SELECT COUNT(*) n, SUM(created_at >= ?) recent FROM accounts', Date.now() - days * DAY);
  const bySite = Object.fromEntries((await all('SELECT site, COUNT(DISTINCT account_id) n FROM connections GROUP BY site')).map(r => [r.site, r.n]));
  const cc = await one(`SELECT COUNT(*) n FROM meta WHERE name = 'chesscom' AND data LIKE '%"username":"%' AND data NOT LIKE '%"username":""%'`);
  const newAccounts = await all(`SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') day, COUNT(*) n FROM accounts WHERE created_at >= ? GROUP BY day`, Date.now() - days * DAY);
  const accBy = Object.fromEntries(newAccounts.map(r => [r.day, r.n]));
  const byDay = Object.fromEntries(daily.map(r => [r.day, r]));
  await ensureReports(env);   // all of them, not only the period's: they stay until dismissed
  const reports = await all(`SELECT a, key, fen, src, game, ply, label, COUNT(*) n, COUNT(DISTINCT did) devices, MAX(ts) last, ROUND(AVG(acc)) acc FROM reports GROUP BY a, key ORDER BY last DESC LIMIT 200`);
  const hidden = await all('SELECT a, key, fen, label, ts FROM hidden ORDER BY ts DESC');
  await ensureFeedback(env);
  const feedback = await all('SELECT id, ts, msg, email, screen, lang, desk, app FROM feedback WHERE done = 0 ORDER BY ts DESC LIMIT 200');
  // Newcomers: devices first seen in the period, and how far they got
  const funnel = await one(`SELECT COUNT(*) opened, SUM(p >= 1) played, SUM(p >= 10) ten, SUM(acc) account, SUM(g) games FROM (SELECT did, MIN(day) d0, SUM(k = 'pos') p,
    MAX(auth IS NOT NULL AND auth != 'guest') acc, MAX(k = 'games') g FROM events GROUP BY did) WHERE d0 >= ?`, since);
  // Coming back: players by the week of their first position (the last 12 weeks), and how many came back (any visit) the
  // next day, within 7 days, within 30
  const back = await all(`WITH f AS (SELECT did, MIN(day) d0 FROM events WHERE k = 'pos' GROUP BY did HAVING MIN(day) >= ?)
    SELECT f.did, f.d0, MIN(CAST(julianday(e.day) - julianday(f.d0) AS INTEGER)) gap FROM f LEFT JOIN events e ON e.did = f.did AND e.day > f.d0 AND e.day <= date(f.d0, '+30 days') GROUP BY f.did`, day(12 * 7 + 6));
  const today = day(0), weekOf = d => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7); return t.toISOString().slice(0, 10); };
  const age = d => Math.round((Date.parse(today) - Date.parse(d)) / DAY), weeks = {};
  for (const r of back) { const w = weeks[weekOf(r.d0)] = weeks[weekOf(r.d0)] || { week: weekOf(r.d0), players: 0, d1: [0, 0], d7: [0, 0], d30: [0, 0] };
    w.players++; for (const [k, n] of [['d1', 1], ['d7', 7], ['d30', 30]]) if (age(r.d0) > n) { w[k][1]++; if (r.gap != null && r.gap <= n) w[k][0]++; } }
  // Visits with play: their length (first to last event), typical (median) in minutes; positions per player over 7 days
  const lens = (await all(`SELECT MAX(ts) - MIN(ts) ms FROM events WHERE day >= ? GROUP BY sid HAVING SUM(k = 'pos') > 0`, since)).map(r => r.ms).sort((x, y) => x - y);
  const week = await one(`SELECT COUNT(*) n, COUNT(DISTINCT did) players FROM events WHERE k = 'pos' AND day >= ?`, day(6));
  // Rush runs by kind; the Opening trainer's use
  const rush = await all(`SELECT a, COUNT(*) runs, COUNT(DISTINCT did) devices, ROUND(AVG(n1)) avg, MAX(n1) best, ROUND(AVG(n2), 1) answered FROM events WHERE k = 'rush' AND day >= ? GROUP BY a ORDER BY runs DESC`, since);
  const rep = await one(`SELECT COUNT(DISTINCT did) devices, COUNT(DISTINCT CASE WHEN a = 'line' THEN did END) drilling, SUM(a = 'line') lines, SUM(a = 'line' AND n1 = 1) clean,
    SUM(a = 'add') added, SUM(CASE WHEN a = 'import' THEN n1 ELSE 0 END) chapters, SUM(a = 'study') studies FROM events WHERE k = 'rep' AND day >= ?`, since);
  // The position of the day: opened and finished (visits), scores, by day; shares; visits by a shared link; the home's cards
  const dOpen = await one(`SELECT COUNT(DISTINCT sid) visits, COUNT(DISTINCT did) devices FROM events WHERE k = 'daily' AND day >= ?`, since);
  const dDone = await one(`SELECT COUNT(DISTINCT sid) visits, COUNT(DISTINCT did) devices, ROUND(AVG(acc)) avg FROM events WHERE k = 'pos' AND n1 = 2 AND day >= ?`, since);
  const dDays = await all(`SELECT day, COUNT(DISTINCT did) players, ROUND(AVG(acc)) avg FROM events WHERE k = 'pos' AND n1 = 2 AND day >= ? GROUP BY day ORDER BY day DESC LIMIT 14`, since);
  const shares = await all(`SELECT a, src, COUNT(*) n, COUNT(DISTINCT did) devices FROM events WHERE k = 'share' AND day >= ? GROUP BY a, src`, since);
  const linked = await all(`SELECT a, COUNT(DISTINCT sid) visits, COUNT(DISTINCT did) devices FROM events WHERE k = 'open' AND a IS NOT NULL AND day >= ? GROUP BY a`, since);
  const homeTaps = await all(`SELECT a, COUNT(*) n, COUNT(DISTINCT did) devices FROM events WHERE k = 'home' AND day >= ? GROUP BY a ORDER BY n DESC`, since);
  const pictures = await all(`SELECT a, COUNT(*) n, COUNT(DISTINCT did) devices, ROUND(AVG(n1), 1) fixed FROM events WHERE k = 'pic' AND day >= ? GROUP BY a`, since);
  const repAdds = await all(`SELECT src, COUNT(*) n FROM events WHERE k = 'rep' AND a = 'add' AND day >= ? GROUP BY src`, since);
  // Ko-fi: over the period and since the start, by currency; the newest payment
  await ensureKofi(env);
  const kofi = { period: await all('SELECT currency, COUNT(*) n, ROUND(SUM(amount), 2) amount FROM kofi WHERE ts >= ? GROUP BY currency', Date.now() - days * DAY),
    total: await all('SELECT currency, COUNT(*) n, ROUND(SUM(amount), 2) amount FROM kofi GROUP BY currency'), last: ((await one('SELECT MAX(ts) ts FROM kofi')) || {}).ts || null };
  return {
    generated: Date.now(), days,
    daily: Array.from({ length: days }, (_, i) => day(days - 1 - i)).map(d => ({ day: d, devices: byDay[d] ? byDay[d].devices : 0, newDevices: newBy[d] || 0,
      players: byDay[d] ? byDay[d].players : 0, newPlayers: newPlayersBy[d] || 0,
      visits: byDay[d] ? byDay[d].visits : 0, positions: byDay[d] ? byDay[d].positions : 0, newAccounts: accBy[d] || 0 })),
    active: { day: active(1), week: active(7), month: active(30), period: devs.length },
    players: { day: await players(1), week: await players(7), month: await players(30) },
    referrers, ratings, pictures,
    visits: { n: visits.visits || 0, playing: visits.playing || 0, positionsPerVisit: visits.positions || 0, exercisesPerVisit: visits.exercises || 0 },
    exercises: acts, sources: Object.fromEntries(src.map(r => [r.src || '?', r.n])),
    routine: { positions: routine.r || 0, of: routine.n || 0 },
    devices: { auth: share('auth'), chesscom: share('cc'), lang: share('lang'), app: share('app') },
    errors: { visits: errors.visits || 0, load: errors.load || 0, stopped: errors.stopped || 0 },
    ownGames: { ...g, positionsPerGame: g.games ? Math.round(g.positions / g.games * 100) / 100 : 0 },
    accounts: { total: accounts.n || 0, recent: accounts.recent || 0, bySite, chesscom: cc.n || 0 },
    rush, trainer: { devices: rep.devices || 0, drilling: rep.drilling || 0, lines: rep.lines || 0, clean: rep.clean || 0, added: rep.added || 0, chapters: rep.chapters || 0, studies: rep.studies || 0,
      adds: Object.fromEntries(repAdds.map(r => [r.src || '?', r.n])) },
    pod: { opened: dOpen.visits || 0, openedDevices: dOpen.devices || 0, done: dDone.visits || 0, doneDevices: dDone.devices || 0, avg: dDone.avg ?? null, days: dDays,
      shares, linked: Object.fromEntries(linked.map(r => [r.a, { visits: r.visits, devices: r.devices }])), home: homeTaps },
    reports, hidden, feedback, kofi, gsc: await gscData(env, days),
    funnel: { opened: funnel.opened || 0, played: funnel.played || 0, ten: funnel.ten || 0, account: funnel.account || 0, games: funnel.games || 0 },
    comeBack: Object.values(weeks).sort((x, y) => x.week < y.week ? 1 : -1),
    session: { minutes: lens.length ? Math.round(lens[Math.floor(lens.length / 2)] / 6000) / 10 : null, perPlayerWeek: week.players ? Math.round(week.n / week.players * 10) / 10 : null },
  };
}

async function body(req) {
  const t = await req.text();
  if (t.length > 2e6) throw fail(413, 'too large');
  try { return JSON.parse(t || '{}') || {}; } catch (e) { throw fail(400, 'not JSON'); }
}
async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
