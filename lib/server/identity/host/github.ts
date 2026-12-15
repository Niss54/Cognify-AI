import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { createLogger } from '@/lib/logger';
import { OWNER_ROLES, type OwnerAuthMethod } from '../types';

const log = createLogger('GitHubOAuth');

export const githubCallbackPath = '/api/auth/github/callback';
export const githubSessionAge = 7 * 86400;

const randomToken = () => randomBytes(32).toString('base64url');
const sha256Base64Url = (value: string) => createHash('sha256').update(value).digest('base64url');

function resolveSessionSecret(env: NodeJS.ProcessEnv): string | undefined {
  return (
    env.GITHUB_SESSION_SECRET?.trim() ||
    env.GOOGLE_SESSION_SECRET?.trim() ||
    env.COGNIFY_AI_SECRET_KEY?.trim() ||
    env.NEON_AUTH_SESSION_SECRET?.trim()
  );
}

export function githubConfig(env: NodeJS.ProcessEnv = process.env) {
  const clientId = env.GITHUB_CLIENT_ID?.trim();
  const secret = env.GITHUB_CLIENT_SECRET?.trim();
  if (!clientId && !secret) return null;

  const key = resolveSessionSecret(env);
  if (!clientId || !secret || !key || key.length < 32 || !env.COGNIFY_PUBLIC_URL) {
    log.warn('GitHub OAuth partially configured; ignoring until client ID, secret, signing key (32+ chars), and COGNIFY_PUBLIC_URL are set.');
    return null;
  }

  if (
    /^(true|1)$/i.test(env.OWNER_SINGLE_USER?.trim() || '') ||
    env.PERSISTENCE_SHARED_OWNER_ID?.trim()
  ) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(env.COGNIFY_PUBLIC_URL);
  } catch {
    return null;
  }
  const secure = url.protocol === 'https:';
  if (
    url.href !== url.origin + '/' ||
    (!secure && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))
  ) {
    return null;
  }

  const cookie = (secure ? '__Host-' : '') + 'cognify_github';
  return {
    clientId,
    secret,
    key: new TextEncoder().encode(key),
    origin: url.origin,
    redirect: url.origin + githubCallbackPath,
    cookie,
    flow: cookie + '_flow',
    options: { httpOnly: true, sameSite: 'lax' as const, secure, path: '/' },
  };
}

export type GitHubConfig = NonNullable<ReturnType<typeof githubConfig>>;

function signJwt(
  config: GitHubConfig,
  purpose: string,
  payload: Record<string, string>,
  age: number,
) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(config.origin)
    .setAudience(purpose)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + age)
    .sign(config.key);
}

async function verifyJwt(config: GitHubConfig, purpose: string, token: string) {
  return (
    await jwtVerify(token, config.key, {
      algorithms: ['HS256'],
      issuer: config.origin,
      audience: purpose,
      requiredClaims: ['iat', 'exp'],
    })
  ).payload;
}

export async function beginGitHub(config: GitHubConfig) {
  const state = randomToken();
  const url = new URL('https://github.com/login/oauth/authorize');
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirect,
    scope: 'read:user user:email',
    state,
    allow_signup: 'true',
  }).toString();
  return {
    url,
    token: await signJwt(config, 'github-flow', { state }, 600),
  };
}

interface GitHubEmailRecord {
  email?: unknown;
  primary?: unknown;
  verified?: unknown;
}

export async function finishGitHub(
  config: GitHubConfig,
  params: URLSearchParams,
  token: string,
  send: typeof fetch = fetch,
) {
  const flow = await verifyJwt(config, 'github-flow', token);
  const code = params.get('code');
  if (!code || params.has('error') || !flow.state || flow.state !== params.get('state')) {
    throw Error('Invalid GitHub login attempt');
  }

  const tokenRes = await send('https://github.com/login/oauth/access_token', {
    method: 'POST',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(12_000),
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.secret,
      code,
      redirect_uri: config.redirect,
    }),
  });
  if (!tokenRes.ok) throw Error('GitHub token exchange failed');

  const tokenData = (await tokenRes.json().catch(() => ({}))) as { access_token?: unknown };
  const accessToken = typeof tokenData.access_token === 'string' ? tokenData.access_token : '';
  if (!accessToken) throw Error('Missing GitHub access token');

  const ghHeaders = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${accessToken}`,
    'User-Agent': 'Cognify-AI',
  };

  const [userRes, emailsRes] = await Promise.all([
    send('https://api.github.com/user', {
      headers: ghHeaders,
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    }),
    send('https://api.github.com/user/emails', {
      headers: ghHeaders,
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    }),
  ]);
  if (!userRes.ok) throw Error('GitHub user lookup failed');
  const userJson = (await userRes.json().catch(() => ({}))) as {
    id?: unknown;
    name?: unknown;
    login?: unknown;
    avatar_url?: unknown;
  };
  if (typeof userJson.id !== 'number' && typeof userJson.id !== 'string') {
    throw Error('Missing GitHub user id');
  }

  let verifiedEmail = '';
  if (emailsRes.ok) {
    const emailsJson = (await emailsRes.json().catch(() => [])) as GitHubEmailRecord[];
    const list = Array.isArray(emailsJson) ? emailsJson : [];
    const preferred =
      list.find((item) => item?.primary === true && item?.verified === true && typeof item.email === 'string') ??
      list.find((item) => item?.verified === true && typeof item.email === 'string');
    if (preferred && typeof preferred.email === 'string') {
      verifiedEmail = preferred.email.trim().toLowerCase();
    }
  }
  if (!verifiedEmail) throw Error('Unverified GitHub account email');

  const name =
    typeof userJson.name === 'string' && userJson.name.trim()
      ? userJson.name.trim().slice(0, 80)
      : typeof userJson.login === 'string'
        ? userJson.login.trim().slice(0, 80)
        : 'GitHub Learner';
  const avatar =
    typeof userJson.avatar_url === 'string' && userJson.avatar_url.startsWith('https://')
      ? userJson.avatar_url
      : '';

  const sessionToken = await signJwt(
    config,
    'github-session',
    {
      sub: 'github_' + sha256Base64Url(String(userJson.id)),
      email: verifiedEmail,
      name,
      ...(avatar ? { avatar } : {}),
    },
    githubSessionAge,
  );

  return {
    token: sessionToken,
    email: verifiedEmail,
    name,
  };
}

export async function readGitHubSession(config: GitHubConfig, token?: string) {
  if (!token) return null;
  const payload = await verifyJwt(config, 'github-session', token).catch(() => null);
  if (!payload?.sub || !/^github_[\w-]{43}$/.test(payload.sub) || typeof payload.email !== 'string') {
    return null;
  }
  return {
    ownerId: payload.sub,
    email: payload.email,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    avatarUrl: typeof payload.avatar === 'string' ? payload.avatar : undefined,
  };
}

export function githubAuthMethod(config: GitHubConfig): OwnerAuthMethod {
  const user = { kind: 'user' as const, roles: new Set([OWNER_ROLES.coursePublish]) };
  return {
    name: 'github',
    async authenticate({ headers }) {
      const prefix = config.cookie + '=';
      const value = headers
        .get('cookie')
        ?.split(';')
        .map((s) => s.trim())
        .find((s) => s.startsWith(prefix));
      if (!value) return { status: 'not-applicable' };
      const session = await readGitHubSession(config, value.slice(prefix.length));
      if (!session) return { status: 'invalid', reason: 'Invalid GitHub session' };
      return {
        status: 'authenticated',
        principal: {
          ...user,
          ownerId: session.ownerId,
          channel: 'github',
          assurance: 'verified',
        },
      };
    },
    describeStoredOwner: (id) => (/^github_[\w-]{43}$/.test(id) ? user : undefined),
  };
}
