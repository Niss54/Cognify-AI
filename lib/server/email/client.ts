import 'server-only';
import { resolveResendConfig } from './config';
import {
  buildUnsubscribeUrl,
  isEmailUnsubscribed,
  type EmailCategory,
} from './preferences';
import { isEmailSuppressed } from './webhook';
import {
  renderEmailTemplate,
  safeEmailUrl,
  type EmailTemplateName,
  type EmailTemplatePropsMap,
} from './templates';

const EMAIL_RE = /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]{2,}$/;
const CRLF_RE = /[\r\n]/;

export interface SendEmailInput {
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly replyTo?: string;
  readonly tags?: ReadonlyArray<{ readonly name: string; readonly value: string }>;
  readonly category?: EmailCategory;
  readonly unsubscribeUrl?: string;
}

export type SendEmailResult =
  | { readonly ok: true; readonly id: string }
  | {
      readonly ok: false;
      readonly reason:
        | 'not-configured'
        | 'invalid-input'
        | 'suppressed'
        | 'unsubscribed'
        | 'provider-error';
      readonly message: string;
    };

function categoryForTemplate(template: EmailTemplateName): EmailCategory {
  if (template === 'verifyEmail' || template === 'passwordReset' || template === 'signInAlert') {
    return 'security';
  }
  if (template === 'day3FollowUp' || template === 'learningUpdate') {
    return 'digest';
  }
  return 'transactional';
}

export function isValidEmailAddress(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length <= 254 && !CRLF_RE.test(trimmed) && EMAIL_RE.test(trimmed);
}

export async function sendEmail(
  input: SendEmailInput,
  options: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch } = {},
): Promise<SendEmailResult> {
  const config = resolveResendConfig(options.env ?? process.env);
  if (!config) {
    return {
      ok: false,
      reason: 'not-configured',
      message: 'Set RESEND_API_KEY and RESEND_FROM_EMAIL to enable email delivery.',
    };
  }

  const to = input.to.trim();
  const subject = input.subject.trim();
  const replyTo = input.replyTo?.trim() || config.replyTo;

  if (!isValidEmailAddress(to)) {
    return { ok: false, reason: 'invalid-input', message: 'Invalid recipient email address.' };
  }
  if (!subject || subject.length > 200 || CRLF_RE.test(subject)) {
    return { ok: false, reason: 'invalid-input', message: 'Invalid email subject.' };
  }
  if (replyTo && !isValidEmailAddress(replyTo)) {
    return { ok: false, reason: 'invalid-input', message: 'Invalid reply-to email address.' };
  }
  if (isEmailSuppressed(to)) {
    return {
      ok: false,
      reason: 'suppressed',
      message: 'Recipient email is suppressed after a previous bounce or spam complaint.',
    };
  }
  const category = input.category ?? 'transactional';
  if (category !== 'security' && isEmailUnsubscribed(to)) {
    return {
      ok: false,
      reason: 'unsubscribed',
      message: 'Recipient has unsubscribed from non-security Cognify AI emails.',
    };
  }

  const unsubUrl = input.unsubscribeUrl
    ? safeEmailUrl(input.unsubscribeUrl, '')
    : buildUnsubscribeUrl(to, config.publicUrl, options.env ?? process.env);
  const customHeaders =
    unsubUrl && !CRLF_RE.test(unsubUrl)
      ? {
          'List-Unsubscribe': `<${unsubUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        }
      : undefined;

  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.from,
        to: [to],
        subject,
        html: input.html,
        text: input.text,
        ...(replyTo ? { reply_to: replyTo } : {}),
        ...(input.tags && input.tags.length > 0 ? { tags: input.tags } : {}),
        ...(customHeaders ? { headers: customHeaders } : {}),
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return {
        ok: false,
        reason: 'provider-error',
        message: `Resend API returned HTTP ${response.status}.`,
      };
    }

    const data = (await response.json().catch(() => ({}))) as { id?: unknown };
    return {
      ok: true,
      id: typeof data.id === 'string' ? data.id : 'sent',
    };
  } catch {
    return {
      ok: false,
      reason: 'provider-error',
      message: 'Failed to reach Resend email service.',
    };
  }
}

export async function sendTemplateEmail<K extends EmailTemplateName>(
  template: K,
  to: string,
  props: Omit<EmailTemplatePropsMap[K], 'appUrl'> & { appUrl?: string },
  options: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch } = {},
): Promise<SendEmailResult> {
  const config = resolveResendConfig(options.env ?? process.env);
  if (!config) {
    return {
      ok: false,
      reason: 'not-configured',
      message: 'Set RESEND_API_KEY and RESEND_FROM_EMAIL to enable email delivery.',
    };
  }
  const appUrl = props.appUrl ?? config.publicUrl;
  const category = categoryForTemplate(template);
  const unsubscribeUrl = buildUnsubscribeUrl(to, appUrl, options.env ?? process.env);
  const rendered = renderEmailTemplate(
    template,
    {
      ...props,
      appUrl,
    } as EmailTemplatePropsMap[K],
    {
      unsubscribeUrl,
      isSecurityEmail: category === 'security',
    },
  );

  return sendEmail(
    {
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      category,
      unsubscribeUrl,
      tags: [{ name: 'template', value: template }],
    },
    options,
  );
}
