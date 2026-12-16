import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createLogger } from '@/lib/logger';
import {
  callNeonAuth,
  clearEmailAuthCookies,
  isNeonEmailAuthEnabled,
  readUpstreamNeonCookie,
  signAccountEmailCookie,
} from '@/lib/server/identity/host/neon-auth-client';
import { googleConfig } from '@/lib/server/identity/host/google';
import { githubConfig } from '@/lib/server/identity/host/github';
import {
  isJudgeDemoEmail,
  judgeConfig,
  JUDGE_SESSION_AGE,
  signJudgeSession,
  verifyJudgeDemoCredentials,
} from '@/lib/server/identity/host/judge';
import { sendTemplateEmail } from '@/lib/server/email/client';
import { enrollUserForEmailAutomations } from '@/lib/server/email/automations';
import { isResendConfigured } from '@/lib/server/email/config';
import {
  issueLinearAuthChallenge,
  verifyLinearAuthChallenge,
} from '@/lib/server/security-challenge';
import {
  checkAccountLockout,
  clearAccountAuthFailures,
  maskAccountForLog,
  recordAccountAuthFailure,
  resolveTrustedClientIp,
} from '@/lib/server/security-shield';

export const runtime = 'nodejs';

const log = createLogger('AuthEmail');

const emailField = z.string().trim().email().max(254);
const passwordField = z.string().min(8).max(128);
const challengeFields = {
  challengeToken: z.string().max(600).optional(),
  challengeAnswer: z.union([z.string().max(32), z.number()]).optional(),
};

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('signup'),
    name: z.string().trim().min(1).max(80),
    email: emailField,
    password: passwordField,
  }),
  z.object({
    action: z.literal('signin'),
    email: emailField,
    password: z.string().min(1).max(128),
    ...challengeFields,
  }),
  z.object({ action: z.literal('signout') }),
  z.object({
    action: z.literal('send-otp'),
    email: emailField,
    type: z.enum(['sign-in', 'email-verification', 'forget-password']).default('sign-in'),
  }),
  z.object({
    action: z.literal('verify-otp'),
    email: emailField,
    otp: z.string().trim().regex(/^\d{4,10}$/, 'Enter the numeric verification code.'),
    type: z.enum(['sign-in', 'email-verification']).optional(),
    ...challengeFields,
  }),
  z.object({
    action: z.literal('magic-link'),
    email: emailField,
  }),
  z.object({
    action: z.literal('forgot-password'),
    email: emailField,
  }),
  z.object({
    action: z.literal('reset-password'),
    token: z.string().trim().min(1).max(512),
    newPassword: passwordField,
  }),
  z.object({
    action: z.literal('resend-verification'),
    email: emailField,
  }),
]);

// Lightweight per-client sliding window against credential stuffing / email spam.
const rateBuckets = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 15;

// Per-email OTP throttling (25s resend cooldown + max 5 OTP sends per 15 min).
const otpSendHistory = new Map<string, number[]>();
const OTP_COOLDOWN_MS = 25_000;
const OTP_BURST_WINDOW_MS = 15 * 60_000;
const OTP_BURST_LIMIT = 5;

// Track consecutive failures before requiring mathematical challenge verification.
const challengeFailures = new Map<string, number>();
const CHALLENGE_THRESHOLD = 3;

function checkOtpSendThrottle(
  emailKey: string,
  now = Date.now(),
): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  const recent = (otpSendHistory.get(emailKey) ?? []).filter(
    (ts) => now - ts < OTP_BURST_WINDOW_MS,
  );
  const latest = recent[recent.length - 1];
  if (latest !== undefined && now - latest < OTP_COOLDOWN_MS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((OTP_COOLDOWN_MS - (now - latest)) / 1000)),
    };
  }
  if (recent.length >= OTP_BURST_LIMIT) {
    const oldest = recent[0]!;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((OTP_BURST_WINDOW_MS - (now - oldest)) / 1000)),
    };
  }
  recent.push(now);
  otpSendHistory.set(emailKey, recent);
  return { allowed: true };
}

function recordChallengeFailure(key: string): number {
  const next = (challengeFailures.get(key) ?? 0) + 1;
  challengeFailures.set(key, next);
  return next;
}

function clearChallengeFailure(key: string): void {
  challengeFailures.delete(key);
}

function allowRequest(key: string): boolean {
  const now = Date.now();
  const kept = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < WINDOW_MS);
  if (kept.length >= MAX_ATTEMPTS) {
    rateBuckets.set(key, kept);
    return false;
  }
  kept.push(now);
  rateBuckets.set(key, kept);
  return true;
}

function resolveCanonicalOrigin(request: NextRequest): string {
  const configured = process.env.COGNIFY_PUBLIC_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through
    }
  }
  return request.nextUrl.origin;
}

function isSameOriginPost(request: NextRequest, expectedOrigin: string): boolean {
  const originHeader = request.headers.get('origin');
  if (!originHeader) return false;
  return originHeader === expectedOrigin || originHeader === request.nextUrl.origin;
}

export async function POST(request: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' };
  const origin = resolveCanonicalOrigin(request);

  if (!isSameOriginPost(request, origin)) {
    return NextResponse.json({ ok: false, error: 'Cross-origin request rejected.' }, { status: 403, headers });
  }

  const trustedIp = resolveTrustedClientIp(request.headers);
  const clientKey = trustedIp || 'local';

  if (!allowRequest(clientKey)) {
    return NextResponse.json(
      { ok: false, error: 'Too many authentication attempts. Please wait a minute.' },
      { status: 429, headers },
    );
  }

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid authentication request.';
    return NextResponse.json({ ok: false, error: firstIssue }, { status: 400, headers });
  }

  const payload = parsed.data;
  const upstreamCookie = readUpstreamNeonCookie(request.headers.get('cookie'));

  let google = null;
  try {
    google = googleConfig();
  } catch {
    google = null;
  }
  let github = null;
  try {
    github = githubConfig();
  } catch {
    github = null;
  }
  const judge = await judgeConfig();

  if (payload.action === 'signout') {
    const hasProviderSession = Boolean(
      (google && request.cookies.has(google.cookie)) ||
        (github && request.cookies.has(github.cookie)) ||
        (judge && request.cookies.has(judge.cookie)) ||
        upstreamCookie,
    );
    if (!isNeonEmailAuthEnabled() && !hasProviderSession) {
      return NextResponse.json(
        { ok: false, error: 'Email authentication is not configured yet.' },
        { status: 503, headers },
      );
    }
    if (isNeonEmailAuthEnabled()) {
      await callNeonAuth('/sign-out', {
        method: 'POST',
        origin,
        upstreamCookie,
      }).catch(() => undefined);
    }
    const response = NextResponse.json({ ok: true }, { headers });
    for (const c of clearEmailAuthCookies(origin)) {
      response.cookies.set(c.name, c.value, {
        httpOnly: c.httpOnly,
        sameSite: c.sameSite,
        secure: c.secure,
        path: c.path,
        maxAge: c.maxAge,
      });
    }
    if (google) {
      for (const name of [google.cookie, google.flow]) {
        response.cookies.set(name, '', { ...google.options, maxAge: 0 });
      }
    }
    if (github) {
      for (const name of [github.cookie, github.flow]) {
        response.cookies.set(name, '', { ...github.options, maxAge: 0 });
      }
    }
    if (judge) {
      response.cookies.set(judge.cookie, '', { ...judge.options, maxAge: 0 });
    }
    return response;
  }

  const allowJudgeSignin = payload.action === 'signin' && isJudgeDemoEmail(payload.email, judge);
  if (!isNeonEmailAuthEnabled() && !allowJudgeSignin) {
    return NextResponse.json(
      { ok: false, error: 'Email authentication is not configured yet.' },
      { status: 503, headers },
    );
  }

  if (payload.action === 'signup') {
    if (isJudgeDemoEmail(payload.email, judge)) {
      return NextResponse.json(
        { ok: false, error: 'That email is reserved for hackathon judge demo sign-in.' },
        { status: 400, headers },
      );
    }
    const result = await callNeonAuth('/sign-up/email', {
      method: 'POST',
      origin,
      body: {
        name: payload.name,
        email: payload.email,
        password: payload.password,
        callbackURL: `${origin}/workspace`,
      },
      mintSessionCookies: true,
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status, headers });
    }
    enrollUserForEmailAutomations({
      email: payload.email,
      name: payload.name,
      appUrl: origin,
    });
    let welcomeSent = false;
    if (isResendConfigured()) {
      const welcomeRes = await sendTemplateEmail('welcome', payload.email, {
        name: payload.name,
        method: 'Email & Password',
        appUrl: origin,
      }).catch((err) => ({
        ok: false as const,
        reason: 'provider-error' as const,
        message: err instanceof Error ? err.message : String(err),
      }));
      welcomeSent = welcomeRes.ok;
      if (!welcomeRes.ok) {
        log.warn('Welcome email failed after signup', {
          reason: welcomeRes.reason,
          message: welcomeRes.message,
          recipient: maskAccountForLog(payload.email),
        });
      }
    }
    const requiresVerification = result.cookiesToSet.length === 0;
    let verificationCodeSent = false;
    if (requiresVerification) {
      const otpRes = await callNeonAuth('/email-otp/send-verification-otp', {
        method: 'POST',
        origin,
        body: { email: payload.email, type: 'email-verification' },
      });
      verificationCodeSent = otpRes.ok;
      if (!otpRes.ok) {
        log.warn('Verification OTP trigger after signup failed', {
          status: otpRes.status,
          error: otpRes.error,
          recipient: maskAccountForLog(payload.email),
        });
      }
    }
    const response = NextResponse.json(
      { ok: true, requiresVerification, welcomeSent, verificationCodeSent },
      { headers },
    );
    for (const c of result.cookiesToSet) {
      response.cookies.set(c.name, c.value, {
        httpOnly: c.httpOnly,
        sameSite: c.sameSite,
        secure: c.secure,
        path: c.path,
        maxAge: c.maxAge,
      });
    }
    return response;
  }

  if (payload.action === 'signin') {
    const emailKey = payload.email.trim().toLowerCase();
    const lockout = checkAccountLockout(emailKey);
    if (lockout.locked) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Too many failed sign-in attempts for this account. Try again in a few minutes.',
        },
        { status: 429, headers: { ...headers, 'Retry-After': String(lockout.retryAfterSeconds) } },
      );
    }

    const challengeSubject = `${clientKey}:${emailKey}`;
    if ((challengeFailures.get(challengeSubject) ?? 0) >= CHALLENGE_THRESHOLD) {
      const okChallenge =
        payload.challengeToken &&
        payload.challengeAnswer !== undefined &&
        verifyLinearAuthChallenge(payload.challengeToken, payload.challengeAnswer, challengeSubject);
      if (!okChallenge) {
        const challenge = issueLinearAuthChallenge(challengeSubject);
        return NextResponse.json(
          {
            ok: false,
            error: 'Complete the security verification equation to continue.',
            challenge: { question: challenge.question, token: challenge.token },
          },
          { status: 403, headers },
        );
      }
    }

    if (isJudgeDemoEmail(emailKey, judge)) {
      if (!judge || !(await verifyJudgeDemoCredentials(emailKey, payload.password, judge))) {
        const fail = recordAccountAuthFailure(emailKey);
        const failCount = recordChallengeFailure(challengeSubject);
        const challenge =
          failCount >= CHALLENGE_THRESHOLD ? issueLinearAuthChallenge(challengeSubject) : undefined;
        return NextResponse.json(
          {
            ok: false,
            error: 'Invalid email or password.',
            ...(challenge ? { challenge: { question: challenge.question, token: challenge.token } } : {}),
          },
          {
            status: fail.locked ? 429 : 401,
            headers: fail.locked
              ? { ...headers, 'Retry-After': String(fail.retryAfterSeconds) }
              : headers,
          },
        );
      }
      clearAccountAuthFailures(emailKey);
      clearChallengeFailure(challengeSubject);
      const token = await signJudgeSession(judge);
      const response = NextResponse.json({ ok: true, provider: 'judge' }, { headers });
      response.cookies.set(judge.cookie, token, {
        ...judge.options,
        maxAge: JUDGE_SESSION_AGE,
      });
      const emailCookie = await signAccountEmailCookie(judge.email, origin);
      if (emailCookie) {
        response.cookies.set(emailCookie.name, emailCookie.value, {
          httpOnly: emailCookie.httpOnly,
          sameSite: emailCookie.sameSite,
          secure: emailCookie.secure,
          path: emailCookie.path,
          maxAge: emailCookie.maxAge,
        });
      }
      return response;
    }

    const result = await callNeonAuth('/sign-in/email', {
      method: 'POST',
      origin,
      body: {
        email: payload.email,
        password: payload.password,
        callbackURL: `${origin}/workspace`,
      },
      mintSessionCookies: true,
    });
    if (!result.ok) {
      const fail = recordAccountAuthFailure(emailKey);
      const failCount = recordChallengeFailure(challengeSubject);
      const challenge =
        !fail.locked && failCount >= CHALLENGE_THRESHOLD
          ? issueLinearAuthChallenge(challengeSubject)
          : undefined;
      if (fail.shouldNotifyOwner && isResendConfigured()) {
        const alertRes = await sendTemplateEmail('signInAlert', payload.email, {
          method: 'Blocked repeated failed sign-in attempts',
          deviceSummary: request.headers.get('user-agent')?.slice(0, 120) || 'Unknown client',
          appUrl: origin,
        }).catch(() => null);
        if (alertRes && !alertRes.ok) {
          log.warn('Sign-in alert email failed', { reason: alertRes.reason });
        }
      }
      return NextResponse.json(
        {
          ok: false,
          error: result.error,
          ...(challenge ? { challenge: { question: challenge.question, token: challenge.token } } : {}),
        },
        {
          status: fail.locked ? 429 : result.status,
          headers: fail.locked
            ? { ...headers, 'Retry-After': String(fail.retryAfterSeconds) }
            : headers,
        },
      );
    }
    clearAccountAuthFailures(emailKey);
    clearChallengeFailure(challengeSubject);
    if (isResendConfigured()) {
      const ua = request.headers.get('user-agent')?.slice(0, 120) || 'Web browser';
      const alertRes = await sendTemplateEmail('signInAlert', payload.email, {
        method: 'Email & Password',
        deviceSummary: ua,
        appUrl: origin,
      }).catch(() => null);
      if (alertRes && !alertRes.ok) {
        log.warn('Sign-in notification email failed', {
          reason: alertRes.reason,
          recipient: maskAccountForLog(payload.email),
        });
      }
    }
    const response = NextResponse.json({ ok: true }, { headers });
    for (const c of result.cookiesToSet) {
      response.cookies.set(c.name, c.value, {
        httpOnly: c.httpOnly,
        sameSite: c.sameSite,
        secure: c.secure,
        path: c.path,
        maxAge: c.maxAge,
      });
    }
    return response;
  }

  if (payload.action === 'send-otp') {
    const emailKey = payload.email.trim().toLowerCase();
    const cooldown = checkOtpSendThrottle(emailKey);
    if (!cooldown.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `Please wait ${cooldown.retryAfterSeconds}s before requesting another code.`,
        },
        {
          status: 429,
          headers: { ...headers, 'Retry-After': String(cooldown.retryAfterSeconds) },
        },
      );
    }
    const result = await callNeonAuth('/email-otp/send-verification-otp', {
      method: 'POST',
      origin,
      body: { email: payload.email, type: payload.type },
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status, headers });
    }
    return NextResponse.json({ ok: true, message: 'Verification code sent to your email.' }, { headers });
  }

  if (payload.action === 'verify-otp') {
    const emailKey = payload.email.trim().toLowerCase();
    const lockout = checkAccountLockout(emailKey);
    if (lockout.locked) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Too many failed verification attempts for this account. Try again later.',
        },
        { status: 429, headers: { ...headers, 'Retry-After': String(lockout.retryAfterSeconds) } },
      );
    }
    const challengeSubject = `${clientKey}:${emailKey}`;
    if ((challengeFailures.get(challengeSubject) ?? 0) >= CHALLENGE_THRESHOLD) {
      const okChallenge =
        payload.challengeToken &&
        payload.challengeAnswer !== undefined &&
        verifyLinearAuthChallenge(payload.challengeToken, payload.challengeAnswer, challengeSubject);
      if (!okChallenge) {
        const challenge = issueLinearAuthChallenge(challengeSubject);
        return NextResponse.json(
          {
            ok: false,
            error: 'Complete the security verification equation to continue.',
            challenge: { question: challenge.question, token: challenge.token },
          },
          { status: 403, headers },
        );
      }
    }

    const endpoint =
      payload.type === 'email-verification' ? '/email-otp/verify-email' : '/sign-in/email-otp';
    let result = await callNeonAuth(endpoint, {
      method: 'POST',
      origin,
      body: { email: payload.email, otp: payload.otp },
      mintSessionCookies: true,
    });
    if (!result.ok && payload.type === undefined) {
      const fallbackVerify = await callNeonAuth('/email-otp/verify-email', {
        method: 'POST',
        origin,
        body: { email: payload.email, otp: payload.otp },
        mintSessionCookies: true,
      });
      if (fallbackVerify.ok) result = fallbackVerify;
    }
    if (!result.ok) {
      const fail = recordAccountAuthFailure(emailKey);
      const failCount = recordChallengeFailure(challengeSubject);
      const challenge =
        !fail.locked && failCount >= CHALLENGE_THRESHOLD
          ? issueLinearAuthChallenge(challengeSubject)
          : undefined;
      return NextResponse.json(
        {
          ok: false,
          error: result.error,
          ...(challenge ? { challenge: { question: challenge.question, token: challenge.token } } : {}),
        },
        {
          status: fail.locked ? 429 : result.status,
          headers: fail.locked
            ? { ...headers, 'Retry-After': String(fail.retryAfterSeconds) }
            : headers,
        },
      );
    }
    clearAccountAuthFailures(emailKey);
    clearChallengeFailure(challengeSubject);
    if (isResendConfigured()) {
      const ua = request.headers.get('user-agent')?.slice(0, 120) || 'Web browser';
      const alertRes = await sendTemplateEmail('signInAlert', payload.email, {
        method: 'One-Time Code (OTP)',
        deviceSummary: ua,
        appUrl: origin,
      }).catch(() => null);
      if (alertRes && !alertRes.ok) {
        log.warn('OTP sign-in notification email failed', { reason: alertRes.reason });
      }
    }
    const response = NextResponse.json(
      { ok: true, requiresSignIn: result.cookiesToSet.length === 0 },
      { headers },
    );
    for (const c of result.cookiesToSet) {
      response.cookies.set(c.name, c.value, {
        httpOnly: c.httpOnly,
        sameSite: c.sameSite,
        secure: c.secure,
        path: c.path,
        maxAge: c.maxAge,
      });
    }
    return response;
  }

  if (payload.action === 'magic-link') {
    const result = await callNeonAuth('/sign-in/magic-link', {
      method: 'POST',
      origin,
      body: { email: payload.email, callbackURL: `${origin}/workspace` },
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status, headers });
    }
    return NextResponse.json({ ok: true, message: 'Magic sign-in link sent to your email.' }, { headers });
  }

  if (payload.action === 'forgot-password') {
    await callNeonAuth('/forget-password', {
      method: 'POST',
      origin,
      body: { email: payload.email, redirectTo: `${origin}/reset-password` },
    });
    // Always respond neutrally to avoid leaking whether an email exists.
    return NextResponse.json(
      { ok: true, message: 'If an account matches that email, a reset link has been sent.' },
      { headers },
    );
  }

  if (payload.action === 'reset-password') {
    const result = await callNeonAuth('/reset-password', {
      method: 'POST',
      origin,
      body: { token: payload.token, newPassword: payload.newPassword },
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status, headers });
    }
    return NextResponse.json({ ok: true, message: 'Password updated. You can sign in now.' }, { headers });
  }

  // resend-verification
  const result = await callNeonAuth('/send-verification-email', {
    method: 'POST',
    origin,
    body: { email: payload.email, callbackURL: `${origin}/login?verified=1` },
  });
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status, headers });
  }
  return NextResponse.json({ ok: true, message: 'Verification email sent.' }, { headers });
}
