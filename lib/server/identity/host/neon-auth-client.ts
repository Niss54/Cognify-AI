import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { resolveNeonAuthSettings } from './neon-auth';
import { cookiesAreSecure } from '@/lib/server/cookie-secure';

const ACCOUNT_EMAIL_COOKIE = 'cognify_auth_email';
const NEON_UPSTREAM_COOKIE = 'cognify_neon_upstream';
const SESSION_MAX_AGE = 7 * 86400;

export interface AuthCookieSpec {
  readonly name: string;
  readonly value: string;
  readonly httpOnly: true;
  readonly sameSite: 'lax';
  readonly secure: boolean;
  readonly path: '/';
  readonly maxAge: number;
}

export interface NeonAuthCallResult {
  readonly ok: boolean;
  readonly status: number;
  readonly data: Record<string, unknown>;
  readonly error?: string;
  readonly cookiesToSet: AuthCookieSpec[];
}

function cookieSecure(origin?: string): boolean {
  if (origin) {
    try {
      return new URL(origin).protocol === 'https:';
    } catch {
      // fall through
    }
  }
  return cookiesAreSecure();
}

export function neonJwtCookieName(secure: boolean): string {
  return secure ? '__Secure-neon-auth.session_token' : 'neon-auth.session_token';
}

function signingSecret(env: NodeJS.ProcessEnv = process.env): Uint8Array | null {
  const raw =
    env.GOOGLE_SESSION_SECRET?.trim() ||
    env.COGNIFY_AI_SECRET_KEY?.trim() ||
    env.NEON_AUTH_SESSION_SECRET?.trim();
  if (!raw || raw.length < 16) return null;
  return new TextEncoder().encode(raw);
}

export async function signAccountEmailCookie(
  email: string,
  origin: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<AuthCookieSpec | null> {
  const key = signingSecret(env);
  if (!key) return null;
  const token = await new SignJWT({ email })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(origin)
    .setAudience('cognify-account-email')
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + SESSION_MAX_AGE)
    .sign(key);
  return {
    name: ACCOUNT_EMAIL_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: cookieSecure(origin),
    path: '/',
    maxAge: SESSION_MAX_AGE,
  };
}

export async function readAccountEmailCookie(
  cookieHeader: string | null,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string | null> {
  const key = signingSecret(env);
  if (!key || !cookieHeader) return null;
  const prefix = `${ACCOUNT_EMAIL_COOKIE}=`;
  const pair = cookieHeader
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(prefix));
  if (!pair) return null;
  const raw = pair.slice(prefix.length);
  try {
    const { payload } = await jwtVerify(raw, key, {
      algorithms: ['HS256'],
      audience: 'cognify-account-email',
      requiredClaims: ['iat', 'exp'],
    });
    return typeof payload.email === 'string' && payload.email.includes('@')
      ? payload.email
      : null;
  } catch {
    return null;
  }
}

export function clearEmailAuthCookies(origin: string): AuthCookieSpec[] {
  const secure = cookieSecure(origin);
  return [
    neonJwtCookieName(true),
    neonJwtCookieName(false),
    ACCOUNT_EMAIL_COOKIE,
    NEON_UPSTREAM_COOKIE,
  ].map((name) => ({
    name,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: name.startsWith('__Secure-') ? true : secure,
    path: '/',
    maxAge: 0,
  }));
}

function getSetCookies(headers: Headers): string[] {
  if (typeof (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie === 'function') {
    return (headers as Headers & { getSetCookie: () => string[] }).getSetCookie();
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

function extractUpstreamCookieHeader(setCookies: readonly string[]): string | undefined {
  const pairs: string[] = [];
  for (const header of setCookies) {
    const first = header.split(';', 1)[0]?.trim();
    if (!first) continue;
    const eq = first.indexOf('=');
    if (eq > 0 && first.slice(eq + 1).trim().length > 0) {
      pairs.push(first);
    }
  }
  return pairs.length > 0 ? pairs.join('; ') : undefined;
}

function isThreePartJwt(token: string): boolean {
  const parts = token.split('.');
  return parts.length === 3 && parts.every((p) => p.length > 0);
}

function extractEmailFromData(data: Record<string, unknown>): string | undefined {
  const user = data.user;
  if (user && typeof user === 'object' && typeof (user as { email?: unknown }).email === 'string') {
    return (user as { email: string }).email;
  }
  const session = data.session;
  if (session && typeof session === 'object') {
    const nested = (session as { user?: { email?: unknown } }).user;
    if (nested && typeof nested.email === 'string') return nested.email;
  }
  return undefined;
}

function extractJwtFromData(data: Record<string, unknown>): string | undefined {
  if (typeof data.token === 'string' && isThreePartJwt(data.token)) return data.token;
  const session = data.session;
  if (session && typeof session === 'object') {
    const accessToken = (session as { access_token?: unknown }).access_token;
    if (typeof accessToken === 'string' && isThreePartJwt(accessToken)) return accessToken;
  }
  return undefined;
}

export function isNeonEmailAuthEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.NEON_AUTH_BASE_URL?.trim());
}

export async function callNeonAuth(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    body?: Record<string, unknown>;
    origin: string;
    upstreamCookie?: string;
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
    mintSessionCookies?: boolean;
  },
): Promise<NeonAuthCallResult> {
  const env = options.env ?? process.env;
  const settings = resolveNeonAuthSettings(env);
  if (!settings?.baseUrl) {
    return {
      ok: false,
      status: 503,
      data: {},
      error: 'Email authentication is not configured (set NEON_AUTH_BASE_URL).',
      cookiesToSet: [],
    };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const targetUrl = `${settings.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  const reqHeaders = new Headers({
    Origin: options.origin,
    Accept: 'application/json',
  });
  if (options.body) reqHeaders.set('Content-Type', 'application/json');
  if (options.upstreamCookie) reqHeaders.set('Cookie', options.upstreamCookie);

  let response: Response;
  try {
    response = await fetchImpl(targetUrl, {
      method: options.method ?? 'POST',
      headers: reqHeaders,
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    return {
      ok: false,
      status: 502,
      data: {},
      error: 'Unable to reach the authentication service.',
      cookiesToSet: [],
    };
  }

  const rawText = await response.text().catch(() => '');
  let data: Record<string, unknown> = {};
  if (rawText) {
    try {
      const parsed = JSON.parse(rawText);
      if (parsed && typeof parsed === 'object') data = parsed as Record<string, unknown>;
    } catch {
      // non-JSON response body
    }
  }

  if (!response.ok) {
    const message =
      typeof data.message === 'string'
        ? data.message
        : typeof data.error === 'string'
          ? data.error
          : `Authentication request failed (HTTP ${response.status}).`;
    return {
      ok: false,
      status: response.status,
      data,
      error: message,
      cookiesToSet: [],
    };
  }

  const cookiesToSet: AuthCookieSpec[] = [];
  if (options.mintSessionCookies) {
    const secure = cookieSecure(options.origin);
    const upstreamSetCookies = getSetCookies(response.headers);
    const upstreamCookieHeader =
      extractUpstreamCookieHeader(upstreamSetCookies) ?? options.upstreamCookie;
    let jwt = extractJwtFromData(data);

    // Managed Better Auth issues opaque session cookies on sign-in and exchanges them for
    // an EdDSA JWT via GET /token — which `lib/server/identity/host/neon-auth.ts` verifies via JWKS.
    if (!jwt && upstreamCookieHeader) {
      try {
        const tokenRes = await fetchImpl(`${settings.baseUrl}/token`, {
          method: 'GET',
          headers: {
            Origin: options.origin,
            Accept: 'application/json',
            Cookie: upstreamCookieHeader,
          },
          cache: 'no-store',
          signal: AbortSignal.timeout(8_000),
        });
        if (tokenRes.ok) {
          const tokenJson = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;
          jwt = extractJwtFromData(tokenJson);
        }
      } catch {
        // leave jwt undefined; caller reports if session token could not be issued
      }
    }

    if (jwt) {
      cookiesToSet.push({
        name: neonJwtCookieName(secure),
        value: jwt,
        httpOnly: true,
        sameSite: 'lax',
        secure,
        path: '/',
        maxAge: SESSION_MAX_AGE,
      });
    }

    if (upstreamCookieHeader) {
      cookiesToSet.push({
        name: NEON_UPSTREAM_COOKIE,
        value: upstreamCookieHeader,
        httpOnly: true,
        sameSite: 'lax',
        secure,
        path: '/',
        maxAge: SESSION_MAX_AGE,
      });
    }

    const email = extractEmailFromData(data);
    if (email) {
      const signedEmail = await signAccountEmailCookie(email, options.origin, env);
      if (signedEmail) cookiesToSet.push(signedEmail);
    }
  }

  return {
    ok: true,
    status: response.status,
    data,
    cookiesToSet,
  };
}

export function readUpstreamNeonCookie(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined;
  const prefix = `${NEON_UPSTREAM_COOKIE}=`;
  const pair = cookieHeader
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(prefix));
  return pair ? pair.slice(prefix.length) : undefined;
}
