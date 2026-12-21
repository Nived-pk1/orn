// The way back (step 9.7, docs/RELEASE.md): built as sw.js with ORN_SW=kill. It takes over at once, deletes the caches of the app,
// unregisters and reloads the open pages from the network.
// build __VERSION__

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      const mine = names.filter((name) => name.startsWith('orn-'));
      await Promise.all(mine.map((name) => caches.delete(name)));
      await self.clients.claim();
      const pages = await self.clients.matchAll({ type: 'window' });
      await self.registration.unregister();
      // only pages that were served from a cache are reloaded: without this a page that registers again would be reloaded for ever
      if (mine.length > 0) for (const page of pages) page.navigate(page.url).catch(() => undefined);
    })(),
  ),
);
