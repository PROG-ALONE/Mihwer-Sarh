/* محور: يعمل بلا إنترنت، ويعرض الإشعارات. VER يتغير مع كل بناء. */
const VER = '__VER__', C = 'mh-' + VER;
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/icon.svg', '/icon-192.png', '/journey-valley-dawn.jpg', '/journey-valley-wide.jpg', '/valley.webp', '/valley-mask.webp', '/*ASSETS*/'].filter(x => !x.includes('*')))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x.startsWith('mh-')).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.endsWith('.mp4')) return;
  if (e.request.mode === 'navigate') { if (u.pathname !== '/') return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const x = r.clone(); caches.open(C).then(c => c.put('/', x)); } return r; }).catch(() => caches.match('/', { ignoreVary: true }))); return; }
  e.respondWith(caches.match(e.request, { ignoreVary: true }).then(r => r || fetch(e.request).then(x => { if (x.ok && /^\/(assets|walk)\//.test(u.pathname)) { const y = x.clone(); caches.open(C).then(c => c.put(e.request, y)); } return x; })));
});
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch { /* */ } e.waitUntil(self.registration.showNotification(d.title || 'محور', { body: d.body || '', tag: d.tag, icon: '/icon-192.png', badge: '/icon-192.png', lang: 'ar', dir: 'auto', data: { url: d.url || '/' } })); });
self.addEventListener('notificationclick', e => { e.notification.close(); const u = new URL(e.notification.data?.url || '/', location.origin).href; e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(w => { const c = w.find(x => new URL(x.url).origin === location.origin); return c ? c.focus().then(x => x.navigate(u)).catch(() => self.clients.openWindow(u)) : self.clients.openWindow(u); })); });
