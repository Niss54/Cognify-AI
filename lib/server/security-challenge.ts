import 'server-only';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export interface LinearChallenge {
  /** Equation coefficients: solve a * x + b = c for integer x. */
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly question: string;
  readonly token: string;
  readonly expiresAtMs: number;
}

const CHALLENGE_TTL_MS = 5 * 60_000;

function challengeSecret(env: NodeJS.ProcessEnv = process.env): string {
  return (
    env.GOOGLE_SESSION_SECRET?.trim() ||
    env.COGNIFY_AI_SECRET_KEY?.trim() ||
    env.NEON_AUTH_SESSION_SECRET?.trim() ||
    'cognify-local-dev-challenge-key'
  );
}

function signChallengePayload(payloadB64: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`cognify-challenge-v1:${payloadB64}`, 'utf8')
    .digest('base64url');
}

/**
 * Issue a signed linear-equation challenge used when suspicious auth retry bursts trigger.
 */
export function issueLinearAuthChallenge(
  subjectKey: string,
  nowMs = Date.now(),
  env: NodeJS.ProcessEnv = process.env,
): LinearChallenge {
  const a = randomInt(3, 19);
  const x = randomInt(4, 29);
  const b = randomInt(5, 41);
  const c = a * x + b;
  const expiresAtMs = nowMs + CHALLENGE_TTL_MS;
  const payload = JSON.stringify({
    a,
    b,
    c,
    sub: subjectKey.trim().toLowerCase().slice(0, 120),
    exp: expiresAtMs,
  });
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = signChallengePayload(payloadB64, challengeSecret(env));
  return {
    a,
    b,
    c,
    question: `Solve for x: ${a}x + ${b} = ${c}`,
    token: `${payloadB64}.${sig}`,
    expiresAtMs,
  };
}

/**
 * Verify a signed linear-equation response using constant-time HMAC verification.
 */
export function verifyLinearAuthChallenge(
  token: string,
  answerRaw: string | number,
  subjectKey: string,
  nowMs = Date.now(),
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (!token || typeof token !== 'string') return false;
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const payloadB64 = token.slice(0, dot);
  const sigB64 = token.slice(dot + 1);
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = signChallengePayload(payloadB64, challengeSecret(env));
  const aBuf = Buffer.from(sigB64, 'utf8');
  const bBuf = Buffer.from(expectedSig, 'utf8');
  if (aBuf.length !== bBuf.length || !timingSafeEqual(aBuf, bBuf)) {
    return false;
  }

  let parsed: { a?: unknown; b?: unknown; c?: unknown; sub?: unknown; exp?: unknown };
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return false;
  }

  if (
    typeof parsed.a !== 'number' ||
    typeof parsed.b !== 'number' ||
    typeof parsed.c !== 'number' ||
    typeof parsed.exp !== 'number' ||
    typeof parsed.sub !== 'string'
  ) {
    return false;
  }
  if (nowMs > parsed.exp) return false;
  if (parsed.sub !== subjectKey.trim().toLowerCase().slice(0, 120)) return false;

  const numericAnswer = Number(String(answerRaw).trim());
  if (!Number.isInteger(numericAnswer)) return false;
  return parsed.a * numericAnswer + parsed.b === parsed.c;
}
