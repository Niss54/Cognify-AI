import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { OWNER_ROLES, type OwnerAuthMethod } from '../types';

export const callbackPath = '/api/auth/google/callback';
export const sessionAge = 7 * 86400;
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const random = () => randomBytes(32).toString('base64url');
const hash = (value: string) => createHash('sha256').update(value).digest('base64url');

export function googleConfig(env: NodeJS.ProcessEnv = process.env) {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const secret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId && !secret) return null;
  const key = env.GOOGLE_SESSION_SECRET?.trim();
  if (!clientId || !secret || !key || key.length < 32 || !env.COGNIFY_PUBLIC_URL) {
    throw Error('Set Google client ID, secret, session secret (32+ characters) and Cognify public URL.');
  }
  if (/^(true|1)$/i.test(env.OWNER_SINGLE_USER?.trim() || '') || env.PERSISTENCE_SHARED_OWNER_ID?.trim()) {
    throw Error('Google login requires OWNER_SINGLE_USER=false and no shared owner.');
  }
  const url = new URL(env.COGNIFY_PUBLIC_URL);
  const secure = url.protocol === 'https:';
  if (url.href !== url.origin + '/' ||
      (!secure && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname)))) {
    throw Error('COGNIFY_PUBLIC_URL must be an HTTPS origin or local development origin.');
  }
  const cookie = (secure ? '__Host-' : '') + 'cognify_google';
  return { clientId, secret, key: new TextEncoder().encode(key), origin: url.origin,
    redirect: url.origin + callbackPath, cookie, flow: cookie + '_flow',
    options: { httpOnly: true, sameSite: 'lax' as const, secure, path: '/' } };
}
type Config = NonNullable<ReturnType<typeof googleConfig>>;

function signed(config: Config, purpose: string, payload: Record<string,string>, age: number) {
  return new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuer(config.origin)
    .setAudience(purpose).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000) + age).sign(config.key);
}
async function verify(config: Config, purpose: string, token: string) {
  return (await jwtVerify(token, config.key, { algorithms: ['HS256'], issuer: config.origin,
    audience: purpose, requiredClaims: ['iat','exp'] })).payload;
}
export async function beginGoogle(config: Config) {
  const state = random(), nonce = random(), verifier = random();
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: config.redirect,
    response_type: 'code', scope: 'openid email', state, nonce, prompt: 'select_account',
    code_challenge: hash(verifier), code_challenge_method: 'S256' }).toString();
  return { url, token: await signed(config, 'google-flow', { state, nonce, verifier }, 600) };
}
export async function finishGoogle(config: Config, params: URLSearchParams, token: string,
    keys: JWTVerifyGetKey = googleKeys, send: typeof fetch = fetch) {
  const flow = await verify(config, 'google-flow', token);
  const code = params.get('code');
  if (!code || params.has('error') || !flow.state || flow.state !== params.get('state') ||
      typeof flow.verifier !== 'string' || typeof flow.nonce !== 'string') throw Error('Invalid login attempt');
  const response = await send('https://oauth2.googleapis.com/token', {
    method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000),
    body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: config.clientId,
      client_secret: config.secret, code_verifier: flow.verifier, redirect_uri: config.redirect }),
  });
  if (!response.ok) throw Error('Google exchange failed');
  const { id_token } = await response.json();
  const { payload } = await jwtVerify(id_token, keys, {
    issuer: ['accounts.google.com', 'https://accounts.google.com'], audience: config.clientId,
    algorithms: ['RS256'], requiredClaims: ['sub', 'exp', 'iat', 'nonce'],
  });
  if (!payload.sub || payload.nonce !== flow.nonce || payload.email_verified !== true ||
      typeof payload.email !== 'string' || !payload.email ||
      (payload.azp !== undefined && payload.azp !== config.clientId)) throw Error('Unverified Google account');
  return signed(config, 'google-session', { sub: 'google_' + hash(payload.sub), email: payload.email }, sessionAge);
}
export async function readGoogleSession(config: Config, token?: string) {
  if (!token) return null;
  const payload = await verify(config, 'google-session', token).catch(() => null);
  if (!payload?.sub || !/^google_[\w-]{43}$/.test(payload.sub) || typeof payload.email !== 'string') return null;
  return { ownerId: payload.sub, email: payload.email };
}
export function googleAuthMethod(config: Config): OwnerAuthMethod {
  const user = { kind: 'user' as const, roles: new Set([OWNER_ROLES.coursePublish]) };
  return {
    name: 'google',
    async authenticate({ headers }) {
      const prefix = config.cookie + '=';
      const value = headers.get('cookie')?.split(';').map(s => s.trim()).find(s => s.startsWith(prefix));
      if (!value) return { status: 'not-applicable' };
      const session = await readGoogleSession(config, value.slice(prefix.length));
      if (!session) return { status: 'invalid', reason: 'Invalid Google session' };
      return { status: 'authenticated', principal: { ...user, ownerId: session.ownerId,
        channel: 'google', assurance: 'verified' } };
    },
    describeStoredOwner: id => /^google_[\w-]{43}$/.test(id) ? user : undefined,
  };
}
