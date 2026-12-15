import 'server-only';
import { scryptSync, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { OWNER_ROLES, type OwnerAuthMethod } from '../types';

export const DEFAULT_JUDGE_EMAIL = 'judge@cognifier.in';
export const JUDGE_OWNER_ID = 'judge_constructed2026';
export const JUDGE_SESSION_AGE = 7 * 86400;

const JUDGE_SALT = 'cognify-judge-2026-v1';
const JUDGE_DEFAULT_SCRYPT_HEX =
  'f83401cddded1df728a5f2bc4b3a15b2ee2efbb59728c58faaf675f94eaff151';

function resolveJudgeSecret(env: NodeJS.ProcessEnv = process.env): string | undefined {
  return (
    env.JUDGE_SESSION_SECRET?.trim() ||
    env.GOOGLE_SESSION_SECRET?.trim() ||
    env.COGNIFY_AI_SECRET_KEY?.trim() ||
    env.NEON_AUTH_SESSION_SECRET?.trim()
  );
}

function resolveJudgeOrigin(env: NodeJS.ProcessEnv = process.env): { origin: string; secure: boolean } | null {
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

export function judgeConfig(env: NodeJS.ProcessEnv = process.env) {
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

  const email = (env.JUDGE_DEMO_EMAIL?.trim() || DEFAULT_JUDGE_EMAIL).toLowerCase();
  const cookie = (target.secure ? '__Host-' : '') + 'cognify_judge';

  return {
    email,
    key: new TextEncoder().encode(secret),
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

export type JudgeConfig = NonNullable<ReturnType<typeof judgeConfig>>;

export function isJudgeDemoEmail(
  email: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const config = judgeConfig(env);
  if (!config) return false;
  return email.trim().toLowerCase() === config.email;
}

export function verifyJudgeDemoCredentials(
  email: string,
  password: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const config = judgeConfig(env);
  if (!config) return false;
  if (email.trim().toLowerCase() !== config.email) return false;

  const overridePlain = env.JUDGE_DEMO_PASSWORD?.trim();
  if (overridePlain) {
    const providedBuf = Buffer.from(password, 'utf8');
    const expectedBuf = Buffer.from(overridePlain, 'utf8');
    return providedBuf.length === expectedBuf.length && timingSafeEqual(providedBuf, expectedBuf);
  }

  const expectedHex = (env.JUDGE_DEMO_PASSWORD_HASH?.trim() || JUDGE_DEFAULT_SCRYPT_HEX).toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(expectedHex)) return false;

  const candidateDigest = scryptSync(password, JUDGE_SALT, 32);
  const expectedDigest = Buffer.from(expectedHex, 'hex');
  return (
    candidateDigest.length === expectedDigest.length &&
    timingSafeEqual(candidateDigest, expectedDigest)
  );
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
  if (!payload || payload.sub !== JUDGE_OWNER_ID || typeof payload.email !== 'string') {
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
      const session = await readJudgeSession(config, value.slice(prefix.length));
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
