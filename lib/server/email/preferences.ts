import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { safeEmailUrl } from './templates';

const UNSUBSCRIBE_VERSION = 'v1';

export type EmailCategory = 'security' | 'transactional' | 'digest';

export interface UnsubscribeEntry {
  readonly unsubscribedAt: string;
  readonly reason?: string;
}

export type VerifyUnsubscribeResult =
  | { readonly ok: true; readonly email: string }
  | { readonly ok: false; readonly reason: 'not-configured' | 'invalid-token' };

// Lightweight in-process unsubscribe registry (back with PostgreSQL before multi-replica scaling).
const unsubscribedRecipients = new Map<string, UnsubscribeEntry>();
const MAX_ENTRIES = 20_000;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function resolveUnsubscribeSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const raw =
    env.EMAIL_UNSUBSCRIBE_SECRET?.trim() ||
    env.GOOGLE_SESSION_SECRET?.trim() ||
    env.COGNIFY_AI_SECRET_KEY?.trim() ||
    env.NEON_AUTH_SESSION_SECRET?.trim();
  if (!raw || raw.length < 16) return null;
  return raw;
}

function hmacFor(email: string, secret: string): Buffer {
  return createHmac('sha256', secret)
    .update(`cognify-unsubscribe:${UNSUBSCRIBE_VERSION}:${normalizeEmail(email)}`, 'utf8')
    .digest();
}

export function createUnsubscribeToken(
  email: string,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const secret = resolveUnsubscribeSecret(env);
  const normalized = normalizeEmail(email);
  if (!secret || !normalized || !normalized.includes('@')) return null;
  const emailB64 = Buffer.from(normalized, 'utf8').toString('base64url');
  const sigB64 = hmacFor(normalized, secret).toString('base64url');
  return `${UNSUBSCRIBE_VERSION}.${emailB64}.${sigB64}`;
}

export function verifyUnsubscribeToken(
  token: string,
  env: NodeJS.ProcessEnv = process.env,
): VerifyUnsubscribeResult {
  const secret = resolveUnsubscribeSecret(env);
  if (!secret) return { ok: false, reason: 'not-configured' };
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== UNSUBSCRIBE_VERSION || !parts[1] || !parts[2]) {
    return { ok: false, reason: 'invalid-token' };
  }
  let email: string;
  try {
    email = Buffer.from(parts[1], 'base64url').toString('utf8');
  } catch {
    return { ok: false, reason: 'invalid-token' };
  }
  const normalized = normalizeEmail(email);
  if (!normalized || !normalized.includes('@') || normalized.length > 254) {
    return { ok: false, reason: 'invalid-token' };
  }
  const expected = hmacFor(normalized, secret);
  let provided: Buffer;
  try {
    provided = Buffer.from(parts[2], 'base64url');
  } catch {
    return { ok: false, reason: 'invalid-token' };
  }
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return { ok: false, reason: 'invalid-token' };
  }
  return { ok: true, email: normalized };
}

export function buildUnsubscribeUrl(
  email: string,
  appUrl: string,
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  const token = createUnsubscribeToken(email, env);
  if (!token) return undefined;
  const base = safeEmailUrl(appUrl, 'https://cognifier.in');
  const origin = new URL(base).origin;
  return `${origin}/api/email/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function unsubscribeEmail(email: string, reason = 'user-request'): void {
  const key = normalizeEmail(email);
  if (!key || !key.includes('@')) return;
  if (unsubscribedRecipients.size >= MAX_ENTRIES && !unsubscribedRecipients.has(key)) {
    const oldest = unsubscribedRecipients.keys().next().value;
    if (oldest) unsubscribedRecipients.delete(oldest);
  }
  unsubscribedRecipients.set(key, {
    unsubscribedAt: new Date().toISOString(),
    reason,
  });
}

export function resubscribeEmail(email: string): boolean {
  return unsubscribedRecipients.delete(normalizeEmail(email));
}

export function isEmailUnsubscribed(email: string): boolean {
  return unsubscribedRecipients.has(normalizeEmail(email));
}

export function getUnsubscribeEntry(email: string): UnsubscribeEntry | null {
  return unsubscribedRecipients.get(normalizeEmail(email)) ?? null;
}

export function clearUnsubscribesForTest(): void {
  unsubscribedRecipients.clear();
}
