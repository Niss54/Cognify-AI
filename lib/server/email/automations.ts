import 'server-only';
import { sendTemplateEmail } from './client';
import { isResendConfigured } from './config';

const DAY_MS = 24 * 60 * 60 * 1000;
const THREE_DAYS_MS = 3 * DAY_MS;
const SEVEN_DAYS_MS = 7 * DAY_MS;
const MAX_SUBSCRIBERS = 10_000;

export interface EmailAutomationRecord {
  readonly email: string;
  readonly name?: string;
  readonly appUrl: string;
  readonly enrolledAtMs: number;
  day3DueAtMs: number | null;
  weeklyNextDueAtMs: number;
  day3SentAtIso?: string;
  lastWeeklySentAtIso?: string;
}

export interface AutomationRunSummary {
  readonly checked: number;
  readonly day3Sent: number;
  readonly weeklySent: number;
  readonly skipped: number;
  readonly failed: number;
}

// Lightweight in-process automation schedule queue (persist in PostgreSQL before scaling horizontally).
const records = new Map<string, EmailAutomationRecord>();

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function enrollUserForEmailAutomations(input: {
  email: string;
  name?: string;
  appUrl: string;
  nowMs?: number;
}): EmailAutomationRecord | null {
  const email = normalizeEmail(input.email);
  if (!email || !email.includes('@')) return null;
  const nowMs = input.nowMs ?? Date.now();
  const existing = records.get(email);
  if (existing) return existing;
  if (records.size >= MAX_SUBSCRIBERS) {
    const oldest = records.keys().next().value;
    if (oldest) records.delete(oldest);
  }
  const entry: EmailAutomationRecord = {
    email,
    name: input.name?.trim().slice(0, 80) || undefined,
    appUrl: input.appUrl,
    enrolledAtMs: nowMs,
    day3DueAtMs: nowMs + THREE_DAYS_MS,
    weeklyNextDueAtMs: nowMs + SEVEN_DAYS_MS,
  };
  records.set(email, entry);
  return entry;
}

export function getAutomationRecord(email: string): EmailAutomationRecord | null {
  return records.get(normalizeEmail(email)) ?? null;
}

export function listAutomationRecords(): EmailAutomationRecord[] {
  return [...records.values()];
}

export function clearAutomationRecordsForTest(): void {
  records.clear();
}

export async function runDueEmailAutomations(
  options: {
    nowMs?: number;
    maxSends?: number;
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<AutomationRunSummary> {
  const env = options.env ?? process.env;
  if (!isResendConfigured(env)) {
    return { checked: 0, day3Sent: 0, weeklySent: 0, skipped: 0, failed: 0 };
  }

  const nowMs = options.nowMs ?? Date.now();
  const maxSends = options.maxSends ?? 100;
  let checked = 0;
  let day3Sent = 0;
  let weeklySent = 0;
  let skipped = 0;
  let failed = 0;

  for (const record of records.values()) {
    if (day3Sent + weeklySent >= maxSends) break;
    checked += 1;

    if (record.day3DueAtMs !== null && nowMs >= record.day3DueAtMs) {
      const res = await sendTemplateEmail(
        'day3FollowUp',
        record.email,
        {
          name: record.name,
          appUrl: record.appUrl,
        },
        { env, fetchImpl: options.fetchImpl },
      );
      if (res.ok) {
        record.day3DueAtMs = null;
        record.day3SentAtIso = new Date(nowMs).toISOString();
        day3Sent += 1;
      } else if (res.reason === 'suppressed' || res.reason === 'unsubscribed') {
        record.day3DueAtMs = null;
        skipped += 1;
      } else {
        failed += 1;
      }
      continue;
    }

    if (nowMs >= record.weeklyNextDueAtMs) {
      const res = await sendTemplateEmail(
        'learningUpdate',
        record.email,
        {
          name: record.name,
          appUrl: record.appUrl,
          headline: 'Your weekly learning digest',
          summary:
            'Keep your momentum going — pick up where you left off or spin up a fresh interactive classroom in seconds.',
          items: [
            'Upload a PDF or lecture notes to generate slides, narration, and quizzes',
            'Explore Motion Lab & Rover Race simulations — even offline',
            'Open Cognify AI on web, iPhone, iPad, MacBook, or Android',
          ],
          ctaLabel: 'Resume Learning',
          ctaUrl: `${record.appUrl.replace(/\/$/, '')}/workspace`,
        },
        { env, fetchImpl: options.fetchImpl },
      );
      if (res.ok) {
        record.weeklyNextDueAtMs = nowMs + SEVEN_DAYS_MS;
        record.lastWeeklySentAtIso = new Date(nowMs).toISOString();
        weeklySent += 1;
      } else if (res.reason === 'suppressed' || res.reason === 'unsubscribed') {
        // Respect opt-out/suppression cleanly without retrying every tick.
        record.weeklyNextDueAtMs = nowMs + SEVEN_DAYS_MS;
        skipped += 1;
      } else {
        failed += 1;
      }
    }
  }

  return { checked, day3Sent, weeklySent, skipped, failed };
}
