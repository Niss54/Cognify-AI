/**
 * Edge-and-Node compatible security shield for Cognify AI.
 *
 * Scope & trade-offs:
 * - In-process per-instance state (bounded Maps + ring buffer). Move to Redis/PostgreSQL
 *   before running multiple Railway replicas.
 * - IP-based rate limiting and auto-quarantine apply ONLY when `TRUST_PROXY_HEADERS=true`
 *   (matching `lib/server/attempt-limiter.ts`), so untrusted direct deployments cannot
 *   self-DoS via spoofed or shared proxy headers.
 * - Probe/scanner blocking and per-account failed-login lockout always apply.
 * - Zero `node:*` imports so `middleware.ts` works safely on both Edge and Node runtimes.
 */

export type RateLimitTier = 'auth' | 'email' | 'expensive-ai' | 'general-api';

export interface RateLimitRule {
  readonly tier: RateLimitTier;
  readonly limit: number;
  readonly windowMs: number;
}

export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly tier: RateLimitTier;
  readonly limit: number;
  readonly remaining: number;
  readonly resetEpochSeconds: number;
  readonly retryAfterSeconds: number;
  readonly quarantined?: boolean;
}

export interface SecurityAuditEvent {
  readonly ts: string;
  readonly event:
    | 'probe-blocked'
    | 'rate-limited'
    | 'client-quarantined'
    | 'account-lockout'
    | 'account-suspicious';
  readonly tier?: RateLimitTier;
  readonly subject: string;
  readonly path?: string;
  readonly detail?: string;
}

export const RATE_LIMIT_RULES: Record<RateLimitTier, RateLimitRule> = {
  auth: { tier: 'auth', limit: 20, windowMs: 60_000 },
  email: { tier: 'email', limit: 10, windowMs: 60_000 },
  'expensive-ai': { tier: 'expensive-ai', limit: 40, windowMs: 60_000 },
  'general-api': { tier: 'general-api', limit: 180, windowMs: 60_000 },
};

const MAX_TRACKED_CLIENTS = 20_000;
const MAX_TRACKED_ACCOUNTS = 10_000;
const MAX_AUDIT_EVENTS = 200;

const STRIKE_WINDOW_MS = 10 * 60_000;
const RATE_LIMIT_STRIKE_COOLDOWN_MS = 10_000;
const QUARANTINE_STRIKE_THRESHOLD = 6;
const QUARANTINE_DURATION_MS = 15 * 60_000;

const ACCOUNT_FAIL_WINDOW_MS = 15 * 60_000;
const ACCOUNT_LOCKOUT_THRESHOLD = 8;
const ACCOUNT_LOCKOUT_MS = 15 * 60_000;
const ACCOUNT_ALERT_COOLDOWN_MS = 30 * 60_000;

const PROBE_PATH_RE =
  /(?:^|\/)(?:\.env(?:\.|$)|\.git(?:\/|$)|\.aws(?:\/|$)|\.htaccess$|\.htpasswd$|wp-admin(?:\/|$)|wp-login\.php$|wp-content(?:\/|$)|phpmyadmin(?:\/|$)|xmlrpc\.php$|cgi-bin(?:\/|$)|actuator(?:\/|$)|server-status$|vendor\/phpunit)/i;

const EXEMPT_API_PATHS = new Set([
  '/api/health',
  '/api/sandbox/preview/resolve',
  '/api/webhooks/resend',
  '/api/email/automations/run',
  '/api/security/status',
]);

const EXPENSIVE_AI_PREFIXES = [
  '/api/generate',
  '/api/generation-runs',
  '/api/agent',
  '/api/chat',
  '/api/tts',
  '/api/search',
  '/api/materials',
  '/api/pbl',
  '/api/render',
];

const requestBuckets = new Map<string, number[]>();
const strikeHistory = new Map<string, number[]>();
const lastRateLimitStrikeAt = new Map<string, number>();
const quarantinedUntil = new Map<string, number>();

interface AccountFailureState {
  failures: number[];
  lockedUntilMs: number;
  lastAlertAtMs: number;
}
const accountFailures = new Map<string, AccountFailureState>();
const auditLog: SecurityAuditEvent[] = [];

function evictOldest<K, V>(map: Map<K, V>, maxSize: number): void {
  if (map.size < maxSize) return;
  const oldest = map.keys().next().value;
  if (oldest !== undefined) map.delete(oldest);
}

export function maskIpForLog(ip: string): string {
  const trimmed = ip.trim();
  if (trimmed.includes(':')) {
    const parts = trimmed.split(':');
    return `${parts.slice(0, 2).join(':')}:****`;
  }
  const octets = trimmed.split('.');
  if (octets.length === 4) {
    return `${octets[0]}.${octets[1]}.*.*`;
  }
  return 'client-masked';
}

export function maskAccountForLog(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const at = trimmed.indexOf('@');
  if (at <= 0) return '[redacted]';
  return `${trimmed[0]}***@${trimmed.slice(at + 1)}`;
}

function recordAudit(event: Omit<SecurityAuditEvent, 'ts'>): void {
  const entry: SecurityAuditEvent = { ts: new Date().toISOString(), ...event };
  auditLog.push(entry);
  if (auditLog.length > MAX_AUDIT_EVENTS) {
    auditLog.splice(0, auditLog.length - MAX_AUDIT_EVENTS);
  }
  try {
    console.warn(JSON.stringify({ scope: 'security-audit', ...entry }));
  } catch {
    // never let logging break request handling
  }
}

export function isSuspiciousProbePath(pathname: string): boolean {
  return PROBE_PATH_RE.test(pathname);
}

const READ_CONTROL_PATHS = new Set([
  '/api/agent/runtime',
  '/api/agent/skills',
  '/api/agent/owner-events',
  '/api/materials/library',
  '/api/materials/folders',
]);

export function classifyApiRateLimitTier(pathname: string): RateLimitRule | null {
  if (!pathname.startsWith('/api/')) return null;
  if (EXEMPT_API_PATHS.has(pathname)) return null;
  if (pathname === '/api/auth/session' || READ_CONTROL_PATHS.has(pathname)) {
    return RATE_LIMIT_RULES['general-api'];
  }
  if (
    pathname.startsWith('/api/auth/') ||
    pathname.startsWith('/api/access-code/') ||
    pathname === '/api/email/unsubscribe'
  ) {
    return RATE_LIMIT_RULES.auth;
  }
  if (pathname === '/api/email/send' || pathname === '/api/email/preview') {
    return RATE_LIMIT_RULES.email;
  }
  if (EXPENSIVE_AI_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return RATE_LIMIT_RULES['expensive-ai'];
  }
  return RATE_LIMIT_RULES['general-api'];
}

export function resolveTrustedClientIp(
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const isTrustedProxy =
    env.TRUST_PROXY_HEADERS === 'true' ||
    Boolean(env.RAILWAY_PUBLIC_DOMAIN?.trim()) ||
    Boolean(env.RAILWAY_ENVIRONMENT?.trim()) ||
    env.VERCEL === '1';
  if (!isTrustedProxy) return null;
  const cf = headers.get('cf-connecting-ip')?.trim();
  if (cf && cf.length <= 64) return cf;
  const xff = headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first && first.length <= 64) return String(first);
  }
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp && realIp.length <= 64) return String(realIp);
  return null;
}

export function addClientStrike(
  clientIp: string,
  points: number,
  reason: SecurityAuditEvent['event'],
  pathname?: string,
  nowMs = Date.now(),
): { quarantined: boolean; retryAfterSeconds: number } {
  const existing = (strikeHistory.get(clientIp) ?? []).filter(
    (ts) => nowMs - ts < STRIKE_WINDOW_MS,
  );
  for (let i = 0; i < Math.max(1, points); i += 1) existing.push(nowMs);
  if (!strikeHistory.has(clientIp)) evictOldest(strikeHistory, MAX_TRACKED_CLIENTS);
  strikeHistory.set(clientIp, existing);

  if (existing.length >= QUARANTINE_STRIKE_THRESHOLD) {
    const until = nowMs + QUARANTINE_DURATION_MS;
    if (!quarantinedUntil.has(clientIp)) evictOldest(quarantinedUntil, MAX_TRACKED_CLIENTS);
    quarantinedUntil.set(clientIp, until);
    recordAudit({
      event: 'client-quarantined',
      subject: maskIpForLog(clientIp),
      path: pathname?.slice(0, 120),
      detail: `strikes=${existing.length}`,
    });
    return { quarantined: true, retryAfterSeconds: Math.ceil(QUARANTINE_DURATION_MS / 1000) };
  }

  recordAudit({
    event: reason,
    subject: maskIpForLog(clientIp),
    path: pathname?.slice(0, 120),
    detail: `strikes=${existing.length}`,
  });
  return { quarantined: false, retryAfterSeconds: 0 };
}

export function checkClientRateLimit(
  clientIp: string,
  rule: RateLimitRule,
  pathname?: string,
  nowMs = Date.now(),
): RateLimitDecision {
  const qUntil = quarantinedUntil.get(clientIp);
  if (qUntil !== undefined) {
    if (nowMs < qUntil) {
      return {
        allowed: false,
        tier: rule.tier,
        limit: rule.limit,
        remaining: 0,
        resetEpochSeconds: Math.ceil(qUntil / 1000),
        retryAfterSeconds: Math.max(1, Math.ceil((qUntil - nowMs) / 1000)),
        quarantined: true,
      };
    }
    quarantinedUntil.delete(clientIp);
  }

  const key = `${rule.tier}:${clientIp}`;
  const kept = (requestBuckets.get(key) ?? []).filter((ts) => nowMs - ts < rule.windowMs);

  if (kept.length >= rule.limit) {
    requestBuckets.set(key, kept);
    const oldestInWindow = kept[0] ?? nowMs;
    const resetMs = oldestInWindow + rule.windowMs;
    const lastStrike = lastRateLimitStrikeAt.get(clientIp) ?? -Infinity;
    const strike =
      nowMs - lastStrike >= RATE_LIMIT_STRIKE_COOLDOWN_MS
        ? (() => {
            if (!lastRateLimitStrikeAt.has(clientIp)) {
              evictOldest(lastRateLimitStrikeAt, MAX_TRACKED_CLIENTS);
            }
            lastRateLimitStrikeAt.set(clientIp, nowMs);
            return addClientStrike(clientIp, 1, 'rate-limited', pathname, nowMs);
          })()
        : { quarantined: false, retryAfterSeconds: 0 };
    return {
      allowed: false,
      tier: rule.tier,
      limit: rule.limit,
      remaining: 0,
      resetEpochSeconds: Math.ceil(resetMs / 1000),
      retryAfterSeconds: strike.quarantined
        ? strike.retryAfterSeconds
        : Math.max(1, Math.ceil((resetMs - nowMs) / 1000)),
      quarantined: strike.quarantined,
    };
  }

  kept.push(nowMs);
  if (!requestBuckets.has(key)) evictOldest(requestBuckets, MAX_TRACKED_CLIENTS);
  requestBuckets.set(key, kept);

  const resetMs = (kept[0] ?? nowMs) + rule.windowMs;
  return {
    allowed: true,
    tier: rule.tier,
    limit: rule.limit,
    remaining: Math.max(0, rule.limit - kept.length),
    resetEpochSeconds: Math.ceil(resetMs / 1000),
    retryAfterSeconds: 0,
  };
}

export function checkAccountLockout(
  email: string,
  nowMs = Date.now(),
): { locked: boolean; retryAfterSeconds: number } {
  const key = email.trim().toLowerCase();
  const state = accountFailures.get(key);
  if (!state) return { locked: false, retryAfterSeconds: 0 };
  if (state.lockedUntilMs > nowMs) {
    return {
      locked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((state.lockedUntilMs - nowMs) / 1000)),
    };
  }
  return { locked: false, retryAfterSeconds: 0 };
}

export function recordAccountAuthFailure(
  email: string,
  nowMs = Date.now(),
): { locked: boolean; retryAfterSeconds: number; shouldNotifyOwner: boolean; attempts: number } {
  const key = email.trim().toLowerCase();
  let state = accountFailures.get(key);
  if (!state) {
    evictOldest(accountFailures, MAX_TRACKED_ACCOUNTS);
    state = { failures: [], lockedUntilMs: 0, lastAlertAtMs: 0 };
    accountFailures.set(key, state);
  }
  state.failures = state.failures.filter((ts) => nowMs - ts < ACCOUNT_FAIL_WINDOW_MS);
  state.failures.push(nowMs);
  const attempts = state.failures.length;

  let locked = false;
  let retryAfterSeconds = 0;
  let shouldNotifyOwner = false;

  if (attempts >= ACCOUNT_LOCKOUT_THRESHOLD) {
    state.lockedUntilMs = nowMs + ACCOUNT_LOCKOUT_MS;
    locked = true;
    retryAfterSeconds = Math.ceil(ACCOUNT_LOCKOUT_MS / 1000);
    if (nowMs - state.lastAlertAtMs >= ACCOUNT_ALERT_COOLDOWN_MS) {
      state.lastAlertAtMs = nowMs;
      shouldNotifyOwner = true;
    }
    recordAudit({
      event: 'account-lockout',
      subject: maskAccountForLog(key),
      detail: `failures=${attempts}`,
    });
  } else if (attempts >= 5) {
    recordAudit({
      event: 'account-suspicious',
      subject: maskAccountForLog(key),
      detail: `failures=${attempts}`,
    });
  }

  return { locked, retryAfterSeconds, shouldNotifyOwner, attempts };
}

export function clearAccountAuthFailures(email: string): void {
  accountFailures.delete(email.trim().toLowerCase());
}

export function getSecurityTelemetry(nowMs = Date.now()): {
  activeQuarantinedIps: number;
  lockedAccountCount: number;
  recentSecurityEventsCount: number;
  recentEvents: SecurityAuditEvent[];
} {
  let activeQuarantinedIps = 0;
  for (const [ip, until] of quarantinedUntil) {
    if (nowMs < until) activeQuarantinedIps += 1;
    else quarantinedUntil.delete(ip);
  }
  let lockedAccountCount = 0;
  for (const state of accountFailures.values()) {
    if (nowMs < state.lockedUntilMs) lockedAccountCount += 1;
  }
  return {
    activeQuarantinedIps,
    lockedAccountCount,
    recentSecurityEventsCount: auditLog.length,
    recentEvents: auditLog.slice(-25).reverse(),
  };
}

export function resetSecurityShieldForTest(): void {
  requestBuckets.clear();
  strikeHistory.clear();
  lastRateLimitStrikeAt.clear();
  quarantinedUntil.clear();
  accountFailures.clear();
  auditLog.length = 0;
}
