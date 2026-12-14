import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const SW_PATH = resolve(import.meta.dirname, '../../public/sw.js');
const ORIGIN = 'https://cognify-ai.example';

function loadServiceWorker(fetchImpl: typeof fetch) {
  const listeners = new Map<string, Array<(event: unknown) => void>>();
  const store = new Map<string, Map<string, Response>>();
  const getBucket = (name: string) => {
    let bucket = store.get(name);
    if (!bucket) {
      bucket = new Map();
      store.set(name, bucket);
    }
    return bucket;
  };
  const keyFor = (req: RequestInfo | URL) =>
    typeof req === 'string' ? new URL(req, ORIGIN).href : req instanceof URL ? req.href : req.url;

  const caches = {
    open: vi.fn(async (name: string) => {
      const bucket = getBucket(name);
      return {
        add: vi.fn(async (req: RequestInfo | URL) => {
          const url = keyFor(req);
          const res = await fetchImpl(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          bucket.set(url, res);
        }),
        put: vi.fn(async (req: RequestInfo | URL, res: Response) => {
          bucket.set(keyFor(req), res);
        }),
      };
    }),
    keys: vi.fn(async () => [...store.keys()]),
    delete: vi.fn(async (name: string) => store.delete(name)),
    match: vi.fn(async (req: RequestInfo | URL) => {
      const k = keyFor(req);
      for (const bucket of store.values()) {
        const hit = bucket.get(k);
        if (hit) return hit;
      }
      return undefined;
    }),
  };

  const skipWaiting = vi.fn(async () => undefined);
  const claim = vi.fn(async () => undefined);
  const self = {
    location: new URL(ORIGIN),
    skipWaiting,
    clients: { claim },
    addEventListener: (type: string, handler: (event: unknown) => void) => {
      const list = listeners.get(type) ?? [];
      list.push(handler);
      listeners.set(type, list);
    },
  };

  const context = vm.createContext({
    self,
    caches,
    fetch: fetchImpl,
    URL,
    Request,
    Response,
  });
  vm.runInContext(readFileSync(SW_PATH, 'utf8'), context, { filename: 'public/sw.js' });

  const dispatchInstall = async () => {
    let waitPromise: Promise<unknown> = Promise.resolve();
    for (const h of listeners.get('install') ?? []) {
      h({ waitUntil: (p: Promise<unknown>) => (waitPromise = p) });
    }
    await waitPromise;
  };

  const dispatchActivate = async () => {
    let waitPromise: Promise<unknown> = Promise.resolve();
    for (const h of listeners.get('activate') ?? []) {
      h({ waitUntil: (p: Promise<unknown>) => (waitPromise = p) });
    }
    await waitPromise;
  };

  const dispatchFetch = async (request: Request): Promise<Response | undefined> => {
    let responded: Promise<Response> | undefined;
    for (const h of listeners.get('fetch') ?? []) {
      h({ request, respondWith: (p: Promise<Response>) => (responded = p) });
    }
    return responded ? await responded : undefined;
  };

  return { store, caches, skipWaiting, claim, dispatchInstall, dispatchActivate, dispatchFetch };
}

function makeNavRequest(path: string): Request {
  const req = new Request(`${ORIGIN}${path}`);
  Object.defineProperty(req, 'mode', { value: 'navigate' });
  return req;
}

describe('public/sw.js runtime integration', () => {
  it('precaches offline shell on install and deletes stale Cognify caches on activate', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      return new Response(`body:${url}`, { status: 200 });
    });
    const sw = loadServiceWorker(fetchMock as unknown as typeof fetch);
    sw.store.set('cognify-ai-shell-v0', new Map([['old', new Response('old')]]));
    sw.store.set('unrelated-cache', new Map([['keep', new Response('keep')]]));

    await sw.dispatchInstall();
    expect(sw.skipWaiting).toHaveBeenCalledTimes(1);
    const current = sw.store.get('cognify-ai-shell-v2');
    expect(current?.has(`${ORIGIN}/offline.html`)).toBe(true);
    expect(current?.has(`${ORIGIN}/manifest.webmanifest`)).toBe(true);
    expect(current?.has(`${ORIGIN}/icons/icon-192.png`)).toBe(true);
    expect(current?.has(`${ORIGIN}/icons/icon-512.png`)).toBe(true);

    await sw.dispatchActivate();
    expect(sw.claim).toHaveBeenCalledTimes(1);
    expect(sw.store.has('cognify-ai-shell-v0')).toBe(false);
    expect(sw.store.has('cognify-ai-shell-v2')).toBe(true);
    expect(sw.store.has('unrelated-cache')).toBe(true);
  });

  it('bypasses API, auth, SSE, non-GET, cross-origin, and sw.js requests', async () => {
    const fetchMock = vi.fn(async () => new Response('ok', { status: 200 }));
    const sw = loadServiceWorker(fetchMock as unknown as typeof fetch);

    expect(await sw.dispatchFetch(new Request(`${ORIGIN}/api/health`))).toBeUndefined();
    expect(await sw.dispatchFetch(new Request(`${ORIGIN}/auth/callback?code=1`))).toBeUndefined();
    expect(await sw.dispatchFetch(new Request(`${ORIGIN}/sw.js`))).toBeUndefined();
    expect(
      await sw.dispatchFetch(
        new Request(`${ORIGIN}/stream`, { headers: { accept: 'text/event-stream' } }),
      ),
    ).toBeUndefined();
    expect(
      await sw.dispatchFetch(new Request(`${ORIGIN}/workspace`, { method: 'POST' })),
    ).toBeUndefined();
    expect(await sw.dispatchFetch(new Request('https://other.example/icons/icon-192.png'))).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses network-first for navigations without caching HTML and falls back to /offline', async () => {
    let online = true;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/offline.html')) return new Response('OFFLINE_SHELL', { status: 200 });
      if (!online) throw new Error('network down');
      return new Response('LIVE_WORKSPACE', { status: 200 });
    });
    const sw = loadServiceWorker(fetchMock as unknown as typeof fetch);
    await sw.dispatchInstall();

    const live = await sw.dispatchFetch(makeNavRequest('/workspace'));
    expect(await live?.text()).toBe('LIVE_WORKSPACE');
    expect(sw.store.get('cognify-ai-shell-v2')?.has(`${ORIGIN}/workspace`)).toBe(false);

    online = false;
    const fallback = await sw.dispatchFetch(makeNavRequest('/workspace'));
    expect(await fallback?.text()).toBe('OFFLINE_SHELL');
  });

  it('serves static assets cache-first and populates cache on miss', async () => {
    const fetchMock = vi.fn(async () => {
      const res = new Response('JS_CHUNK', { status: 200 });
      Object.defineProperty(res, 'type', { value: 'basic' });
      return res;
    });
    const sw = loadServiceWorker(fetchMock as unknown as typeof fetch);

    const first = await sw.dispatchFetch(new Request(`${ORIGIN}/_next/static/chunks/app.js`));
    expect(await first?.text()).toBe('JS_CHUNK');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await sw.dispatchFetch(new Request(`${ORIGIN}/_next/static/chunks/app.js`));
    expect(await second?.text()).toBe('JS_CHUNK');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
