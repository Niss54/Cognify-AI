import { randomBytes, scryptSync } from 'node:crypto';
import { loadJudgeAccess } from '@/lib/server/identity/host/judge-store';
vi.mock('@/lib/server/identity/host/judge-store', () => ({ loadJudgeAccess: vi.fn() }));
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  beginGitHub,
  finishGitHub,
  githubAuthMethod,
  githubConfig,
  readGitHubSession,
} from '@/lib/server/identity/host/github';
import {
  isJudgeDemoEmail,
  judgeAuthMethod,
  judgeConfig,
  readJudgeSession,
  signJudgeSession,
  verifyJudgeDemoCredentials,
} from '@/lib/server/identity/host/judge';
import { sanitizeRelativeRedirect } from '@/lib/server/safe-redirect';
import {
  issueLinearAuthChallenge,
  verifyLinearAuthChallenge,
} from '@/lib/server/security-challenge';
import { GET as getGitHub, POST as postGitHub } from '@/app/api/auth/github/route';
import { GET as callbackGitHub } from '@/app/api/auth/github/callback/route';
import { POST as postEmailAuth } from '@/app/api/auth/email/route';
import { GET as getSession } from '@/app/api/auth/session/route';

const ORIGIN = 'https://cognifier.in';
const SECRET = randomBytes(32).toString('hex');

describe('GitHub OAuth host identity', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.GITHUB_CLIENT_ID = 'gh_client_123';
    process.env.GITHUB_CLIENT_SECRET = 'gh_secret_456';
    process.env.GITHUB_SESSION_SECRET = SECRET;
    process.env.COGNIFY_PUBLIC_URL = ORIGIN;
    process.env.OWNER_SINGLE_USER = 'false';
    delete process.env.PERSISTENCE_SHARED_OWNER_ID;
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('builds GitHub OAuth authorize URL and requires verified email on callback', async () => {
    const cfg = githubConfig()!;
    expect(cfg.redirect).toBe(`${ORIGIN}/api/auth/github/callback`);

    const begin = await beginGitHub(cfg);
    expect(begin.url.origin).toBe('https://github.com');
    expect(begin.url.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/api/auth/github/callback`);
    const state = begin.url.searchParams.get('state')!;

    const unverifiedFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/access_token')) {
        return new Response(JSON.stringify({ access_token: 'gho_123' }), { status: 200 });
      }
      if (url.endsWith('/user')) {
        return new Response(JSON.stringify({ id: 98765, login: 'octo' }), { status: 200 });
      }
      return new Response(
        JSON.stringify([{ email: 'octo@example.com', primary: true, verified: false }]),
        {
          status: 200,
        },
      );
    });

    await expect(
      finishGitHub(
        cfg,
        new URLSearchParams({ code: 'abc', state }),
        begin.token,
        unverifiedFetch as unknown as typeof fetch,
      ),
    ).rejects.toThrow(/Unverified GitHub/i);

    const verifiedFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/access_token')) {
        return new Response(JSON.stringify({ access_token: 'gho_123' }), { status: 200 });
      }
      if (url.endsWith('/user')) {
        return new Response(
          JSON.stringify({
            id: 98765,
            name: 'Octo',
            avatar_url: 'https://avatars.githubusercontent.com/u/98765',
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify([{ email: 'Octo@Example.com', primary: true, verified: true }]),
        { status: 200 },
      );
    });

    const finished = await finishGitHub(
      cfg,
      new URLSearchParams({ code: 'abc', state }),
      begin.token,
      verifiedFetch as unknown as typeof fetch,
    );
    expect(finished.email).toBe('octo@example.com');
    const parsed = await readGitHubSession(cfg, finished.token);
    expect(parsed?.ownerId).toMatch(/^github_[\w-]{43}$/);
    expect(parsed?.email).toBe('octo@example.com');

    const method = githubAuthMethod(cfg);
    const authRes = await method.authenticate({
      headers: new Headers({ cookie: `${cfg.cookie}=${finished.token}` }),
    });
    expect(authRes.status).toBe('authenticated');
    if (authRes.status === 'authenticated') {
      expect(authRes.principal.ownerId).toBe(parsed?.ownerId);
      expect(authRes.principal.channel).toBe('github');
    }
  });

  it('rejects cross-origin POST signout and handles GET /api/auth/github session checks', async () => {
    const startRes = await getGitHub(new NextRequest(`${ORIGIN}/api/auth/github`));
    expect(startRes.status).toBe(303);
    expect(startRes.cookies.get('__Host-cognify_github_flow')).toBeDefined();

    const badPost = await postGitHub(
      new NextRequest(`${ORIGIN}/api/auth/github`, {
        method: 'POST',
        headers: { origin: 'https://evil.example' },
      }),
    );
    expect(badPost.status).toBe(403);

    const failedCb = await callbackGitHub(
      new NextRequest(`${ORIGIN}/api/auth/github/callback?error=access_denied`),
    );
    expect(failedCb.headers.get('location')).toBe(`${ORIGIN}/?signin=failed`);
  });
});

describe('Hackathon Judge Demo, redirect guard, and math challenge security', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.COGNIFY_PUBLIC_URL = ORIGIN;
    process.env.COGNIFY_AI_SECRET_KEY = SECRET;
    process.env.OWNER_SINGLE_USER = 'false';
    delete process.env.PERSISTENCE_SHARED_OWNER_ID;
    delete process.env.NEON_AUTH_BASE_URL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  function rotate() {
    const email = randomBytes(10).toString('hex') + '@example.invalid';
    const password = randomBytes(32).toString('base64url');
    const salt = randomBytes(16);
    const verifier = scryptSync(password, salt, 32).toString('hex');
    vi.mocked(loadJudgeAccess).mockResolvedValue({ email, salt: salt.toString('hex'), verifier });
    return { email, password };
  }

  it('disables the demo without a private record or with a malformed verifier', async () => {
    vi.mocked(loadJudgeAccess).mockResolvedValue(null);
    expect(await judgeConfig()).toBeNull();
    vi.mocked(loadJudgeAccess).mockResolvedValue({
      email: 'test@example.invalid',
      salt: '',
      verifier: '',
    });
    expect(await judgeConfig()).toBeNull();
  });

  it('invalidates tokens and cached auth methods after rotation', async () => {
    const previous = rotate();
    const old = (await judgeConfig())!;
    const method = judgeAuthMethod(old);
    const token = await signJudgeSession(old);
    const headers = new Headers({ cookie: old.cookie + '=' + token });
    const current = rotate();
    const fresh = (await judgeConfig())!;
    expect(await readJudgeSession(fresh, token)).toBeNull();
    expect((await method.authenticate({ headers })).status).toBe('invalid');
    expect(await verifyJudgeDemoCredentials(current.email, previous.password, fresh)).toBe(false);
    expect(await verifyJudgeDemoCredentials(previous.email, current.password, fresh)).toBe(false);
  });

  it('authenticates only the private demo login without Neon Auth', async () => {
    const { email, password } = rotate();
    const cfg = (await judgeConfig())!;
    expect(isJudgeDemoEmail(email, cfg)).toBe(true);
    expect(isJudgeDemoEmail('student@example.com', cfg)).toBe(false);
    expect(await verifyJudgeDemoCredentials(email, password, cfg)).toBe(true);
    expect(await verifyJudgeDemoCredentials(email, 'wrong-pass', cfg)).toBe(false);
    const jwt = await signJudgeSession(cfg);
    expect((await readJudgeSession(cfg, jwt))?.ownerId).toBe('judge_constructed2026');
    const authRes = await judgeAuthMethod(cfg).authenticate({
      headers: new Headers({ cookie: `${cfg.cookie}=${jwt}` }),
    });
    expect(authRes.status).toBe('authenticated');

    const res = await postEmailAuth(
      new NextRequest(`${ORIGIN}/api/auth/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
        body: JSON.stringify({
          action: 'signin',
          email,
          password,
        }),
      }),
    );
    expect(res.status).toBe(200);
    const judgeCookie = res.cookies.get('__Host-cognify_judge');
    expect(judgeCookie?.value).toBeTruthy();

    // Non-judge email still falls through to real Neon Auth (503 when unconfigured here).
    const realRes = await postEmailAuth(
      new NextRequest(`${ORIGIN}/api/auth/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
        body: JSON.stringify({
          action: 'signin',
          email: 'real-user@example.com',
          password,
        }),
      }),
    );
    expect(realRes.status).toBe(503);

    // /api/auth/session reflects authenticated judge identity.
    const sessionRes = await getSession(
      new NextRequest(`${ORIGIN}/api/auth/session`, {
        headers: { cookie: `${cfg.cookie}=${judgeCookie!.value}` },
      }),
    );
    const sessionJson = await sessionRes.json();
    expect(sessionJson.authenticated).toBe(true);
    expect(sessionJson.provider).toBe('judge');
    expect(sessionJson.ownerId).toBe('judge_constructed2026');
  });

  it('prevents open redirects via sanitizeRelativeRedirect', () => {
    expect(sanitizeRelativeRedirect('/workspace?view=library')).toBe('/workspace?view=library');
    expect(sanitizeRelativeRedirect('https://evil.example/phish')).toBe('/');
    expect(sanitizeRelativeRedirect('//evil.example/phish')).toBe('/');
    expect(sanitizeRelativeRedirect('/\\evil.example')).toBe('/');
    expect(sanitizeRelativeRedirect('javascript:alert(1)')).toBe('/');
  });

  it('issues and verifies signed linear-equation security challenges without forgery', () => {
    const ch = issueLinearAuthChallenge('192.0.2.1:user@example.com');
    const solution = (ch.c - ch.b) / ch.a;
    expect(verifyLinearAuthChallenge(ch.token, solution, '192.0.2.1:user@example.com')).toBe(true);
    expect(verifyLinearAuthChallenge(ch.token, solution + 1, '192.0.2.1:user@example.com')).toBe(
      false,
    );
    expect(
      verifyLinearAuthChallenge(ch.token + 'tampered', solution, '192.0.2.1:user@example.com'),
    ).toBe(false);
    expect(verifyLinearAuthChallenge(ch.token, solution, '192.0.2.1:other@example.com')).toBe(
      false,
    );
  });
});
