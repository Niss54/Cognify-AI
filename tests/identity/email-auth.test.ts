import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  callNeonAuth,
  clearEmailAuthCookies,
  readAccountEmailCookie,
  readUpstreamNeonCookie,
  signAccountEmailCookie,
} from '@/lib/server/identity/host/neon-auth-client';
import { POST as postEmailAuth } from '@/app/api/auth/email/route';
import { GET as getSession } from '@/app/api/auth/session/route';

const ORIGIN = 'https://cognify-ai-production.up.railway.app';
const NEON_BASE = 'https://auth.example.neon.tech/neondb/auth';
const SECRET = 'test-signing-secret-with-plenty-of-entropy-12345';
const FAKE_JWT = 'eyJhbGciOiJFZERTQSJ9.eyJzdWIiOiJ1c2VyXzEifQ.c2lnbmF0dXJl';

describe('neon-auth-client helpers', () => {
  it('signs and verifies cognify_auth_email cookie and rejects tampered tokens', async () => {
    const env = { COGNIFY_AI_SECRET_KEY: SECRET };
    const spec = await signAccountEmailCookie('learner@example.com', ORIGIN, env);
    expect(spec).not.toBeNull();
    expect(spec?.httpOnly).toBe(true);
    expect(spec?.sameSite).toBe('lax');
    expect(spec?.secure).toBe(true);

    const header = `${spec!.name}=${spec!.value}`;
    expect(await readAccountEmailCookie(header, env)).toBe('learner@example.com');
    expect(await readAccountEmailCookie(header, { COGNIFY_AI_SECRET_KEY: 'different-secret-value-12345' })).toBeNull();
    expect(await readAccountEmailCookie(`${spec!.name}=${spec!.value}x`, env)).toBeNull();
    expect(await readAccountEmailCookie(null, env)).toBeNull();
    expect(await signAccountEmailCookie('a@b.com', ORIGIN, { COGNIFY_AI_SECRET_KEY: 'short' })).toBeNull();
  });

  it('clears all email auth cookies with maxAge 0', () => {
    const cleared = clearEmailAuthCookies(ORIGIN);
    expect(cleared.map((c) => c.name)).toEqual([
      '__Secure-neon-auth.session_token',
      'neon-auth.session_token',
      'cognify_auth_email',
      'cognify_neon_upstream',
    ]);
    for (const c of cleared) {
      expect(c.maxAge).toBe(0);
      expect(c.httpOnly).toBe(true);
      expect(c.value).toBe('');
    }
  });

  it('returns 503 when NEON_AUTH_BASE_URL is not configured', async () => {
    const res = await callNeonAuth('/sign-in/email', {
      origin: ORIGIN,
      env: {},
      body: { email: 'a@example.com', password: 'password123' },
    });
    expect(res.ok).toBe(false);
    expect(res.status).toBe(503);
  });

  it('exchanges opaque Better Auth cookie for 3-part JWT and skips empty deletion cookies', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/sign-in/email')) {
        const headers = new Headers();
        headers.append(
          'set-cookie',
          '__Secure-better-auth.session_token=opaque.sig; Path=/; HttpOnly; Secure',
        );
        headers.append('set-cookie', 'stale_cookie=; Max-Age=0; Path=/');
        return new Response(
          JSON.stringify({ user: { email: 'learner@example.com' } }),
          { status: 200, headers },
        );
      }
      if (url.endsWith('/token')) {
        return new Response(JSON.stringify({ token: FAKE_JWT }), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    });

    const res = await callNeonAuth('/sign-in/email', {
      origin: ORIGIN,
      body: { email: 'learner@example.com', password: 'password123' },
      env: { NEON_AUTH_BASE_URL: NEON_BASE, COGNIFY_AI_SECRET_KEY: SECRET },
      fetchImpl: fetchMock as unknown as typeof fetch,
      mintSessionCookies: true,
    });
    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const jwtCookie = res.cookiesToSet.find((c) => c.name === '__Secure-neon-auth.session_token');
    expect(jwtCookie?.value).toBe(FAKE_JWT);
    const upstream = res.cookiesToSet.find((c) => c.name === 'cognify_neon_upstream');
    expect(upstream?.value).toBe('__Secure-better-auth.session_token=opaque.sig');
    expect(upstream?.value).not.toContain('stale_cookie');
    expect(readUpstreamNeonCookie(`cognify_neon_upstream=${upstream!.value}`)).toBe(
      '__Secure-better-auth.session_token=opaque.sig',
    );
    const emailCookie = res.cookiesToSet.find((c) => c.name === 'cognify_auth_email');
    expect(emailCookie).toBeDefined();
  });

  it('handles upstream error responses and network failures cleanly', async () => {
    const fetchErr = vi.fn(
      async () => new Response(JSON.stringify({ message: 'Invalid credentials' }), { status: 401 }),
    );
    const errRes = await callNeonAuth('/sign-in/email', {
      origin: ORIGIN,
      body: { email: 'a@example.com', password: 'wrong' },
      env: { NEON_AUTH_BASE_URL: NEON_BASE },
      fetchImpl: fetchErr as unknown as typeof fetch,
    });
    expect(errRes).toMatchObject({ ok: false, status: 401, error: 'Invalid credentials' });

    const fetchDown = vi.fn(async () => {
      throw new Error('ECONNREFUSED');
    });
    const downRes = await callNeonAuth('/sign-in/email', {
      origin: ORIGIN,
      body: { email: 'a@example.com', password: 'wrong' },
      env: { NEON_AUTH_BASE_URL: NEON_BASE },
      fetchImpl: fetchDown as unknown as typeof fetch,
    });
    expect(downRes).toMatchObject({ ok: false, status: 502 });
  });
});

describe('/api/auth/email and /api/auth/session routes', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.COGNIFY_PUBLIC_URL = ORIGIN;
    process.env.NEON_AUTH_BASE_URL = NEON_BASE;
    process.env.COGNIFY_AI_SECRET_KEY = SECRET;
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function post(body: unknown, originHeader?: string) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (originHeader !== undefined) headers.Origin = originHeader;
    return new NextRequest(`${ORIGIN}/api/auth/email`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  }

  it('rejects missing or cross-origin POST requests with 403', async () => {
    expect((await postEmailAuth(post({ action: 'signout' }, undefined))).status).toBe(403);
    expect((await postEmailAuth(post({ action: 'signout' }, 'https://evil.example'))).status).toBe(
      403,
    );
  });

  it('validates input payloads and returns 503 when Neon Auth is unconfigured', async () => {
    expect(
      (
        await postEmailAuth(
          post({ action: 'signup', name: 'Aarav', email: 'a@example.com', password: 'short' }, ORIGIN),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await postEmailAuth(
          post({ action: 'verify-otp', email: 'a@example.com', otp: 'abc' }, ORIGIN),
        )
      ).status,
    ).toBe(400);

    delete process.env.NEON_AUTH_BASE_URL;
    expect((await postEmailAuth(post({ action: 'signout' }, ORIGIN))).status).toBe(503);
  });

  it('returns neutral message on forgot-password and sets HttpOnly cookies on signup', async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/forget-password')) {
        return new Response(JSON.stringify({ message: 'User not found' }), { status: 404 });
      }
      if (url.endsWith('/sign-up/email')) {
        return new Response(
          JSON.stringify({ user: { email: 'new@example.com' }, token: FAKE_JWT }),
          { status: 200 },
        );
      }
      return new Response('ok', { status: 200 });
    }) as unknown as typeof fetch;

    const forgotRes = await postEmailAuth(
      post({ action: 'forgot-password', email: 'missing@example.com' }, ORIGIN),
    );
    expect(forgotRes.status).toBe(200);
    expect(await forgotRes.json()).toEqual({
      ok: true,
      message: 'If an account matches that email, a reset link has been sent.',
    });

    const signupRes = await postEmailAuth(
      post(
        {
          action: 'signup',
          name: 'Aarav',
          email: 'new@example.com',
          password: 'strong-password-123',
        },
        ORIGIN,
      ),
    );
    expect(signupRes.status).toBe(200);
    const setCookies = signupRes.headers.getSetCookie();
    expect(setCookies.some((c) => c.startsWith('__Secure-neon-auth.session_token='))).toBe(true);
    expect(setCookies.some((c) => c.startsWith('cognify_auth_email='))).toBe(true);
    for (const c of setCookies) {
      expect(c).toMatch(/HttpOnly/i);
      expect(c).toMatch(/SameSite=lax/i);
      expect(c).toMatch(/Secure/i);
    }
  });

  it('clears cookies on signout even when upstream fails', async () => {
    globalThis.fetch = vi.fn(async () => new Response('boom', { status: 500 })) as unknown as typeof fetch;
    const res = await postEmailAuth(post({ action: 'signout' }, ORIGIN));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const cleared = res.headers.getSetCookie();
    expect(cleared.some((c) => c.startsWith('cognify_auth_email=;') || c.startsWith('cognify_auth_email='))).toBe(true);
    expect(cleared.every((c) => c.includes('Max-Age=0'))).toBe(true);
  });

  it('/api/auth/session handles half-configured Google env safely and leaks no secrets', async () => {
    process.env.GOOGLE_CLIENT_ID = 'partial-id-only';
    process.env.OWNER_SINGLE_USER = 'true';
    const res = await getSession(new NextRequest(`${ORIGIN}/api/auth/session`));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({
      googleEnabled: false,
      googleLoginUrl: null,
      githubEnabled: false,
      githubLoginUrl: null,
      judgeEnabled: false,
      emailAuthEnabled: true,
      resendEnabled: false,
      authenticated: false,
      provider: null,
      email: null,
      name: null,
      avatarUrl: null,
      ownerId: null,
    });
    expect(JSON.stringify(json)).not.toContain(SECRET);
    expect(JSON.stringify(json)).not.toContain('partial-id-only');
  });
});
