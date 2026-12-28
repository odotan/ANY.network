// ANY OS moved from here to /os/. A browser that kept the old page forgets it with this; what somebody made is kept elsewhere, and stays.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('any-os-') && (await (await caches.open(k)).keys()).some(r => r.url.startsWith(self.registration.scope))) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) if (c.url.startsWith(self.registration.scope)) c.navigate(c.url).catch(() => {});
})()));
