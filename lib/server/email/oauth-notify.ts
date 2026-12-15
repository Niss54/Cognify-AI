import 'server-only';
import { sendTemplateEmail } from './client';
import { isResendConfigured } from './config';
import { createLogger } from '@/lib/logger';
import { maskAccountForLog } from '@/lib/server/security-shield';

const log = createLogger('OAuthEmailNotify');

// Dedupe welcome emails in-process so repeat OAuth logins receive sign-in alerts rather than repeat onboarding emails.
const welcomedRecipients = new Set<string>();
const MAX_WELCOMED = 10_000;

export function clearWelcomedRecipientsForTest(): void {
  welcomedRecipients.clear();
}

export async function notifyOAuthSignIn(input: {
  readonly email: string;
  readonly name?: string;
  readonly providerLabel: string;
  readonly appUrl: string;
}): Promise<void> {
  if (!isResendConfigured()) return;
  const normalized = input.email.trim().toLowerCase();
  if (!normalized) return;

  const isFirstSeen = !welcomedRecipients.has(normalized);
  if (isFirstSeen) {
    if (welcomedRecipients.size >= MAX_WELCOMED) {
      const oldest = welcomedRecipients.values().next().value;
      if (oldest) welcomedRecipients.delete(oldest);
    }
    welcomedRecipients.add(normalized);
  }

  try {
    const res = isFirstSeen
      ? await sendTemplateEmail('welcome', normalized, {
          name: input.name,
          method: input.providerLabel,
          appUrl: input.appUrl,
        })
      : await sendTemplateEmail('signInAlert', normalized, {
          name: input.name,
          method: input.providerLabel,
          timestampIso: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
          appUrl: input.appUrl,
        });
    if (!res.ok) {
      log.warn('OAuth notification email failed', {
        reason: res.reason,
        message: res.message,
        recipient: maskAccountForLog(normalized),
        provider: input.providerLabel,
      });
    }
  } catch (error) {
    log.warn('OAuth notification threw unexpected error', {
      recipient: maskAccountForLog(normalized),
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
