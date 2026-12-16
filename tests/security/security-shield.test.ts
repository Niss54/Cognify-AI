import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addClientStrike,
  checkAccountLockout,
  checkClientRateLimit,
  classifyApiRateLimitTier,
  clearAccountAuthFailures,
  getSecurityTelemetry,
  isSuspiciousProbePath,
  maskAccountForLog,
  maskIpForLog,
  RATE_LIMIT_RULES,
  recordAccountAuthFailure,
  resetSecurityShieldForTest,
  resolveTrustedClientIp,
} from '@/lib/server/security-shield';
import { GET as getSecurityStatus } from '@/app/api/security/status/route';
import { middleware } from '@/middleware';

describe('security-shield classification and probe detection', () => {
  beforeEach(() => {
    resetSecurityShieldForTest();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('detects common credential and vulnerability scanner paths', () => {
    expect(isSuspiciousProbePath('/.env')).toBe(true);
    expect(isSuspiciousProbePath('/.env.local')).toBe(true);
    expect(isSuspiciousProbePath('/.git/config')).toBe(true);
    expect(isSuspiciousProbePath('/wp-admin/setup-config.php')).toBe(true);
    expect(isSuspiciousProbePath('/wp-login.php')).toBe(true);
    expect(isSuspiciousProbePath('/phpmyadmin/')).toBe(true);
    expect(isSuspiciousProbePath('/xmlrpc.php')).toBe(true);
    expect(isSuspiciousProbePath('/api/health')).toBe(false);
    expect(isSuspiciousProbePath('/workspace')).toBe(false);
    expect(isSuspiciousProbePath('/login')).toBe(false);
  });

  it('assigns tiered API rate limits and exempts signed webhook/health/cron routes', () => {
    expect(classifyApiRateLimitTier('/api/health')).toBeNull();
    expect(classifyApiRateLimitTier('/api/webhooks/resend')).toBeNull();
    expect(classifyApiRateLimitTier('/api/email/automations/run')).toBeNull();
    expect(classifyApiRateLimitTier('/api/security/status')).toBeNull();
    expect(classifyApiRateLimitTier('/workspace')).toBeNull();

    expect(classifyApiRateLimitTier('/api/auth/email')?.tier).toBe('auth');
    expect(classifyApiRateLimitTier('/api/auth/google')?.tier).toBe('auth');
    expect(classifyApiRateLimitTier('/api/auth/session')?.tier).toBe('general-api');
    expect(classifyApiRateLimitTier('/api/email/send')?.tier).toBe('email');
    expect(classifyApiRateLimitTier('/api/generate')?.tier).toBe('expensive-ai');
    expect(classifyApiRateLimitTier('/api/agent/sessions')?.tier).toBe('expensive-ai');
    expect(classifyApiRateLimitTier('/api/stages')?.tier).toBe('general-api');
  });

  it('reads proxy IP headers only when TRUST_PROXY_HEADERS=true and masks PII', () => {
    const headers = new Headers({ 'x-forwarded-for': '203.0.113.42, 10.0.0.1' });
    expect(resolveTrustedClientIp(headers, {})).toBeNull();
    expect(resolveTrustedClientIp(headers, { TRUST_PROXY_HEADERS: 'true' })).toBe('203.0.113.42');
    expect(maskIpForLog('203.0.113.42')).toBe('203.0.*.*');
    expect(maskIpForLog('2001:db8:85a3::8a2e:370:7334')).toBe('2001:db8:****');
    expect(maskAccountForLog('Student@Cognifier.in')).toBe('s***@cognifier.in');
  });

  it('enforces per-tier sliding windows and quarantines clients after 6 strikes', () => {
    const t0 = 1_700_000_000_000;
    const rule = RATE_LIMIT_RULES.email; // 10 / 60s
    for (let i = 0; i < rule.limit; i += 1) {
      const ok = checkClientRateLimit('198.51.100.5', rule, '/api/email/send', t0 + i);
      expect(ok.allowed).toBe(true);
    }
    const blocked = checkClientRateLimit('198.51.100.5', rule, '/api/email/send', t0 + 100);
    expect(blocked.allowed).toBe(false);
    expect(blocked.quarantined).toBe(false);

    // 5 more strikes trigger 15-min quarantine.
    let last = addClientStrike('198.51.100.5', 4, 'probe-blocked', '/.env', t0 + 200);
    expect(last.quarantined).toBe(false);
    last = addClientStrike('198.51.100.5', 1, 'probe-blocked', '/.git/config', t0 + 300);
    expect(last.quarantined).toBe(true);

    const duringQuarantine = checkClientRateLimit(
      '198.51.100.5',
      RATE_LIMIT_RULES['general-api'],
      '/api/stages',
      t0 + 60_000,
    );
    expect(duringQuarantine.allowed).toBe(false);
    expect(duringQuarantine.quarantined).toBe(true);
    expect(getSecurityTelemetry(t0 + 60_000).activeQuarantinedIps).toBe(1);
  });

  it('does not auto-quarantine normal clients for simultaneous rate-limit hits in one burst', () => {
    const t0 = 1_700_000_000_000;
    const rule = RATE_LIMIT_RULES.email; // 10 / 60s
    for (let i = 0; i < rule.limit; i += 1) {
      checkClientRateLimit('198.51.100.6', rule, '/api/email/send', t0 + i);
    }
    for (let i = 0; i < 12; i += 1) {
      const blocked = checkClientRateLimit('198.51.100.6', rule, '/api/email/send', t0 + 100 + i);
      expect(blocked.allowed).toBe(false);
      expect(blocked.quarantined).toBe(false);
    }
    expect(getSecurityTelemetry(t0 + 500).activeQuarantinedIps).toBe(0);
  });

  it('locks accounts after 8 failed logins with cooldown-gated owner alert and clears on success', () => {
    const t0 = 1_700_000_000_000;
    for (let i = 0; i < 7; i += 1) {
      const fail = recordAccountAuthFailure('target@example.com', t0 + i * 1000);
      expect(fail.locked).toBe(false);
      expect(fail.shouldNotifyOwner).toBe(false);
    }
    const locked = recordAccountAuthFailure('target@example.com', t0 + 8000);
    expect(locked.locked).toBe(true);
    expect(locked.shouldNotifyOwner).toBe(true);
    expect(checkAccountLockout('target@example.com', t0 + 9000).locked).toBe(true);

    // Second failure during cooldown does not re-spam alert email.
    const lockedAgain = recordAccountAuthFailure('target@example.com', t0 + 10_000);
    expect(lockedAgain.locked).toBe(true);
    expect(lockedAgain.shouldNotifyOwner).toBe(false);

    clearAccountAuthFailures('target@example.com');
    expect(checkAccountLockout('target@example.com', t0 + 11_000).locked).toBe(false);
  });
});

describe('middleware and /api/security/status integration', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetSecurityShieldForTest();
    process.env.TRUST_PROXY_HEADERS = 'true';
    process.env.CRON_SECRET = 'security-telemetry-secret-with-entropy-123';
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('blocks scanner probes with 403 and rate-limits excessive API bursts with 429', async () => {
    const probeRes = await middleware(
      new NextRequest('https://cognifier.in/.env', {
        headers: { 'x-forwarded-for': '192.0.2.77' },
      }),
    );
    expect(probeRes.status).toBe(403);

    for (let i = 0; i < RATE_LIMIT_RULES.email.limit; i += 1) {
      const ok = await middleware(
        new NextRequest('https://cognifier.in/api/email/preview?template=welcome', {
          headers: { 'x-forwarded-for': '192.0.2.88' },
        }),
      );
      expect(ok.status).toBe(200);
      expect(ok.headers.get('X-RateLimit-Limit')).toBe('10');
    }
    const limited = await middleware(
      new NextRequest('https://cognifier.in/api/email/preview?template=welcome', {
        headers: { 'x-forwarded-for': '192.0.2.88' },
      }),
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBeTruthy();
  });

  it('protects /api/security/status with CRON_SECRET and masks telemetry subjects', async () => {
    delete process.env.CRON_SECRET;
    expect((await getSecurityStatus(new NextRequest('https://cognifier.in/api/security/status'))).status).toBe(503);

    process.env.CRON_SECRET = 'security-telemetry-secret-with-entropy-123';
    expect(
      (
        await getSecurityStatus(
          new NextRequest('https://cognifier.in/api/security/status', {
            headers: { 'x-cognify-cron-secret': 'wrong' },
          }),
        )
      ).status,
    ).toBe(401);

    addClientStrike('203.0.113.99', 3, 'probe-blocked', '/.env');
    const ok = await getSecurityStatus(
      new NextRequest('https://cognifier.in/api/security/status', {
        headers: { 'x-cognify-cron-secret': 'security-telemetry-secret-with-entropy-123' },
      }),
    );
    expect(ok.status).toBe(200);
    const json = await ok.json();
    expect(json.ok).toBe(true);
    expect(JSON.stringify(json)).not.toContain('203.0.113.99');
    expect(JSON.stringify(json)).toContain('203.0.*.*');
  });
});
