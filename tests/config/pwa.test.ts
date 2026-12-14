import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '@/app/manifest';

const repoRoot = resolve(import.meta.dirname, '../..');

describe('PWA configuration', () => {
  it('exposes a valid web app manifest with existing PNG icons and shortcuts', () => {
    const data = manifest();
    expect(data.name).toBe('Cognify AI');
    expect(data.short_name).toBe('Cognify AI');
    expect(data.start_url).toBe('/');
    expect(data.scope).toBe('/');
    expect(data.display).toBe('standalone');
    expect(data.icons?.length).toBeGreaterThanOrEqual(3);

    for (const icon of data.icons ?? []) {
      const diskPath = resolve(repoRoot, 'public', icon.src.replace(/^\//, ''));
      expect(existsSync(diskPath), `missing icon ${diskPath}`).toBe(true);
    }

    const maskable = data.icons?.find((icon) => icon.purpose === 'maskable');
    expect(maskable).toBeDefined();
    expect(data.shortcuts?.map((shortcut) => shortcut.url)).toEqual([
      '/workspace',
      '/',
      '/?motion=compare',
      '/?fractions=compare',
    ]);
  });

  it('keeps the service worker safe (no API, auth, or SSE caching)', () => {
    const swPath = resolve(repoRoot, 'public/sw.js');
    expect(existsSync(swPath)).toBe(true);
    const sw = readFileSync(swPath, 'utf8');

    expect(sw).toContain("url.pathname.startsWith('/api/')");
    expect(sw).toContain("url.pathname.startsWith('/auth/')");
    expect(sw).toContain("accept.includes('text/event-stream')");
    expect(sw).toContain("const OFFLINE_URL = '/offline.html'");
    expect(readFileSync(resolve(repoRoot, 'public/offline.html'), 'utf8')).toContain('You are offline');
    expect(sw).toContain("request.mode === 'navigate'");
    expect(sw).toContain('caches.match(OFFLINE_URL)');
  });
});
