// Lets the app open with no signal. Fresh files when we can get them quickly, saved ones when we can't.
const FILES = 'files-1', PHOTOS = 'photos-1', SHELL = ['./', 'style.css', 'test.js', 'phone.js', 'icon-192.png', 'icon-180.png', 'fonts/figtree-latin.woff2', 'fonts/fredoka-latin.woff2',
  ...('BarcodeDetector' in self ? [] : ['vendor/jsqr.js'])]; // iPhones can't read stickers by themselves
self.addEventListener('install', e => e.waitUntil(caches.open(FILES).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => ![FILES, PHOTOS, 'test-log'].includes(n)).map(n => caches.delete(n)))).then(() => self.clients.claim())));

let slowUntil = 0; // after one slow answer, stop waiting for the rest
async function fresh(q) {
  const c = await caches.open(FILES), key = q.mode === 'navigate' ? './' : q, had = await c.match(key, { ignoreSearch: true });
  // wait for all of it: with a weak signal, a file can start arriving and never finish
  const got = fetch(q).then(async r => { if (!r.ok) return had || r; const whole = new Response(await r.arrayBuffer(), { headers: r.headers }); c.put(key, whole.clone()).catch(() => {}); return whole; });
  if (!had) return got;
  got.catch(() => {});
  if (Date.now() < slowUntil) return had;
  return Promise.race([got.catch(() => had), new Promise(ok => setTimeout(() => { slowUntil = Date.now() + 20000; ok(had); }, 2500))]);
}
async function photo(q) {
  const c = await caches.open(PHOTOS), had = await c.match(q.url);
  if (had) return had;
  const r = await fetch(q.url, { mode: 'cors', credentials: 'omit' });
  if (r.ok) c.put(q.url, r.clone()).then(async () => { const k = await c.keys(); if (k.length > 120) k.slice(0, k.length - 120).forEach(x => c.delete(x)); }).catch(() => {});
  return r;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) e.respondWith(fresh(e.request));
  else if (u.pathname.startsWith('/storage/v1/object/public/')) e.respondWith(photo(e.request));
});

// ---- the test page's notifications
const said = async m => { for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(m); };
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch { /* show the default text below */ }
  e.waitUntil((async () => {
    await self.registration.showNotification(m.title || 'Penguin test', { body: m.body || 'A notification arrived.', icon: 'icon-192.png', data: { real: true } });
    await (await caches.open('test-log')).put('arrived', new Response(new Date().toISOString()));
    await said({ arrived: true });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const real = e.notification.data?.real;
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open) return self.clients.openWindow('./?tapped=' + (real ? 'real' : 'local'));
    await open.focus().catch(() => {});
    open.postMessage({ tapped: true, real });
  })());
});
