import 'server-only';
import { createHmac, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { loadJudgeAccess } from './judge-store';
import { SignJWT, jwtVerify } from 'jose';
import { OWNER_ROLES, type OwnerAuthMethod } from '../types';

export const JUDGE_OWNER_ID = 'judge_constructed2026';
export const JUDGE_SESSION_AGE = 7 * 86400;

const derive = promisify(scrypt);

function resolveJudgeSecret(env: NodeJS.ProcessEnv = process.env): string | undefined {
  return (
    env.JUDGE_SESSION_SECRET?.trim() ||
    env.GOOGLE_SESSION_SECRET?.trim() ||
    env.COGNIFY_AI_SECRET_KEY?.trim() ||
    env.NEON_AUTH_SESSION_SECRET?.trim()
  );
}

function resolveJudgeOrigin(
  env: NodeJS.ProcessEnv = process.env,
): { origin: string; secure: boolean } | null {
  const raw = env.COGNIFY_PUBLIC_URL?.trim();
  if (raw) {
    try {
      const url = new URL(raw);
      const secure = url.protocol === 'https:';
      if (
        url.href === url.origin + '/' &&
        (secure || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))
      ) {
        return { origin: url.origin, secure };
      }
      return null;
    } catch {
      return null;
    }
  }
  return { origin: 'https://cognifier.in', secure: true };
}

export async function judgeConfig(env: NodeJS.ProcessEnv = process.env) {
  if (/^(false|0)$/i.test(env.JUDGE_DEMO_ENABLED?.trim() || '')) return null;
  if (
    /^(true|1)$/i.test(env.OWNER_SINGLE_USER?.trim() || '') ||
    env.PERSISTENCE_SHARED_OWNER_ID?.trim()
  ) {
    return null;
  }
  const secret = resolveJudgeSecret(env);
  if (!secret || secret.length < 16) return null;
  const target = resolveJudgeOrigin(env);
  if (!target) return null;

  const access = await loadJudgeAccess();
  if (
    !access ||
    !access.email ||
    !/^[0-9a-f]{32}$/.test(access.salt) ||
    !/^[0-9a-f]{64}$/.test(access.verifier)
  )
    return null;
  const email = access.email.trim().toLowerCase();
  // Independent key per rotation. Tokens signed with the legacy key are invalid.
  const key = createHmac('sha256', secret)
    .update(JSON.stringify(['judge-session-v2', email, access.salt, access.verifier]))
    .digest();
  const cookie = (target.secure ? '__Host-' : '') + 'cognify_judge';

  return {
    email,
    key,
    salt: access.salt,
    verifier: access.verifier,
    origin: target.origin,
    cookie,
    options: {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: target.secure,
      path: '/',
    },
  };
}

export type JudgeConfig = NonNullable<Awaited<ReturnType<typeof judgeConfig>>>;

export function isJudgeDemoEmail(email: string, config: JudgeConfig | null): boolean {
  return Boolean(config && email.trim().toLowerCase() === config.email);
}

export async function verifyJudgeDemoCredentials(
  email: string,
  password: string,
  config: JudgeConfig | null,
): Promise<boolean> {
  if (!config || !isJudgeDemoEmail(email, config)) return false;
  const digest = (await derive(password, Buffer.from(config.salt, 'hex'), 32)) as Buffer;
  return timingSafeEqual(digest, Buffer.from(config.verifier, 'hex'));
}

export async function signJudgeSession(config: JudgeConfig): Promise<string> {
  return new SignJWT({
    sub: JUDGE_OWNER_ID,
    email: config.email,
    name: 'ConstructEd Judge',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(config.origin)
    .setAudience('judge-session')
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + JUDGE_SESSION_AGE)
    .sign(config.key);
}

export async function readJudgeSession(config: JudgeConfig, token?: string) {
  if (!token) return null;
  const verified = await jwtVerify(token, config.key, {
    algorithms: ['HS256'],
    issuer: config.origin,
    audience: 'judge-session',
    requiredClaims: ['iat', 'exp'],
  }).catch(() => null);
  const payload = verified?.payload;
  if (!payload || payload.sub !== JUDGE_OWNER_ID || payload.email !== config.email) {
    return null;
  }
  return {
    ownerId: JUDGE_OWNER_ID,
    email: payload.email,
    name: typeof payload.name === 'string' ? payload.name : 'ConstructEd Judge',
  };
}

export function judgeAuthMethod(config: JudgeConfig): OwnerAuthMethod {
  const user = { kind: 'user' as const, roles: new Set([OWNER_ROLES.coursePublish]) };
  return {
    name: 'judge',
    async authenticate({ headers }) {
      const prefix = config.cookie + '=';
      const value = headers
        .get('cookie')
        ?.split(';')
        .map((s) => s.trim())
        .find((s) => s.startsWith(prefix));
      if (!value) return { status: 'not-applicable' };
      // The method is registered once at boot. Re-check the current rotation
      // on authenticated requests so old cookies cannot outlive a password change.
      const current = await judgeConfig();
      const session = current && (await readJudgeSession(current, value.slice(prefix.length)));
      if (!session) return { status: 'invalid', reason: 'Invalid judge session' };
      return {
        status: 'authenticated',
        principal: {
          ...user,
          ownerId: session.ownerId,
          channel: 'judge',
          assurance: 'verified',
        },
      };
    },
    describeStoredOwner: (id) => (id === JUDGE_OWNER_ID ? user : undefined),
  };
}
