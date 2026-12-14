import 'server-only';

export interface ResendConfig {
  readonly apiKey: string;
  readonly from: string;
  readonly replyTo?: string;
  readonly publicUrl: string;
}

const CRLF_RE = /[\r\n]/;

function safePublicUrl(raw: string | undefined): string {
  const candidate = raw?.trim();
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname))) {
        return parsed.origin;
      }
    } catch {
      // fall through to default
    }
  }
  return 'https://cognify-ai-production.up.railway.app';
}

export function isResendConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.RESEND_API_KEY?.trim() && env.RESEND_FROM_EMAIL?.trim());
}

export function resolveResendConfig(env: NodeJS.ProcessEnv = process.env): ResendConfig | null {
  const rawApiKey = env.RESEND_API_KEY;
  const rawFrom = env.RESEND_FROM_EMAIL;
  const rawReplyTo = env.RESEND_REPLY_TO;
  if (rawApiKey && CRLF_RE.test(rawApiKey)) {
    throw new Error('Invalid newline character in RESEND_API_KEY.');
  }
  if (rawFrom && CRLF_RE.test(rawFrom)) {
    throw new Error('Invalid newline character in RESEND_FROM_EMAIL.');
  }
  if (rawReplyTo && CRLF_RE.test(rawReplyTo)) {
    throw new Error('Invalid newline character in RESEND_REPLY_TO.');
  }
  const apiKey = rawApiKey?.trim();
  const from = rawFrom?.trim();
  if (!apiKey || !from) return null;
  const replyTo = rawReplyTo?.trim() || undefined;
  return {
    apiKey,
    from,
    replyTo,
    publicUrl: safePublicUrl(env.COGNIFY_PUBLIC_URL),
  };
}
