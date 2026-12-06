// Socialp Office service worker: shows web push notices and opens the right panel page on click.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Socialp Office', {
    body: d.body || '',
    tag: d.tag || undefined,
    icon: '/assets/icon-192.png',
    badge: '/assets/icon-192.png',
    data: { url: d.url || '/' },
    ...(d.ring ? { requireInteraction: true, renotify: true, vibrate: [500, 250, 500, 250, 500, 250, 500], actions: [{ action: 'open', title: 'Aç' }] } : {}),
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if ('focus' in c) { await c.focus(); c.postMessage({ type: 'nav', url }); return; }
    }
    await self.clients.openWindow(url);
  })());
});
