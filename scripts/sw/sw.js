// The Study site's service worker (step 9.7, docs/reviews/step-9-7-design.md). Built into sw.js with the build's version; the list of
// files is precache.json. It returns cached responses AS THEY ARE: each keeps its own headers (the chem worker its own policy, ADR-035).
const VERSION = '__VERSION__';
const PREFIX = 'orn-';
const NAME = PREFIX + VERSION;

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

// All or nothing: a partial install must never be called offline.
async function install() {
  const answer = await fetch('/precache.json', { cache: 'no-store' });
  if (!answer.ok) throw new Error('no file list');
  const list = await answer.json();
  if (list.version !== VERSION) throw new Error('the file list is of another build');
  try {
    const cache = await caches.open(NAME);
    await cache.addAll(list.files.map((url) => new Request(url, { cache: 'no-cache' })));
    const page = await cache.match('/', { ignoreVary: true });
    const got = hex(await crypto.subtle.digest('SHA-256', await page.arrayBuffer()));
    if (got !== list.index) throw new Error('the page is of another build');
  } catch (error) {
    await caches.delete(NAME);
    throw error;
  }
}

// Marks the cache of the version that was at work, so the next one can keep it.
const ACTIVE = '/__active__';

// The version before stays: a tab still open on it needs its files, which the server no longer has. Anything older goes. A cache without
// the mark may be an install under way, so it is left alone while there is one.
async function activate() {
  const names = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== NAME);
  for (const name of names) {
    const old = await caches.open(name);
    if (await old.match(ACTIVE)) await old.delete(ACTIVE);
    else if (!self.registration.installing) await caches.delete(name);
  }
  await (await caches.open(NAME)).put(ACTIVE, new Response(''));
  await self.clients.claim();
}

async function respond(key, request) {
  const cache = await caches.open(NAME);
  const held = await cache.match(key, { ignoreVary: true });
  if (held) return held;
  // hashed files only: an older tab asking for a file of its own version
  const older = new URL(request.url).pathname.startsWith('/assets/') && (await caches.match(request, { ignoreVary: true }));
  return older || fetch(request);
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
// Only the Reload button sends this: a new version never takes over by itself.
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    if (url.pathname === '/' || url.pathname === '/index.html') event.respondWith(respond('/', request));
    return;
  }
  event.respondWith(respond(request, request));
});
