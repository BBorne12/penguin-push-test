// Shows a notification when one arrives, and opens the right penguin when it's tapped.
const LOG = 'push-log';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch { /* show the default text below */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(m.title || 'Penguin test', {
      body: m.body || 'A notification arrived.',
      icon: 'icon-192.png',
      data: { url: m.url || './' }
    }),
    remember({ title: m.title || '(no text)', at: new Date().toISOString() })
  ]));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open) return self.clients.openWindow(url);
    await open.focus();
    open.postMessage({ open: url });
  })());
});

async function remember(entry) {
  const cache = await caches.open(LOG);
  const old = await cache.match('log');
  const list = old ? await old.json() : [];
  await cache.put('log', new Response(JSON.stringify([entry, ...list].slice(0, 10))));
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ arrived: entry });
}
