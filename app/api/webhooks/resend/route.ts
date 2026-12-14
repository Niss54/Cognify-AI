import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  extractSvixHeaders,
  maskEmailForLog,
  RESEND_WEBHOOK_EVENTS,
  suppressEmailRecipient,
  verifyResendWebhookSignature,
} from '@/lib/server/email/webhook';

export const runtime = 'nodejs';

const MAX_WEBHOOK_BYTES = 256 * 1024;

const resendEventSchema = z.object({
  type: z.string().min(1).max(120),
  created_at: z.string().optional(),
  data: z
    .object({
      email_id: z.string().optional(),
      to: z.union([z.array(z.string()), z.string()]).optional(),
      bounce: z
        .object({
          type: z.string().optional(),
          subType: z.string().optional(),
        })
        .passthrough()
        .optional(),
    })
    .passthrough()
    .optional(),
});

const SUPPORTED_EVENT_SET = new Set<string>(RESEND_WEBHOOK_EVENTS);

function extractRecipients(to: string[] | string | undefined): string[] {
  if (!to) return [];
  const raw = Array.isArray(to) ? to : [to];
  return raw.map((entry) => entry.trim()).filter((entry) => entry.includes('@'));
}

function isTransientBounce(bounceType: string | undefined): boolean {
  if (!bounceType) return false;
  return /^(transient|soft)$/i.test(bounceType.trim());
}

export async function POST(request: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' };
  const rawBody = await request.text();
  if (rawBody.length > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ ok: false, error: 'Payload too large.' }, { status: 413, headers });
  }

  const svixHeaders = extractSvixHeaders(request.headers);
  const verification = verifyResendWebhookSignature(rawBody, svixHeaders);
  if (!verification.ok) {
    const status = verification.reason === 'not-configured' ? 503 : 401;
    const message =
      verification.reason === 'not-configured'
        ? 'Resend webhook secret is not configured.'
        : 'Invalid webhook signature.';
    return NextResponse.json({ ok: false, error: message }, { status, headers });
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON payload.' }, { status: 400, headers });
  }

  const parsed = resendEventSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'Unsupported or malformed Resend webhook event.' },
      { status: 400, headers },
    );
  }

  const event = parsed.data;
  if (!SUPPORTED_EVENT_SET.has(event.type)) {
    console.info(
      JSON.stringify({
        scope: 'resend-webhook',
        event: event.type,
        ignored: true,
      }),
    );
    return NextResponse.json(
      { ok: true, received: event.type, ignored: true, suppressedCount: 0 },
      { status: 200, headers },
    );
  }

  const data = event.data ?? {};
  const recipients = extractRecipients(data.to);
  let suppressedCount = 0;

  if (event.type === 'email.complained') {
    for (const recipient of recipients) {
      suppressEmailRecipient(recipient, 'complained', data.email_id);
      suppressedCount += 1;
    }
  } else if (event.type === 'email.bounced' && !isTransientBounce(data.bounce?.type)) {
    for (const recipient of recipients) {
      suppressEmailRecipient(recipient, 'bounced', data.email_id);
      suppressedCount += 1;
    }
  }

  console.info(
    JSON.stringify({
      scope: 'resend-webhook',
      event: event.type,
      emailId: data.email_id ?? null,
      recipients: recipients.map(maskEmailForLog),
      suppressedCount,
    }),
  );

  return NextResponse.json(
    { ok: true, received: event.type, suppressedCount },
    { status: 200, headers },
  );
}
