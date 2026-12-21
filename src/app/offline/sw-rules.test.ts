/** Step 9.7: the worker's own rules, run from scripts/sw with fake caches: all or nothing, the same response object back, the way back. */
import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const source = (name: string): string => readFileSync(join(process.cwd(), 'scripts/sw', name), 'utf8');
const ORIGIN = 'https://app.test';
const sha = (text: string): string => createHash('sha256').update(text).digest('hex');

interface FakeResponse {
  readonly ok: boolean;
  readonly body: string;
  readonly headers: Readonly<Record<string, string>>;
  json(): Promise<unknown>;
  arrayBuffer(): Promise<ArrayBuffer>;
}
const response = (body: string, ok = true, headers: Record<string, string> = {}): FakeResponse => ({
  ok,
  body,
  headers,
  json: async () => JSON.parse(body) as unknown,
  arrayBuffer: async () => new TextEncoder().encode(body).buffer as ArrayBuffer,
});

function load(file: string, server: Record<string, FakeResponse>, held: string[] = []) {
  const stores = new Map<string, Map<string, FakeResponse>>(held.map((name) => [name, new Map()]));
  const listeners = new Map<string, (event: unknown) => void>();
  const done: string[] = [];
  const urlOf = (key: string | { url: string }): string => (typeof key === 'string' ? key : key.url.replace(ORIGIN, ''));
  const fetchFake = async (key: string | { url: string }): Promise<FakeResponse> => server[urlOf(key)] ?? response('missing', false);
  const caches = {
    open: async (name: string) => {
      const store = stores.get(name) ?? new Map<string, FakeResponse>();
      stores.set(name, store);
      return {
        addAll: async (requests: { url: string }[]) => {
          const got = await Promise.all(requests.map(fetchFake));
          if (got.some((one) => !one.ok)) throw new Error('one file failed');
          requests.forEach((request, i) => store.set(urlOf(request), got[i] as FakeResponse));
        },
        match: async (key: string | { url: string }) => store.get(urlOf(key)),
        put: async (key: string, value: FakeResponse) => void store.set(key, value),
        delete: async (key: string) => store.delete(key),
      };
    },
    match: async (key: { url: string }) => [...stores.values()].map((store) => store.get(urlOf(key))).find((one) => one !== undefined),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
    skipWaiting: () => done.push('skipWaiting'),
    clients: { claim: async () => done.push('claim'), matchAll: async () => [{ url: `${ORIGIN}/`, navigate: async () => done.push('navigate') }] },
    registration: { installing: null as unknown, unregister: async () => done.push('unregister') },
  };
  class FakeRequest {
    constructor(readonly url: string) {}
  }
  class FakeNewResponse {
    constructor(readonly body: string) {}
  }
  runInNewContext(source(file).replace('__VERSION__', 'v1'), { self, caches, Response: FakeNewResponse, fetch: fetchFake, Request: FakeRequest, URL, crypto: webcrypto, Uint8Array, Promise, Error });
  const fire = async (type: string, data: Record<string, unknown> = {}): Promise<unknown> => {
    let waited: Promise<unknown> | undefined;
    listeners.get(type)?.({ ...data, waitUntil: (p: Promise<unknown>) => (waited = p), respondWith: (p: Promise<unknown>) => (waited = p) });
    return waited;
  };
  return { stores, done, fire, self };
}

const PAGE = '<html>v1</html>';
const site = (over: Record<string, FakeResponse> = {}): Record<string, FakeResponse> => ({
  '/precache.json': response(JSON.stringify({ version: 'v1', index: sha(PAGE), files: ['/', '/assets/a.js'] })),
  '/': response(PAGE),
  '/assets/a.js': response('a', true, { 'content-security-policy': "script-src 'unsafe-eval'" }),
  ...over,
});
const get = (path: string, mode = 'cors', method = 'GET') => ({ request: { url: `${ORIGIN}${path}`, mode, method } });

describe('sw.js', () => {
  it('installs every listed file under its version', async () => {
    const sw = load('sw.js', site());
    await sw.fire('install');
    expect([...(sw.stores.get('orn-v1')?.keys() ?? [])]).toEqual(['/', '/assets/a.js']);
    expect([...sw.stores.keys()]).toEqual(['orn-v1']);
    expect(sw.done).not.toContain('skipWaiting');
  });

  it.each([
    ['one file is missing', { '/assets/a.js': response('', false) }],
    ['the list is of another build', { '/precache.json': response(JSON.stringify({ version: 'v2', index: sha(PAGE), files: ['/'] })) }],
    ['the page is of another build', { '/': response('<html>v2</html>') }],
    ['there is no list', { '/precache.json': response('', false) }],
  ])('keeps nothing when %s', async (_name, over) => {
    const sw = load('sw.js', site(over));
    await expect(sw.fire('install')).rejects.toThrow();
    expect(sw.stores.has('orn-v1')).toBe(false);
  });

  it('takes over only when told; keeps the version before, drops older ones, leaves what is not its own', async () => {
    const sw = load('sw.js', site(), ['orn-older', 'orn-old', 'other']);
    sw.stores.get('orn-old')?.set('/__active__', response(''));
    sw.stores.get('orn-old')?.set('/assets/old.js', response('old'));
    sw.stores.get('orn-old')?.set('/', response('old page'));
    await sw.fire('install');
    await sw.fire('message', { data: 'something else' });
    expect(sw.done).toEqual([]);
    await sw.fire('message', { data: 'skip-waiting' });
    await sw.fire('activate');
    expect(sw.done).toEqual(['skipWaiting', 'claim']);
    expect([...sw.stores.keys()].sort()).toEqual(['orn-old', 'orn-v1', 'other']);
    // a tab of the version before still gets its own files; the page itself is always the new one
    expect((await sw.fire('fetch', get('/assets/old.js'))) as FakeResponse).toHaveProperty('body', 'old');
    expect((await sw.fire('fetch', get('/', 'navigate'))) as FakeResponse).toHaveProperty('body', PAGE);
    expect(sw.stores.get('orn-v1')?.has('/__active__')).toBe(true);
    expect(sw.stores.get('orn-old')?.has('/__active__')).toBe(false);
  });

  it('leaves an unmarked cache alone while another install is under way', async () => {
    const sw = load('sw.js', site(), ['orn-coming']);
    await sw.fire('install');
    sw.self.registration.installing = {};
    await sw.fire('activate');
    expect([...sw.stores.keys()].sort()).toEqual(['orn-coming', 'orn-v1']);
  });

  it('answers with the very response it holds, headers and all; the page for a navigation; the rest from the network', async () => {
    const server = site({ '/live': response('net') });
    const sw = load('sw.js', server);
    await sw.fire('install');
    expect(await sw.fire('fetch', get('/assets/a.js'))).toBe(server['/assets/a.js']);
    expect(await sw.fire('fetch', get('/?x=1', 'navigate'))).toBe(server['/']);
    expect(await sw.fire('fetch', get('/live'))).toBe(server['/live']);
    expect(await sw.fire('fetch', get('/other-page', 'navigate'))).toBeUndefined();
    expect(await sw.fire('fetch', get('/assets/a.js', 'cors', 'POST'))).toBeUndefined();
    expect(await sw.fire('fetch', { request: { url: 'https://elsewhere.test/x', mode: 'cors', method: 'GET' } })).toBeUndefined();
  });

  it('is at most 4 kB', () => {
    expect(source('sw.js').length).toBeLessThanOrEqual(4096);
  });
});

describe('kill.js', () => {
  it('takes over at once, deletes the app caches, unregisters and reloads the pages', async () => {
    const sw = load('kill.js', {}, ['orn-old', 'other']);
    await sw.fire('install');
    await sw.fire('activate');
    expect(sw.done).toEqual(['skipWaiting', 'claim', 'unregister', 'navigate']);
    expect([...sw.stores.keys()]).toEqual(['other']);
  });

  it('reloads nothing when there was no cache, so a page that registers again is not reloaded for ever', async () => {
    const sw = load('kill.js', {}, ['other']);
    await sw.fire('install');
    await sw.fire('activate');
    expect(sw.done).toEqual(['skipWaiting', 'claim', 'unregister']);
  });
});
