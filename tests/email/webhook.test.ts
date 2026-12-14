import { createHmac } from 'node:crypto';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearEmailSuppressionsForTest,
  extractSvixHeaders,
  isEmailSuppressed,
  maskEmailForLog,
  verifyResendWebhookSignature,
} from '@/lib/server/email/webhook';
import { sendEmail } from '@/lib/server/email/client';
import { POST as postResendWebhook } from '@/app/api/webhooks/resend/route';

const RAW_KEY = Buffer.from('super-secret-resend-webhook-key-32b').toString('base64');
const WHSEC = `whsec_${RAW_KEY}`;
const WEBHOOK_URL = 'https://cognifier.in/api/webhooks/resend';

function sign(rawBody: string, id: string, timestamp: string, base64Key = RAW_KEY): string {
  const digest = createHmac('sha256', Buffer.from(base64Key, 'base64'))
    .update(`${id}.${timestamp}.${rawBody}`, 'utf8')
    .digest('base64');
  return `v1,${digest}`;
}

function makeWebhookRequest(rawBody: string, headers: Record<string, string>) {
  return new NextRequest(WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: rawBody,
  });
}

describe('Resend webhook signature verification', () => {
  it('verifies valid v1 signatures including rotated multi-signature headers', () => {
    const body = JSON.stringify({ type: 'email.delivered', data: { email_id: 'em_1' } });
    const nowSec = Math.floor(Date.now() / 1000);
    const ts = String(nowSec);
    const validSig = sign(body, 'msg_1', ts);

    expect(
      verifyResendWebhookSignature(
        body,
        { id: 'msg_1', timestamp: ts, signature: validSig },
        { secret: WHSEC, nowMs: nowSec * 1000 },
      ),
    ).toEqual({ ok: true });

    expect(
      verifyResendWebhookSignature(
        body,
        { id: 'msg_1', timestamp: ts, signature: `v1,invalid== ${validSig}` },
        { secret: WHSEC, nowMs: nowSec * 1000 },
      ),
    ).toEqual({ ok: true });
  });

  it('rejects missing secret, missing headers, stale timestamps, and forged signatures', () => {
    const body = '{"type":"email.sent","data":{}}';
    const nowSec = 1_700_000_000;
    const freshTs = String(nowSec);
    const staleTs = String(nowSec - 600);

    expect(verifyResendWebhookSignature(body, null, { secret: '' })).toEqual({
      ok: false,
      reason: 'not-configured',
    });
    expect(verifyResendWebhookSignature(body, null, { secret: WHSEC })).toEqual({
      ok: false,
      reason: 'missing-headers',
    });
    expect(
      verifyResendWebhookSignature(
        body,
        { id: 'msg_2', timestamp: staleTs, signature: sign(body, 'msg_2', staleTs) },
        { secret: WHSEC, nowMs: nowSec * 1000 },
      ),
    ).toEqual({ ok: false, reason: 'invalid-timestamp' });
    expect(
      verifyResendWebhookSignature(
        body,
        { id: 'msg_3', timestamp: freshTs, signature: 'v1,Zm9yZ2Vk' },
        { secret: WHSEC, nowMs: nowSec * 1000 },
      ),
    ).toEqual({ ok: false, reason: 'invalid-signature' });
  });

  it('extracts svix headers and masks emails for logs', () => {
    const headers = new Headers({
      'svix-id': 'msg_abc',
      'svix-timestamp': '1700000000',
      'svix-signature': 'v1,abc',
    });
    expect(extractSvixHeaders(headers)).toEqual({
      id: 'msg_abc',
      timestamp: '1700000000',
      signature: 'v1,abc',
    });
    expect(maskEmailForLog('student@cognifier.in')).toBe('s***@cognifier.in');
    expect(maskEmailForLog('invalid')).toBe('[redacted]');
  });
});

describe('POST /api/webhooks/resend', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    clearEmailSuppressionsForTest();
    process.env.RESEND_WEBHOOK_SECRET = WHSEC;
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('fails closed with 503 when RESEND_WEBHOOK_SECRET is unset and 401 on bad signatures', async () => {
    delete process.env.RESEND_WEBHOOK_SECRET;
    const unconf = await postResendWebhook(makeWebhookRequest('{}', {}));
    expect(unconf.status).toBe(503);

    process.env.RESEND_WEBHOOK_SECRET = WHSEC;
    const bad = await postResendWebhook(
      makeWebhookRequest('{"type":"email.delivered","data":{}}', {
        'svix-id': 'msg_bad',
        'svix-timestamp': String(Math.floor(Date.now() / 1000)),
        'svix-signature': 'v1,bad',
      }),
    );
    expect(bad.status).toBe(401);
  });

  it('suppresses hard bounces and complaints, skips transient bounces, and blocks future sends', async () => {
    const nowTs = String(Math.floor(Date.now() / 1000));

    const bounceBody = JSON.stringify({
      type: 'email.bounced',
      data: {
        email_id: 'em_bounce',
        to: ['hardbounce@example.com'],
        bounce: { type: 'Permanent' },
      },
    });
    const bounceRes = await postResendWebhook(
      makeWebhookRequest(bounceBody, {
        'svix-id': 'msg_b1',
        'svix-timestamp': nowTs,
        'svix-signature': sign(bounceBody, 'msg_b1', nowTs),
      }),
    );
    expect(bounceRes.status).toBe(200);
    expect(await bounceRes.json()).toEqual({
      ok: true,
      received: 'email.bounced',
      suppressedCount: 1,
    });
    expect(isEmailSuppressed('HARDBOUNCE@example.com')).toBe(true);

    const softBody = JSON.stringify({
      type: 'email.bounced',
      data: {
        email_id: 'em_soft',
        to: ['soft@example.com'],
        bounce: { type: 'Transient' },
      },
    });
    const softRes = await postResendWebhook(
      makeWebhookRequest(softBody, {
        'svix-id': 'msg_s1',
        'svix-timestamp': nowTs,
        'svix-signature': sign(softBody, 'msg_s1', nowTs),
      }),
    );
    expect(softRes.status).toBe(200);
    expect(await softRes.json()).toEqual({
      ok: true,
      received: 'email.bounced',
      suppressedCount: 0,
    });
    expect(isEmailSuppressed('soft@example.com')).toBe(false);

    const complaintBody = JSON.stringify({
      type: 'email.complained',
      data: { email_id: 'em_comp', to: ['spam@example.com'] },
    });
    const compRes = await postResendWebhook(
      makeWebhookRequest(complaintBody, {
        'svix-id': 'msg_c1',
        'svix-timestamp': nowTs,
        'svix-signature': sign(complaintBody, 'msg_c1', nowTs),
      }),
    );
    expect(compRes.status).toBe(200);
    expect(isEmailSuppressed('spam@example.com')).toBe(true);

    const fetchMock = vi.fn();
    const blocked = await sendEmail(
      { to: 'hardbounce@example.com', subject: 'Hi', html: '<p>Hi</p>', text: 'Hi' },
      {
        env: {
          RESEND_API_KEY: 're_test',
          RESEND_FROM_EMAIL: 'Cognify AI <no-reply@mail.cognifier.in>',
        },
        fetchImpl: fetchMock as unknown as typeof fetch,
      },
    );
    expect(blocked).toMatchObject({ ok: false, reason: 'suppressed' });
    expect(fetchMock).not.toHaveBeenCalled();

    const deliveredBody = JSON.stringify({
      type: 'email.delivered',
      data: { email_id: 'em_ok', to: ['happy@example.com'] },
    });
    const delRes = await postResendWebhook(
      makeWebhookRequest(deliveredBody, {
        'svix-id': 'msg_d1',
        'svix-timestamp': nowTs,
        'svix-signature': sign(deliveredBody, 'msg_d1', nowTs),
      }),
    );
    expect(delRes.status).toBe(200);
    expect(isEmailSuppressed('happy@example.com')).toBe(false);
  });

  it('returns 400 on malformed JSON or missing event type, and 200 ignored for non-email Resend events', async () => {
    const nowTs = String(Math.floor(Date.now() / 1000));
    const badJson = '{broken';
    const r1 = await postResendWebhook(
      makeWebhookRequest(badJson, {
        'svix-id': 'msg_j1',
        'svix-timestamp': nowTs,
        'svix-signature': sign(badJson, 'msg_j1', nowTs),
      }),
    );
    expect(r1.status).toBe(400);

    const missingType = JSON.stringify({ data: {} });
    const r2 = await postResendWebhook(
      makeWebhookRequest(missingType, {
        'svix-id': 'msg_e1',
        'svix-timestamp': nowTs,
        'svix-signature': sign(missingType, 'msg_e1', nowTs),
      }),
    );
    expect(r2.status).toBe(400);

    const contactEvent = JSON.stringify({ type: 'contact.created', data: { id: 'cnt_1' } });
    const r3 = await postResendWebhook(
      makeWebhookRequest(contactEvent, {
        'svix-id': 'msg_e2',
        'svix-timestamp': nowTs,
        'svix-signature': sign(contactEvent, 'msg_e2', nowTs),
      }),
    );
    expect(r3.status).toBe(200);
    expect(await r3.json()).toEqual({
      ok: true,
      received: 'contact.created',
      ignored: true,
      suppressedCount: 0,
    });
  });
});
