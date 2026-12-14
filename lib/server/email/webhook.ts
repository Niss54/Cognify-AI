import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const RESEND_WEBHOOK_TOLERANCE_SECONDS = 300;

export const RESEND_WEBHOOK_EVENTS = [
  'email.sent',
  'email.delivered',
  'email.delivery_delayed',
  'email.complained',
  'email.bounced',
  'email.failed',
  'email.opened',
  'email.clicked',
  'email.received',
] as const;

export type ResendWebhookEventType = (typeof RESEND_WEBHOOK_EVENTS)[number];

export interface SvixHeaders {
  readonly id: string;
  readonly timestamp: string;
  readonly signature: string;
}

export type VerifySignatureResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason: 'not-configured' | 'missing-headers' | 'invalid-timestamp' | 'invalid-signature';
    };

export interface SuppressionEntry {
  readonly reason: 'bounced' | 'complained';
  readonly recordedAt: string;
  readonly eventId?: string;
}

// Lightweight in-process suppression list (keeps sender reputation clean between restarts;
// back with a PostgreSQL table before scaling across multiple replicas).
const suppressedRecipients = new Map<string, SuppressionEntry>();
const MAX_SUPPRESSED_ENTRIES = 10_000;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function maskEmailForLog(email: string): string {
  const trimmed = email.trim();
  const at = trimmed.indexOf('@');
  if (at <= 0) return '[redacted]';
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  return `${local[0]}***@${domain}`;
}

export function suppressEmailRecipient(
  email: string,
  reason: 'bounced' | 'complained',
  eventId?: string,
): void {
  const key = normalizeEmail(email);
  if (!key || !key.includes('@')) return;
  if (suppressedRecipients.size >= MAX_SUPPRESSED_ENTRIES && !suppressedRecipients.has(key)) {
    const oldest = suppressedRecipients.keys().next().value;
    if (oldest) suppressedRecipients.delete(oldest);
  }
  suppressedRecipients.set(key, {
    reason,
    recordedAt: new Date().toISOString(),
    eventId,
  });
}

export function getEmailSuppression(email: string): SuppressionEntry | null {
  return suppressedRecipients.get(normalizeEmail(email)) ?? null;
}

export function isEmailSuppressed(email: string): boolean {
  return suppressedRecipients.has(normalizeEmail(email));
}

export function clearEmailSuppressionsForTest(): void {
  suppressedRecipients.clear();
}

function decodeWebhookSecret(secret: string): Buffer | null {
  const trimmed = secret.trim();
  if (!trimmed) return null;
  const raw = trimmed.startsWith('whsec_') ? trimmed.slice('whsec_'.length) : trimmed;
  if (!raw) return null;
  const key = Buffer.from(raw, 'base64');
  return key.length > 0 ? key : null;
}

export function extractSvixHeaders(headers: Headers): SvixHeaders | null {
  const id = headers.get('svix-id')?.trim();
  const timestamp = headers.get('svix-timestamp')?.trim();
  const signature = headers.get('svix-signature')?.trim();
  if (!id || !timestamp || !signature) return null;
  return { id, timestamp, signature };
}

export function verifyResendWebhookSignature(
  rawBody: string,
  headers: SvixHeaders | null,
  options: {
    secret?: string;
    nowMs?: number;
    toleranceSeconds?: number;
  } = {},
): VerifySignatureResult {
  const secretRaw = options.secret ?? process.env.RESEND_WEBHOOK_SECRET;
  const key = secretRaw ? decodeWebhookSecret(secretRaw) : null;
  if (!key) return { ok: false, reason: 'not-configured' };
  if (!headers) return { ok: false, reason: 'missing-headers' };

  if (!/^\d+$/.test(headers.timestamp)) {
    return { ok: false, reason: 'invalid-timestamp' };
  }
  const timestampSec = Number(headers.timestamp);
  const nowSec = Math.floor((options.nowMs ?? Date.now()) / 1000);
  const tolerance = options.toleranceSeconds ?? RESEND_WEBHOOK_TOLERANCE_SECONDS;
  if (!Number.isFinite(timestampSec) || Math.abs(nowSec - timestampSec) > tolerance) {
    return { ok: false, reason: 'invalid-timestamp' };
  }

  const signedPayload = `${headers.id}.${headers.timestamp}.${rawBody}`;
  const expected = createHmac('sha256', key).update(signedPayload, 'utf8').digest();

  const candidates = headers.signature.split(/\s+/);
  for (const part of candidates) {
    const comma = part.indexOf(',');
    if (comma <= 0) continue;
    const version = part.slice(0, comma);
    const sigBase64 = part.slice(comma + 1);
    if (version !== 'v1' || !sigBase64) continue;
    const provided = Buffer.from(sigBase64, 'base64');
    if (provided.length === expected.length && timingSafeEqual(provided, expected)) {
      return { ok: true };
    }
  }

  return { ok: false, reason: 'invalid-signature' };
}
