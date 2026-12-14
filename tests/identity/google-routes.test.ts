import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/auth/google/route';
import { GET as callback } from '@/app/api/auth/google/callback/route';

const origin = 'https://classroom.example';
const start = origin + '/api/auth/google';
beforeEach(() => {
  vi.stubEnv('GOOGLE_CLIENT_ID', 'fake.apps.googleusercontent.com');
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'placeholder');
  vi.stubEnv('GOOGLE_SESSION_SECRET', 'a'.repeat(64));
  vi.stubEnv('COGNIFY_PUBLIC_URL', origin);
  vi.stubEnv('OWNER_SINGLE_USER', 'false');
  vi.stubEnv('PERSISTENCE_SHARED_OWNER_ID', '');
});
afterEach(() => vi.unstubAllEnvs());

it('keeps the flow cookie private and does not reflect a malicious return URL', async () => {
  const result = await GET(new NextRequest(start + '?returnTo=https://invalid.example'));
  const target = new URL(result.headers.get('location')!);
  expect(target.origin).toBe('https://accounts.google.com');
  expect(target.searchParams.get('redirect_uri')).toBe(start + '/callback');
  const cookie = result.cookies.get('__Host-cognify_google_flow')!;
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/' });
  const failed = await callback(new NextRequest(start + '/callback?error=access_denied', {
    headers: { cookie: cookie.name + '=' + cookie.value },
  }));
  expect(failed.headers.get('location')).toBe(origin + '/?signin=failed');
  expect(failed.cookies.get(cookie.name)?.maxAge).toBe(0);
});
it('refuses cross-origin logout and expires both cookies for local logout', async () => {
  const req = (from: string) => new NextRequest(start, { method: 'POST', headers: { origin: from } });
  expect((await POST(req('https://invalid.example'))).status).toBe(403);
  const response = await POST(req(origin));
  expect(response.status).toBe(303);
  expect(response.cookies.getAll().map(c => c.maxAge)).toEqual([0,0]);
});
it('does not publish credentials and stays disabled until configured', async () => {
  const status = () => GET(new NextRequest(start + '?session=1'));
  const enabled = await status();
  expect(enabled.headers.get('cache-control')).toContain('no-store');
  expect(await enabled.json()).toEqual({enabled:true, email:null, loginUrl:start});
  vi.stubEnv('GOOGLE_CLIENT_ID','');
  vi.stubEnv('GOOGLE_CLIENT_SECRET','');
  expect((await GET(new NextRequest(start))).status).toBe(503);
  expect(await (await status()).json()).toEqual({enabled:false, email:null, loginUrl:null});
});
