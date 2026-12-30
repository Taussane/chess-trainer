// The installed app's helper (registered by the page on the website only): network first, so you always
// get the latest version when online; the last copy of each page and file is kept for when you're offline.
// Calls to the account server, Lichess and Chess.com are never cached.
// A page is kept once, whatever follows its address (?daily, ?s=…, ?app=…): kept per address, the first one ever saved
// came back offline, an old version of the app. The files the app needs offline are added by the page (keepOffline).
const CACHE = 'cst-v6', WAIT = 4000;   // (WAIT: a connection that doesn't answer counts as offline after 4 s, when there's a copy)
let deadAt = 0;   // (when that last happened: the files asked for in the next 20 s don't wait as long again)
self.addEventListener('install', e=>self.skipWaiting());
self.addEventListener('activate', e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', e=>{
  const r = e.request, u = new URL(r.url);
  if(r.method!=='GET' || u.origin!==self.location.origin) return;   // other sites: straight to the network
  if(['code', 'state', 'error'].some(k=>u.searchParams.has(k))) return;   // back from a login: its one-time code is never kept
  const page = r.mode==='navigate', key = page ? u.origin + u.pathname : r.url;
  const kept = caches.open(CACHE).then(c=>c.match(key)).catch(()=>null);
  // the page itself is checked with the website every time (the browser's own 10-minute copy could be an old version)
  let answered = false;
  const net = fetch(page ? new Request(r, { cache:'no-cache' }) : r).then(res=>{
    answered = true; deadAt = 0;
    if(res.ok && res.status===200){ const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c=>c.put(key, copy)).catch(()=>{})); }
    return res;
  });
  const slow = new Promise(ok=>setTimeout(ok, Date.now() - deadAt < 20000 ? 300 : WAIT)).then(()=>kept).then(m=>{ if(m && !answered) deadAt = Date.now(); return m || net; });
  e.respondWith(Promise.race([net, slow]).catch(()=>kept.then(m=>m || Response.error())));
});
