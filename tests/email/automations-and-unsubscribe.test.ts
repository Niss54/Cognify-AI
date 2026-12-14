import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildUnsubscribeUrl,
  clearUnsubscribesForTest,
  createUnsubscribeToken,
  isEmailUnsubscribed,
  resubscribeEmail,
  unsubscribeEmail,
  verifyUnsubscribeToken,
} from '@/lib/server/email/preferences';
import {
  clearAutomationRecordsForTest,
  enrollUserForEmailAutomations,
  getAutomationRecord,
  runDueEmailAutomations,
} from '@/lib/server/email/automations';
import { sendTemplateEmail } from '@/lib/server/email/client';
import { clearEmailSuppressionsForTest } from '@/lib/server/email/webhook';
import { GET as getUnsubscribe, POST as postUnsubscribe } from '@/app/api/email/unsubscribe/route';
import { POST as postRunAutomations } from '@/app/api/email/automations/run/route';

const ORIGIN = 'https://cognifier.in';
const SECRET = 'email-unsubscribe-secret-with-entropy-12345';
const CRON_SECRET = 'cron-automation-secret-with-entropy-67890';
const ENV: NodeJS.ProcessEnv = {
  RESEND_API_KEY: 're_test_key',
  RESEND_FROM_EMAIL: 'Cognify AI <no-reply@mail.cognifier.in>',
  COGNIFY_PUBLIC_URL: ORIGIN,
  EMAIL_UNSUBSCRIBE_SECRET: SECRET,
};

describe('email unsubscribe tokens and preferences', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    clearUnsubscribesForTest();
    clearEmailSuppressionsForTest();
    process.env.EMAIL_UNSUBSCRIBE_SECRET = SECRET;
    process.env.COGNIFY_PUBLIC_URL = ORIGIN;
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('creates and verifies signed unsubscribe tokens and rejects tampered tokens', () => {
    const token = createUnsubscribeToken('Student@Cognifier.in', ENV);
    expect(token).toBeTruthy();
    expect(verifyUnsubscribeToken(token!, ENV)).toEqual({
      ok: true,
      email: 'student@cognifier.in',
    });
    expect(verifyUnsubscribeToken(`${token!}a`, ENV)).toEqual({
      ok: false,
      reason: 'invalid-token',
    });
    expect(verifyUnsubscribeToken(token!, { EMAIL_UNSUBSCRIBE_SECRET: 'other-secret-1234567' })).toEqual({
      ok: false,
      reason: 'invalid-token',
    });
    expect(verifyUnsubscribeToken(token!, {})).toEqual({
      ok: false,
      reason: 'not-configured',
    });
    const url = buildUnsubscribeUrl('student@cognifier.in', ORIGIN, ENV);
    expect(url).toContain(`${ORIGIN}/api/email/unsubscribe?token=`);
  });

  it('supports RFC 8058 one-click POST, GET confirmation redirect, and resubscribe', async () => {
    const token = createUnsubscribeToken('reader@example.com', ENV)!;

    const getRedirect = await getUnsubscribe(
      new NextRequest(`${ORIGIN}/api/email/unsubscribe?token=${encodeURIComponent(token)}`),
    );
    expect(getRedirect.status).toBe(303);
    expect(getRedirect.headers.get('location')).toContain('/unsubscribe?token=');
    expect(isEmailUnsubscribed('reader@example.com')).toBe(false);

    const oneClick = await postUnsubscribe(
      new NextRequest(`${ORIGIN}/api/email/unsubscribe?token=${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'List-Unsubscribe=One-Click',
      }),
    );
    expect(oneClick.status).toBe(200);
    expect(isEmailUnsubscribed('reader@example.com')).toBe(true);

    const statusJson = await getUnsubscribe(
      new NextRequest(
        `${ORIGIN}/api/email/unsubscribe?format=json&token=${encodeURIComponent(token)}`,
      ),
    );
    expect(statusJson.status).toBe(200);
    expect(await statusJson.json()).toEqual({
      ok: true,
      emailMasked: 'r***@example.com',
      unsubscribed: true,
    });

    const resub = await postUnsubscribe(
      new NextRequest(`${ORIGIN}/api/email/unsubscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, action: 'resubscribe' }),
      }),
    );
    expect(resub.status).toBe(200);
    expect(isEmailUnsubscribed('reader@example.com')).toBe(false);

    const forged = await postUnsubscribe(
      new NextRequest(`${ORIGIN}/api/email/unsubscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: 'v1.Zm9vQGJhci5jb20.bad' }),
      }),
    );
    expect(forged.status).toBe(401);
  });

  it('includes List-Unsubscribe headers, blocks non-security sends when unsubscribed, and still sends security alerts', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: 'msg_ok' }), { status: 200 }));

    const welcomeRes = await sendTemplateEmail(
      'welcome',
      'user@example.com',
      { name: 'Aarav' },
      { env: ENV, fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(welcomeRes.ok).toBe(true);
    const body = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    expect(body.headers['List-Unsubscribe']).toContain(`${ORIGIN}/api/email/unsubscribe?token=`);
    expect(body.headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
    expect(body.html).toContain('Unsubscribe');
    expect(body.text).toContain('Unsubscribe');

    unsubscribeEmail('user@example.com');
    const digestBlocked = await sendTemplateEmail(
      'day3FollowUp',
      'user@example.com',
      { name: 'Aarav' },
      { env: ENV, fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(digestBlocked).toMatchObject({ ok: false, reason: 'unsubscribed' });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const securityAllowed = await sendTemplateEmail(
      'passwordReset',
      'user@example.com',
      { resetUrl: `${ORIGIN}/reset-password?token=abc` },
      { env: ENV, fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(securityAllowed.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    resubscribeEmail('user@example.com');
    const digestResumed = await sendTemplateEmail(
      'day3FollowUp',
      'user@example.com',
      { name: 'Aarav' },
      { env: ENV, fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(digestResumed.ok).toBe(true);
  });
});

describe('Day-3 follow-up and weekly digest automations', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    clearAutomationRecordsForTest();
    clearUnsubscribesForTest();
    clearEmailSuppressionsForTest();
    process.env.CRON_SECRET = CRON_SECRET;
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.RESEND_FROM_EMAIL = 'Cognify AI <no-reply@mail.cognifier.in>';
    process.env.COGNIFY_PUBLIC_URL = ORIGIN;
    process.env.EMAIL_UNSUBSCRIBE_SECRET = SECRET;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('sends Day-3 once after 3 days, weekly digest after 7 days, and skips unsubscribed users', async () => {
    const start = 1_700_000_000_000;
    const day = 24 * 60 * 60 * 1000;
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: 'msg_auto' }), { status: 200 }));

    enrollUserForEmailAutomations({ email: 'active@example.com', name: 'Neha', appUrl: ORIGIN, nowMs: start });
    enrollUserForEmailAutomations({ email: 'optedout@example.com', name: 'Riya', appUrl: ORIGIN, nowMs: start });
    unsubscribeEmail('optedout@example.com');

    expect(
      await runDueEmailAutomations({
        nowMs: start + 2 * day,
        env: ENV,
        fetchImpl: fetchMock as unknown as typeof fetch,
      }),
    ).toEqual({ checked: 2, day3Sent: 0, weeklySent: 0, skipped: 0, failed: 0 });

    expect(
      await runDueEmailAutomations({
        nowMs: start + 3 * day + 1000,
        env: ENV,
        fetchImpl: fetchMock as unknown as typeof fetch,
      }),
    ).toEqual({ checked: 2, day3Sent: 1, weeklySent: 0, skipped: 1, failed: 0 });
    expect(getAutomationRecord('active@example.com')?.day3DueAtMs).toBeNull();

    expect(
      await runDueEmailAutomations({
        nowMs: start + 7 * day + 1000,
        env: ENV,
        fetchImpl: fetchMock as unknown as typeof fetch,
      }),
    ).toEqual({ checked: 2, day3Sent: 0, weeklySent: 1, skipped: 1, failed: 0 });
    expect(getAutomationRecord('active@example.com')?.weeklyNextDueAtMs).toBe(
      start + 14 * day + 1000,
    );
  });

  it('protects /api/email/automations/run with CRON_SECRET header', async () => {
    delete process.env.CRON_SECRET;
    expect(
      (await postRunAutomations(new NextRequest(`${ORIGIN}/api/email/automations/run`, { method: 'POST' }))).status,
    ).toBe(503);

    process.env.CRON_SECRET = CRON_SECRET;
    expect(
      (
        await postRunAutomations(
          new NextRequest(`${ORIGIN}/api/email/automations/run`, {
            method: 'POST',
            headers: { 'x-cognify-cron-secret': 'wrong-secret' },
          }),
        )
      ).status,
    ).toBe(401);

    const okRes = await postRunAutomations(
      new NextRequest(`${ORIGIN}/api/email/automations/run`, {
        method: 'POST',
        headers: { 'x-cognify-cron-secret': CRON_SECRET },
      }),
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({
      ok: true,
      checked: 0,
      day3Sent: 0,
      weeklySent: 0,
      skipped: 0,
      failed: 0,
    });
  });
});
