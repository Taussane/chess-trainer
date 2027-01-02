// The account server's rules, run here on the stand-in database and stand-in Lichess.
// node --test worker/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { makeEnv, lichessCalls, chesscomCalls, googleIdToken, googleCalls } from './local.mjs';
import worker from '../src/index.js';

const ORIGIN = 'https://taussane.github.io';
function call(env, method, path, { token = 'tok-taussane', body, origin = ORIGIN, headers: extra = {} } = {}) {
  const headers = { Origin: origin, ...extra };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return worker.fetch(new Request('https://api.test' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
}
const j = async r => ({ status: r.status, body: await r.json() });

test('first sign-in creates the account; later ones find it; Lichess is asked once a day', async () => {
  const env = makeEnv(); lichessCalls.n = 0;
  const a = await j(await call(env, 'GET', '/api/me'));
  assert.equal(a.status, 200);
  assert.deepEqual(a.body.connections, [{ site: 'lichess', username: 'Taussane', verified: true }]);
  const b = await j(await call(env, 'GET', '/api/me'));
  assert.equal(b.body.account.id, a.body.account.id);
  assert.equal(lichessCalls.n, 1, 'the second request uses the remembered sign-in');
  const o = await j(await call(env, 'GET', '/api/me', { token: 'tok-other' }));
  assert.notEqual(o.body.account.id, a.body.account.id);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM sessions').get().n, 2);
  assert.ok(!JSON.stringify(env.DB.raw.prepare('SELECT * FROM sessions').all()).includes('tok-'), 'tokens are never stored');
});

test('no or unknown token: refused', async () => {
  const env = makeEnv();
  assert.equal((await call(env, 'GET', '/api/me', { token: null })).status, 401);
  assert.equal((await call(env, 'GET', '/api/me', { token: 'tok-nobody' })).status, 401);
});

test('results: added once, read back in order and in pages, each account only its own', async () => {
  const env = makeEnv();
  const rows = Array.from({ length: 1200 }, (_, i) => ({ a: 'analysis', acc: 70, ts: 1000 + i, src: 'masters', key: 'k' + i, miss: false }));
  for (let i = 0; i < rows.length; i += 500) assert.equal((await call(env, 'POST', '/api/results', { body: { rows: rows.slice(i, i + 500) } })).status, 200);
  await call(env, 'POST', '/api/results', { body: { rows: rows.slice(0, 10) } });   // sent twice: ignored
  const p1 = (await j(await call(env, 'GET', '/api/results?after=-1&limit=1000'))).body.rows;
  const p2 = (await j(await call(env, 'GET', '/api/results?after=' + p1[p1.length - 1].ts + '&limit=1000'))).body.rows;
  assert.equal(p1.length, 1000); assert.equal(p2.length, 200);
  assert.deepEqual(p1[5], rows[5]);
  assert.equal((await j(await call(env, 'GET', '/api/results', { token: 'tok-other' }))).body.rows.length, 0);
  assert.equal((await call(env, 'POST', '/api/results', { body: { rows: rows.slice(0, 501) } })).status, 400);
});

test('games: saved without their positions, replaced, removed', async () => {
  const env = makeEnv();
  const g = { id: 'abcdEFGH', site: 'lichess', sans: ['e4', 'e5'], evals: null, status: 'queued', positions: [{ key: 'x' }] };
  await call(env, 'POST', '/api/games', { body: { games: [{ id: 'cc-9', site: 'chesscom', sans: ['d4'] }] } });
  assert.equal((await j(await call(env, 'GET', '/api/games'))).body.games.length, 0, 'no Chess.com games without a Chess.com username');
  await call(env, 'PUT', '/api/meta/chesscom', { body: { data: { username: 'CCPlayer' } } });
  await call(env, 'POST', '/api/games', { body: { games: [g, { id: 'cc-123', site: 'chesscom', sans: ['d4'] }] } });
  await call(env, 'POST', '/api/games', { body: { games: [{ ...g, status: 'evaluated' }] } });
  let games = (await j(await call(env, 'GET', '/api/games'))).body.games;
  assert.equal(games.length, 2);
  const a = games.find(x => x.id === 'abcdEFGH');
  assert.equal(a.status, 'evaluated'); assert.equal(a.positions, undefined);
  await call(env, 'DELETE', '/api/games/abcdEFGH');
  games = (await j(await call(env, 'GET', '/api/games'))).body.games;
  assert.deepEqual(games.map(x => x.id), ['cc-123']);
});

test('meta documents; log out forgets the sign-in; delete account removes everything', async () => {
  const env = makeEnv(); lichessCalls.n = 0;
  assert.deepEqual((await j(await call(env, 'GET', '/api/meta/profile'))).body, { exists: false, data: null });
  await call(env, 'PUT', '/api/meta/profile', { body: { data: { joinedAt: 5 } } });
  assert.deepEqual((await j(await call(env, 'GET', '/api/meta/profile'))).body, { exists: true, data: { joinedAt: 5 } });
  // the Opening trainer's state: larger than the other documents (up to 1 MB), the others still capped
  const big = { v: 1, study: 'abc', s: Object.fromEntries(Array.from({ length: 2000 }, (_, i) => ['w|pos' + i, [3, 1e12, 4, 1e12, 0]])) };
  assert.equal((await call(env, 'PUT', '/api/meta/repertoire', { body: { data: big } })).status, 200);
  assert.equal(Object.keys((await j(await call(env, 'GET', '/api/meta/repertoire'))).body.data.s).length, 2000);
  assert.equal((await call(env, 'PUT', '/api/meta/profile', { body: { data: { x: 'y'.repeat(30000) } } })).status, 400);
  await call(env, 'DELETE', '/api/session');
  await call(env, 'GET', '/api/me');
  assert.equal(lichessCalls.n, 2, 'after logging out, the next request is checked with Lichess again');
  await call(env, 'POST', '/api/results', { body: { rows: [{ a: 'final', acc: 50, ts: 1 }] } });
  await call(env, 'DELETE', '/api/account');
  for (const t of ['accounts', 'connections', 'sessions', 'results', 'games', 'meta'])
    assert.equal(env.DB.raw.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n, 0, t + ' emptied');
  const again = await j(await call(env, 'GET', '/api/me'));   // signing in again starts a fresh account
  assert.equal(again.status, 200);
});

test('only the website may call it from a browser', async () => {
  const env = makeEnv();
  const ok = await call(env, 'OPTIONS', '/api/me', { token: null });
  assert.equal(ok.status, 204); assert.equal(ok.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  const bad = await call(env, 'OPTIONS', '/api/me', { token: null, origin: 'https://evil.example' });
  assert.equal(bad.status, 403);
  const r = await call(env, 'GET', '/api/me', { origin: 'https://evil.example' });
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), null);
});

test('Chess.com: a player is found or not; their newest live games, after a time, newest first', async () => {
  const env = makeEnv();
  assert.deepEqual((await j(await call(env, 'GET', '/api/chesscom/player?user=CCPlayer'))).body, { username: 'CCPlayer' });
  assert.equal((await call(env, 'GET', '/api/chesscom/player?user=nobody')).status, 404);
  assert.equal((await call(env, 'GET', '/api/chesscom/player?user=../x')).status, 400);
  assert.equal((await call(env, 'GET', '/api/chesscom/games?user=ccplayer', { token: null })).status, 200, 'public games: also before logging in');
  const all = await (await call(env, 'GET', '/api/chesscom/games?user=ccplayer&max=100')).text();
  const dates = [...all.matchAll(/\[UTCDate "([^"]+)"\]/g)].map(m => m[1]);
  assert.equal(dates.length, 9, 'the daily game is left out');
  assert.deepEqual(dates, dates.slice().sort().reverse(), 'newest first');
  chesscomCalls.length = 0;
  const since = Date.UTC(2026, 9, 14, 0, 0, 0);   // 14 October: only the October month is read
  const newer = await (await call(env, 'GET', '/api/chesscom/games?user=ccplayer&since=' + since)).text();
  assert.ok([...newer.matchAll(/\[UTCDate "([^"]+)"\]/g)].every(m => m[1] >= '2026.10.14'));
  assert.ok(!chesscomCalls.some(u => u.includes('/2026/09/')), 'older months are not read');
  const two = await (await call(env, 'GET', '/api/chesscom/games?user=ccplayer&max=2')).text();
  assert.equal([...two.matchAll(/\[Event /g)].length, 2);
});

test('Google: a checked ID token gives our own login; the same Google account finds the same account', async () => {
  const env = makeEnv();
  const login = async idToken => j(await call(env, 'POST', '/api/login/google', { token: null, body: { idToken } }));
  const a = await login(await googleIdToken());
  assert.equal(a.status, 200); assert.equal(a.body.email, 'player@example.com');
  const me = await j(await call(env, 'GET', '/api/me', { token: null, headers: { Authorization: 'Bearer ' + a.body.token, 'X-Auth-Site': 'app' } }));
  assert.equal(me.status, 200);
  assert.deepEqual(me.body.connections, [{ site: 'google', username: 'player@example.com', verified: true }]);
  const b = await login(await googleIdToken());   // another device
  assert.notEqual(b.body.token, a.body.token);
  const me2 = await j(await call(env, 'GET', '/api/me', { token: null, headers: { Authorization: 'Bearer ' + b.body.token, 'X-Auth-Site': 'app' } }));
  assert.equal(me2.body.account.id, me.body.account.id);
  assert.ok(!JSON.stringify(env.DB.raw.prepare('SELECT * FROM sessions').all()).includes(a.body.token), 'our tokens are never stored');
  // refused: another site's client, expired, unverified email, tampered, forged signature, made-up token
  const forged = (await googleIdToken()).split('.'); forged[1] = Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: 'test-client.apps.googleusercontent.com', sub: '666', email: 'x@y.z', exp: 2e9 })).toString('base64url');
  for (const bad of [await googleIdToken({ aud: 'someone-else' }), await googleIdToken({ exp: 1000 }), await googleIdToken({ email_verified: false }), forged.join('.'), 'abc'])
    assert.equal((await login(bad)).status, 401);
  assert.equal((await call(env, 'GET', '/api/me', { token: null, headers: { Authorization: 'Bearer made-up', 'X-Auth-Site': 'app' } })).status, 401);
  // log out: that token stops working, the other device's still works
  await call(env, 'DELETE', '/api/session', { token: null, headers: { Authorization: 'Bearer ' + a.body.token, 'X-Auth-Site': 'app' } });
  assert.equal((await call(env, 'GET', '/api/me', { token: null, headers: { Authorization: 'Bearer ' + a.body.token, 'X-Auth-Site': 'app' } })).status, 401);
  assert.equal((await call(env, 'GET', '/api/me', { token: null, headers: { Authorization: 'Bearer ' + b.body.token, 'X-Auth-Site': 'app' } })).status, 200);
  assert.ok(googleCalls.n >= 1);
});

test('linking: a Google account connects Lichess; an existing Lichess account is merged into it', async () => {
  const env = makeEnv();
  const app = tok => ({ token: null, headers: { Authorization: 'Bearer ' + tok, 'X-Auth-Site': 'app' } });
  // The Google account already has progress, a game and a Chess.com name; the Lichess one too.
  const g = (await j(await call(env, 'POST', '/api/login/google', { token: null, body: { idToken: await googleIdToken({ sub: '77' }) } }))).body;
  await call(env, 'POST', '/api/results', { ...app(g.token), body: { rows: [{ a: 'analysis', acc: 50, ts: 10 }, { a: 'final', acc: 60, ts: 20 }] } });
  await call(env, 'PUT', '/api/meta/chesscom', { ...app(g.token), body: { data: { username: 'CCPlayer' } } });
  await call(env, 'POST', '/api/games', { ...app(g.token), body: { games: [{ id: 'cc-1', site: 'chesscom', sans: ['e4'] }] } });
  await call(env, 'PUT', '/api/meta/profile', { ...app(g.token), body: { data: { joinedAt: 5 } } });
  await call(env, 'POST', '/api/results', { body: { rows: [{ a: 'analysis', acc: 70, ts: 10 }, { a: 'candidates', acc: 80, ts: 30 }] } });
  await call(env, 'PUT', '/api/meta/profile', { body: { data: { joinedAt: 1 } } });
  const gid = (await j(await call(env, 'GET', '/api/me', app(g.token)))).body.account.id;
  const r = await j(await call(env, 'POST', '/api/link/lichess', { ...app(g.token), body: { token: 'tok-taussane' } }));
  assert.deepEqual(r.body, { ok: true, merged: true });
  const me = (await j(await call(env, 'GET', '/api/me', app(g.token)))).body;
  assert.equal(me.account.id, gid);
  assert.deepEqual(me.connections.map(c => c.site).sort(), ['google', 'lichess']);
  const rows = (await j(await call(env, 'GET', '/api/results?after=-1', app(g.token)))).body.rows;
  assert.deepEqual(rows.map(x => [x.ts, x.a, x.acc]), [[10, 'analysis', 50], [20, 'final', 60], [30, 'candidates', 80]], 'both; on a clash the account you are in wins');
  assert.deepEqual((await j(await call(env, 'GET', '/api/games', app(g.token)))).body.games.map(x => x.id), ['cc-1']);
  assert.deepEqual((await j(await call(env, 'GET', '/api/meta/chesscom', app(g.token)))).body.data, { username: 'CCPlayer' });
  assert.deepEqual((await j(await call(env, 'GET', '/api/meta/profile', app(g.token)))).body.data, { joinedAt: 1 }, 'training since: the earlier date');
  // The Lichess login (its token) now opens the same account; one account is left.
  assert.equal((await j(await call(env, 'GET', '/api/me'))).body.account.id, gid);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM accounts').get().n, 1);
  // A Lichess login with no account yet: simply added.
  const h = (await j(await call(env, 'POST', '/api/login/google', { token: null, body: { idToken: await googleIdToken({ sub: '88' }) } }))).body;
  assert.equal((await j(await call(env, 'POST', '/api/link/lichess', { ...app(h.token), body: { token: 'tok-other' } }))).body.merged, false);
  const hid = (await j(await call(env, 'GET', '/api/me', app(h.token)))).body.account.id;
  assert.equal((await j(await call(env, 'GET', '/api/me', { token: 'tok-other' }))).body.account.id, hid);
  assert.equal((await call(env, 'POST', '/api/link/lichess', { ...app(h.token), body: { token: 'tok-nobody' } })).status, 401);
  // The removed routes answer "not found".
  assert.equal((await call(env, 'POST', '/api/link/google', { body: { idToken: 'x' } })).status, 404);
  assert.equal((await call(env, 'DELETE', '/api/link/lichess', { token: 'tok-other' })).status, 404);
});

test('usage counts: anonymous events from this site only; the metrics for the owner only', async () => {
  const env = makeEnv();
  const ev = (body, origin = ORIGIN) => call(env, 'POST', '/api/ev', { token: null, body, origin });
  const now = Date.now();
  assert.equal((await ev({ did: 'dev00001', sid: 'vis00001', ev: [{ k: 'open' }] }, 'https://evil.example')).status, 403, 'other sites refused');
  assert.equal((await ev({ did: 'x', sid: 'vis00001', ev: [] })).status, 400, 'bad ids refused');
  assert.equal((await ev({ did: 'dev00001', sid: 'vis00001', ctx: { auth: 'lichess', cc: 1, lang: 'fr', app: 1 },
    ev: [{ k: 'open', ts: now }, { k: 'pos', a: 'analysis', acc: 80, src: 'masters', n1: 1, ts: now }, { k: 'pos', a: 'final', acc: 40, src: 'mine', ts: now },
         { k: 'games', n1: 10, n2: 25, ts: now }, { k: 'nonsense' }] })).status, 200);
  assert.equal((await ev({ did: 'dev00002', sid: 'vis00002', ctx: { auth: 'guest', lang: 'en' }, ev: [{ k: 'open' }, { k: 'pos', a: 'analysis', acc: 60, src: 'masters' }] })).status, 200);
  assert.equal((await ev({ did: 'dev00002', sid: 'vis00002', ev: [{ k: 'err', n1: 1 }] })).status, 200);
  const rows = env.DB.raw.prepare('SELECT * FROM events').all();
  assert.equal(rows.length, 7, 'unknown kinds dropped');
  assert.ok(!JSON.stringify(rows).match(/taussane|tok-/i), 'no account or name in the counts');
  // metrics: the owner (Taussane on Lichess) only
  await call(env, 'GET', '/api/me', { token: 'tok-other' });
  assert.equal((await call(env, 'GET', '/api/metrics', { token: 'tok-other' })).status, 403);
  const m = await j(await call(env, 'GET', '/api/metrics?days=30'));
  assert.equal(m.status, 200);
  assert.equal(m.body.active.day, 2);
  assert.equal(m.body.daily.length, 30);
  assert.equal(m.body.daily[29].positions, 3);
  assert.equal(m.body.daily[29].newDevices, 2);
  assert.ok(!m.body.exercises.some(x => x.a === 'analysis'), 'a retired exercise is left out');
  assert.deepEqual(m.body.sources, { masters: 2, mine: 1 });
  assert.deepEqual(m.body.routine, { positions: 1, of: 3 });
  assert.deepEqual(m.body.devices.auth, { lichess: 1, guest: 1 });
  assert.deepEqual(m.body.ownGames, { devices: 1, games: 10, positions: 25, positionsPerGame: 2.5 });
  assert.equal(m.body.visits.positionsPerVisit, 1.5);
  assert.equal(m.body.accounts.total, 2);
  assert.deepEqual(m.body.errors, { visits: 1, load: 1, stopped: 0 });
  assert.deepEqual([m.body.active.week, m.body.active.month, m.body.active.period], [2, 2, 2]);
  // devices: their first day kept apart (new devices without every event); a device seen before stays as it was
  env.DB.raw.prepare("UPDATE devices SET first = '2020-01-01' WHERE did = 'dev00002'").run();
  assert.equal((await ev({ did: 'dev00003', sid: 'vis00003', ev: [{ k: 'open' }] })).status, 200);
  assert.deepEqual(env.DB.raw.prepare('SELECT did FROM devices ORDER BY did').all().map(r => r.did), ['dev00001', 'dev00002', 'dev00003']);
  // the figures kept 10 minutes: the new device shows once they're worked out again
  const again = await j(await call(env, 'GET', '/api/metrics?days=30'));
  assert.equal(again.body.generated, m.body.generated, 'from the cache');
  env.DB.raw.prepare('UPDATE metrics_cache SET ts = ts - 11 * 60000').run();
  const later = await j(await call(env, 'GET', '/api/metrics?days=30'));
  assert.equal(later.body.daily[29].newDevices, 2, 'dev00002 first seen earlier; dev00003 new');
  assert.equal(later.body.active.day, 3);
  assert.ok(!env.DB.raw.prepare("SELECT name FROM sqlite_master WHERE name = 'events_did'").get(), 'one index less on events');
});

test('limits: games from Lichess and Chess.com only, 300 per site; known settings documents only; results checked', async () => {
  const env = makeEnv();
  await call(env, 'PUT', '/api/meta/chesscom', { body: { data: { username: 'CCPlayer' } } });
  const many = (pre, n, site) => Array.from({ length: n }, (_, i) => ({ id: pre + i, site, sans: ['e4'] }));
  let r = await j(await call(env, 'POST', '/api/games', { body: { games: many('li', 290, 'lichess').concat(many('f', 3, 'file')) } }));
  assert.equal(r.body.saved, 290, 'PGN-file games refused');
  r = await j(await call(env, 'POST', '/api/games', { body: { games: many('li', 295, 'lichess').concat(many('lx', 20, 'lichess')) } }));
  assert.deepEqual([r.body.saved, r.body.refused], [300, 15], 'updates always; new ones up to 300');
  r = await j(await call(env, 'POST', '/api/games', { body: { games: many('cc-', 10, 'chesscom') } }));
  assert.equal(r.body.saved, 10, 'Chess.com counted apart');
  await call(env, 'DELETE', '/api/games/li0');
  r = await j(await call(env, 'POST', '/api/games', { body: { games: many('ly', 2, 'lichess') } }));
  assert.deepEqual([r.body.saved, r.body.refused], [1, 1], 'room again after a game is removed');
  assert.equal((await call(env, 'PUT', '/api/meta/anything', { body: { data: 1 } })).status, 404, 'unknown settings document');
  for (const n of ['profile', 'replay', 'settings', 'chesscom', 'games-cleared', 'repertoire']) assert.equal((await call(env, 'PUT', '/api/meta/' + n, { body: { data: { x: 1 } } })).status, 200, n);
  r = await j(await call(env, 'POST', '/api/results', { body: { rows: [{ ts: 1, a: 'final', acc: 50 }, { ts: 2, a: 'final', acc: 50, pad: 'x'.repeat(5000) }] } }));
  assert.equal(r.body.added, 1, 'an oversized result is left out');
});

test('Google: an email not marked verified is refused', async () => {
  const env = makeEnv();
  const r = await call(env, 'POST', '/api/login/google', { token: null, body: { idToken: await googleIdToken({ email_verified: undefined }) } });
  assert.equal(r.status, 401);
});

test('rate limits: too many requests from one address get 429', async () => {
  const env = makeEnv(), seen = {};
  const limiter = n => ({ limit: async ({ key }) => ({ success: (seen[n + key] = (seen[n + key] || 0) + 1) <= 3 }) });
  env.RL_ALL = limiter('all'); env.RL_OUT = limiter('out');
  const cc = () => call(env, 'GET', '/api/chesscom/player?user=ccplayer', { token: null, headers: { 'CF-Connecting-IP': '1.2.3.4' } });
  assert.deepEqual([(await cc()).status, (await cc()).status, (await cc()).status, (await cc()).status], [200, 200, 200, 429]);
  const other = await call(env, 'GET', '/api/chesscom/player?user=ccplayer', { token: null, headers: { 'CF-Connecting-IP': '5.6.7.8' } });
  assert.equal(other.status, 200, 'another address is not affected');
  assert.equal((await call(env, 'GET', '/api/health', { token: null })).status, 200, 'health is never limited');
});

test('reported positions: anonymous, from this site only, once per device; the owner sees and dismisses them', async () => {
  const env = makeEnv();
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  const rep = (b, origin = ORIGIN) => call(env, 'POST', '/api/report', { token: null, body: b, origin });
  const r = { did: 'dev00001', a: 'imbalances', key: 'k1', fen, src: 'masters', game: 'g12', ply: 30, label: 'Masters · 1990', acc: 40 };
  assert.equal((await rep(r, 'https://evil.example')).status, 403);
  assert.equal((await rep({ ...r, fen: 'nonsense' })).status, 400);
  assert.equal((await rep({ ...r, a: 'other' })).status, 400);
  assert.equal((await rep(r)).status, 200);
  assert.equal((await rep(r)).status, 200, 'again: no second row');
  assert.equal((await rep({ ...r, did: 'dev00002' })).status, 200);
  assert.equal((await rep({ ...r, a: 'candidates', key: 'k2' })).status, 200);
  assert.equal((await rep({ ...r, a: 'planq', key: 'k3' })).status, 400, 'the retired Plan finder: refused');
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM reports').get().n, 3);
  const m = await j(await call(env, 'GET', '/api/metrics?days=7'));
  const k1 = m.body.reports.find(x => x.key === 'k1');
  assert.deepEqual([k1.n, k1.devices, k1.fen, k1.game, k1.ply], [2, 2, fen, 'g12', 30]);
  await call(env, 'GET', '/api/me', { token: 'tok-other' });
  assert.equal((await call(env, 'DELETE', '/api/report?a=imbalances&key=k1', { token: 'tok-other' })).status, 403);
  assert.equal((await call(env, 'DELETE', '/api/report?a=imbalances&key=k1')).status, 200);
  const m2 = await j(await call(env, 'GET', '/api/metrics?days=7'));
  assert.deepEqual(m2.body.reports.map(x => x.key), ['k2']);
});

test('short links: a shared position kept under an id from its hash, read back by anyone', async () => {
  const env = await makeEnv();
  const code = 'final.eyJtIjpbImU3ZTEiLCJmN2YzIl0sImYiOiI2azEvOC84LzgvOC84LzgvNksgYiAtIC0gMCAxIn0';
  const mk = (c, origin = ORIGIN) => call(env, 'POST', '/api/share', { token: null, body: { code: c }, origin });
  const a = await j(await mk(code));
  assert.equal(a.status, 200); assert.match(a.body.id, /^[A-Za-z0-9]{7}$/);
  assert.equal((await j(await mk(code))).body.id, a.body.id, 'the same position, the same link');
  const g = await j(await call(env, 'GET', '/api/share/' + a.body.id, { token: null }));
  assert.equal(g.status, 200); assert.equal(g.body.code, code);
  assert.equal((await call(env, 'GET', '/api/share/zzzzzzz', { token: null })).status, 404);
  assert.equal((await mk('hello')).status, 400, 'only shared positions');
  assert.equal((await mk(code, 'https://evil.example')).status, 403, 'only from this site');
  // two positions on one id: the second gets a longer one
  const other = 'final.g654.49';
  const id7 = (await j(await mk(other))).body.id;
  env.DB.raw.prepare('UPDATE shares SET code = ? WHERE id = ?').run('final.g1.1', id7);
  const longer = (await j(await mk(other))).body.id;
  assert.equal(longer.length, 9); assert.equal((await j(await call(env, 'GET', '/api/share/' + longer, { token: null }))).body.code, other);
});

test('shared links with a picture: the page for the chat apps, the picture drawn once, on to the site', async () => {
  const env = makeEnv(), pic = { k: 'final', g: 'fr', f: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w', l: 'h8g8', m: ['a1a8', 'g1f1'], t: 'A "x" – B', w: '1 janv. 2027' };
  const mk = (code, pic) => call(env, 'POST', '/api/share', { token: null, body: { code, pic } }), get = p => call(env, 'GET', p, { token: null });
  const a = (await j(await mk('final.g1.20', pic))).body.id, b = (await j(await mk('final.g1.20', { ...pic, g: 'en' }))).body.id;
  assert.notEqual(a, b, 'one link a language'); assert.equal((await j(await mk('final.g1.20', pic))).body.id, a);
  const h = await (await get('/' + a)).text();
  assert.ok(h.includes('og:title" content="Choix du coup') || /og:title" content="[^"]+"/.test(h)); assert.ok(h.includes(`https://api.test/${a}.png`) && h.includes(`"https://chessstrategy.org/?s=${a}"`) && h.includes('A &quot;x&quot; – B'));
  assert.ok(h.includes('rel="icon"') && h.includes('https://chessstrategy.org/icons/icon-192.png')); assert.equal((await get('/favicon.ico')).headers.get('Location'), 'https://chessstrategy.org/icons/favicon-32.png');
  const r = await get(`/${a}.png`), d = new Uint8Array(await r.arrayBuffer());
  assert.equal(r.headers.get('Content-Type'), 'image/png'); assert.deepEqual([...d.slice(1, 4)], [80, 78, 71]);
  let at = 33 + 12 + 768, n = new DataView(d.buffer).getUint32(at); assert.equal(inflateSync(d.subarray(at + 8, at + 8 + n)).length, 917 * 480, 'every pixel there, its checksum right');
  assert.deepEqual(new Uint8Array(await (await get(`/${a}.png`)).arrayBuffer()), d, 'the one kept');
  const day = (await j(await mk('daily', { ...pic, k: 'daily' }))).body.id; assert.ok((await (await get('/' + day)).text()).includes('https://chessstrategy.org/?daily'));
  const old = (await j(await mk('final.g1.20'))).body.id; assert.equal((await get('/' + old)).headers.get('Location'), 'https://chessstrategy.org/?s=' + old);
  assert.equal((await get('/zzzzzzz')).status, 302); assert.equal((await get('/zzzzzzz.png')).status, 404);
  for (const bad of [{ ...pic, f: '9/8/8/8/8/8/8/8 w' }, { ...pic, m: ['a1a9'] }, { ...pic, k: 'x' }, { ...pic, g: 'xx' }]) assert.equal((await mk('final.g1.20', bad)).status, 400);
  assert.equal((await mk('daily')).status, 400);
});

test('usage counts: Rush runs and the Opening trainer', async () => {
  const env = makeEnv();
  const ev = body => call(env, 'POST', '/api/ev', { token: null, body, origin: ORIGIN });
  assert.equal((await ev({ did: 'dev00001', sid: 'vis00001', ctx: { lang: 'de' }, ev: [
    { k: 'rush', a: 'mixed', n1: 12, n2: 9 }, { k: 'rush', a: 'mixed', n1: 20, n2: 14 }, { k: 'rush', a: 'candidates', n1: 7, n2: 5 }, { k: 'rush', a: 'nonsense', n1: 3 },
    { k: 'rep', a: 'line', src: 'w', n1: 1 }, { k: 'rep', a: 'line', src: 'b', n1: 0 }, { k: 'rep', a: 'add', src: 'alt' }, { k: 'rep', a: 'add', src: 'answer' },
    { k: 'rep', a: 'import', n1: 6 }, { k: 'rep', a: 'study' }, { k: 'rep', a: 'add', src: '<script>' }] })).status, 200);
  assert.equal((await ev({ did: 'dev00002', sid: 'vis00002', ev: [{ k: 'rep', a: 'add', src: 'new' }] })).status, 200);
  const m = (await j(await call(env, 'GET', '/api/metrics?days=30'))).body;
  assert.deepEqual(m.rush.map(r => [r.a, r.runs, r.best]), [['mixed', 2, 20], ['candidates', 1, 7], [null, 1, 3]]);
  assert.equal(m.rush[0].avg, 16);
  assert.deepEqual({ ...m.trainer, adds: undefined }, { devices: 2, drilling: 1, lines: 2, clean: 1, added: 4, chapters: 6, studies: 1, adds: undefined });
  assert.deepEqual(m.trainer.adds, { alt: 1, answer: 1, new: 1, '?': 1 });
  assert.equal(env.DB.raw.prepare("SELECT lang FROM events WHERE did = 'dev00001' LIMIT 1").get().lang, 'de', 'every language kept');
});

test('usage counts: the position of the day, shares, links and the home cards', async () => {
  const env = makeEnv(), now = Date.now();
  const ev = body => call(env, 'POST', '/api/ev', { token: null, body, origin: ORIGIN });
  assert.equal((await ev({ did: 'dev00001', sid: 'vis00001', ev: [{ k: 'open', a: 'daily', ts: now }, { k: 'home', a: 'daily', ts: now }, { k: 'daily', ts: now },
    { k: 'pos', a: 'final', acc: 70, src: 'masters', n1: 2, ts: now }, { k: 'share', a: 'daily', src: 'native', ts: now }, { k: 'share', a: 'position', src: 'copy', ts: now },
    { k: 'home', a: 'nonsense', ts: now }, { k: 'share', a: 'daily', src: 'other', ts: now }] })).status, 200);
  assert.equal((await ev({ did: 'dev00002', sid: 'vis00002', ev: [{ k: 'open', a: 'shared', ts: now }, { k: 'daily', ts: now }, { k: 'home', a: 'candidates', ts: now },
    { k: 'pos', a: 'candidates', acc: 50, src: 'masters', ts: now }] })).status, 200);
  const rows = env.DB.raw.prepare("SELECT k, a, src FROM events WHERE k IN ('home', 'share') ORDER BY ts, k").all();
  assert.ok(rows.some(r => r.k === 'home' && r.a === null), 'an unknown card kept without its name');
  assert.ok(rows.some(r => r.k === 'share' && r.a === 'daily' && r.src === null), 'an unknown way kept without it');
  const m = (await j(await call(env, 'GET', '/api/metrics?days=30'))).body;
  assert.equal(m.pod.opened, 2); assert.equal(m.pod.done, 1); assert.equal(m.pod.avg, 70);
  assert.equal(m.pod.days.length, 1); assert.equal(m.pod.days[0].players, 1);
  assert.equal(m.pod.shares.find(r => r.a === 'daily' && r.src === 'native').n, 1);
  assert.equal(m.pod.shares.find(r => r.a === 'position' && r.src === 'copy').n, 1);
  assert.deepEqual(m.pod.linked, { daily: { visits: 1, devices: 1 }, shared: { visits: 1, devices: 1 } });
  assert.deepEqual(m.pod.home.filter(r => r.a).map(r => r.a).sort(), ['candidates', 'daily']);
  assert.deepEqual(m.routine, { positions: 0, of: 2 }, 'the routine counts unchanged');
});
