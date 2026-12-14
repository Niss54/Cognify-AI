import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isResendConfigured, resolveResendConfig } from '@/lib/server/email/config';
import { isValidEmailAddress, sendEmail, sendTemplateEmail } from '@/lib/server/email/client';
import {
  EMAIL_TEMPLATE_NAMES,
  renderEmailTemplate,
  safeEmailUrl,
  sampleEmailProps,
} from '@/lib/server/email/templates';
import { GET as getEmailStatus } from '@/app/api/email/status/route';
import { GET as getEmailPreview } from '@/app/api/email/preview/route';
import { POST as postEmailSend } from '@/app/api/email/send/route';

vi.mock('@/lib/server/identity/resolve', () => ({
  resolveRequestOwner: vi.fn(async () => ({
    ok: true,
    principal: {
      ownerId: 'anon:guest-1',
      kind: 'anonymous',
      roles: new Set(),
      assurance: 'anonymous',
      channel: 'anonymous',
    },
  })),
}));

const BASE_URL = 'https://cognify-ai-production.up.railway.app';

describe('Resend email configuration', () => {
  it('detects configured vs unconfigured environments', () => {
    expect(isResendConfigured({})).toBe(false);
    expect(isResendConfigured({ RESEND_API_KEY: 're_test' })).toBe(false);
    expect(
      isResendConfigured({
        RESEND_API_KEY: 're_test',
        RESEND_FROM_EMAIL: 'Cognify AI <no-reply@mail.example.com>',
      }),
    ).toBe(true);
    expect(resolveResendConfig({})).toBeNull();
  });

  it('rejects CRLF characters in Resend header configuration', () => {
    expect(() =>
      resolveResendConfig({
        RESEND_API_KEY: 're_test\r\nX-Evil: 1',
        RESEND_FROM_EMAIL: 'no-reply@mail.example.com',
      }),
    ).toThrow(/newline/i);
    expect(() =>
      resolveResendConfig({
        RESEND_API_KEY: 're_test',
        RESEND_FROM_EMAIL: 'no-reply@mail.example.com\nBcc:evil@example.com',
      }),
    ).toThrow(/newline/i);
    expect(() =>
      resolveResendConfig({
        RESEND_API_KEY: 're_test',
        RESEND_FROM_EMAIL: 'no-reply@mail.example.com',
        RESEND_REPLY_TO: 'reply@example.com\r\n',
      }),
    ).toThrow(/newline/i);
  });
});

describe('email templates and sanitization', () => {
  it('renders all 7 classic templates with HTML, plain text, policy links, and Unsubscribe link', () => {
    expect(EMAIL_TEMPLATE_NAMES).toEqual([
      'welcome',
      'verifyEmail',
      'passwordReset',
      'signInAlert',
      'courseReady',
      'learningUpdate',
      'day3FollowUp',
    ]);
    for (const template of EMAIL_TEMPLATE_NAMES) {
      const rendered = renderEmailTemplate(template, sampleEmailProps(template, BASE_URL));
      expect(rendered.subject.length).toBeGreaterThan(5);
      expect(rendered.html).toContain('Cognify AI');
      expect(rendered.html).toContain(`${BASE_URL}/privacy`);
      expect(rendered.html).toContain(`${BASE_URL}/terms`);
      expect(rendered.html).toContain('Unsubscribe');
      expect(rendered.text).toContain('Unsubscribe');
      expect(rendered.text.length).toBeGreaterThan(20);
    }
  });

  it('escapes HTML/XSS payloads and rejects unsafe URL schemes', () => {
    expect(safeEmailUrl('javascript:alert(1)', BASE_URL)).toBe(BASE_URL);
    expect(safeEmailUrl('data:text/html,<script>', BASE_URL)).toBe(BASE_URL);
    expect(safeEmailUrl('http://insecure.example.com/reset', BASE_URL)).toBe(BASE_URL);
    expect(safeEmailUrl('http://localhost:3000/reset', BASE_URL)).toBe(
      'http://localhost:3000/reset',
    );

    const rendered = renderEmailTemplate('courseReady', {
      name: '<script>alert(1)</script>',
      appUrl: BASE_URL,
      courseTitle: '<b>Physics</b>\r\nBcc:evil@example.com',
      courseUrl: 'javascript:alert(2)',
      highlights: ['<img src=x onerror=alert(3)>'],
    });
    expect(rendered.html).not.toContain('<script>');
    expect(rendered.html).not.toContain('<img src=x');
    expect(rendered.html).not.toContain('javascript:');
    expect(rendered.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(rendered.subject).not.toMatch(/[\r\n]/);
  });
});

describe('Resend email client', () => {
  it('validates recipient addresses strictly', () => {
    expect(isValidEmailAddress('student@example.com')).toBe(true);
    expect(isValidEmailAddress('bad-email')).toBe(false);
    expect(isValidEmailAddress('a@b.c\r\nBcc:x@y.com')).toBe(false);
    expect(isValidEmailAddress('<student@example.com>')).toBe(false);
  });

  it('returns not-configured without calling fetch when keys are missing', async () => {
    const fetchMock = vi.fn();
    const res = await sendEmail(
      { to: 'a@example.com', subject: 'Hi', html: '<p>Hi</p>', text: 'Hi' },
      { env: {}, fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(res).toMatchObject({ ok: false, reason: 'not-configured' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts expected Resend payload and handles provider failures', async () => {
    const fetchOk = vi.fn(async () => new Response(JSON.stringify({ id: 'msg_123' }), { status: 200 }));
    const env = {
      RESEND_API_KEY: 're_test_key',
      RESEND_FROM_EMAIL: 'Cognify AI <no-reply@mail.example.com>',
      RESEND_REPLY_TO: 'support@example.com',
      COGNIFY_PUBLIC_URL: BASE_URL,
    };
    const okRes = await sendTemplateEmail(
      'welcome',
      'student@example.com',
      { name: 'Aarav', method: 'Email & Password' },
      { env, fetchImpl: fetchOk as unknown as typeof fetch },
    );
    expect(okRes).toEqual({ ok: true, id: 'msg_123' });
    expect(fetchOk).toHaveBeenCalledTimes(1);
    const [url, init] = fetchOk.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test_key');
    const body = JSON.parse(String(init.body));
    expect(body.from).toBe('Cognify AI <no-reply@mail.example.com>');
    expect(body.to).toEqual(['student@example.com']);
    expect(body.reply_to).toBe('support@example.com');
    expect(body.tags).toEqual([{ name: 'template', value: 'welcome' }]);

    const fetchErr = vi.fn(async () => new Response('forbidden', { status: 403 }));
    const errRes = await sendEmail(
      { to: 'student@example.com', subject: 'Hello', html: '<p>Hello</p>', text: 'Hello' },
      { env, fetchImpl: fetchErr as unknown as typeof fetch },
    );
    expect(errRes).toMatchObject({ ok: false, reason: 'provider-error' });

    const fetchThrow = vi.fn(async () => {
      throw new Error('offline');
    });
    const netRes = await sendEmail(
      { to: 'student@example.com', subject: 'Hello', html: '<p>Hello</p>', text: 'Hello' },
      { env, fetchImpl: fetchThrow as unknown as typeof fetch },
    );
    expect(netRes).toMatchObject({ ok: false, reason: 'provider-error' });
  });
});

describe('email API routes', () => {
  beforeEach(() => {
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
  });

  it('reports status without leaking secrets', async () => {
    const res = await getEmailStatus();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ configured: false, templates: EMAIL_TEMPLATE_NAMES });
  });

  it('serves CSP-hardened HTML and plain-text previews and rejects unknown templates', async () => {
    const htmlRes = await getEmailPreview(
      new NextRequest(`${BASE_URL}/api/email/preview?template=welcome`),
    );
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(htmlRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await htmlRes.text()).toContain('Welcome to Cognify AI');

    const textRes = await getEmailPreview(
      new NextRequest(`${BASE_URL}/api/email/preview?template=verifyEmail&format=text`),
    );
    expect(textRes.status).toBe(200);
    expect(textRes.headers.get('content-type')).toContain('text/plain');

    const badRes = await getEmailPreview(
      new NextRequest(`${BASE_URL}/api/email/preview?template=does-not-exist`),
    );
    expect(badRes.status).toBe(400);
  });

  it('refuses /api/email/send for anonymous callers', async () => {
    const req = new NextRequest(`${BASE_URL}/api/email/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template: 'welcome', name: 'Guest' }),
    });
    const res = await postEmailSend(req);
    expect(res.status).toBe(401);
  });
});
