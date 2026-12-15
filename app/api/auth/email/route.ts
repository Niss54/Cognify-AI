import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  callNeonAuth,
  clearEmailAuthCookies,
  isNeonEmailAuthEnabled,
  readUpstreamNeonCookie,
} from '@/lib/server/identity/host/neon-auth-client';
import { sendTemplateEmail } from '@/lib/server/email/client';
import { enrollUserForEmailAutomations } from '@/lib/server/email/automations';
import { isResendConfigured } from '@/lib/server/email/config';
import {
  checkAccountLockout,
  clearAccountAuthFailures,
  recordAccountAuthFailure,
} from '@/lib/server/security-shield';

export const runtime = 'nodejs';

const emailField = z.string().trim().email().max(254);
const passwordField = z.string().min(8).max(128);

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

  if (!isNeonEmailAuthEnabled()) {
    return NextResponse.json(
      { ok: false, error: 'Email authentication is not configured yet.' },
      { status: 503, headers },
    );
  }

  const clientKey =
    (process.env.TRUST_PROXY_HEADERS === 'true'
      ? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        request.headers.get('x-real-ip')?.trim()
      : null) || 'local';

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

  if (payload.action === 'signout') {
    await callNeonAuth('/sign-out', {
      method: 'POST',
      origin,
      upstreamCookie,
    }).catch(() => undefined);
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
    return response;
  }

  if (payload.action === 'signup') {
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
    if (isResendConfigured()) {
      void sendTemplateEmail('welcome', payload.email, {
        name: payload.name,
        method: 'Email & Password',
        appUrl: origin,
      }).catch(() => undefined);
    }
    const response = NextResponse.json(
      { ok: true, requiresVerification: result.cookiesToSet.length === 0 },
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
    const lockout = checkAccountLockout(payload.email);
    if (lockout.locked) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Too many failed sign-in attempts for this account. Try again in a few minutes.',
        },
        { status: 429, headers: { ...headers, 'Retry-After': String(lockout.retryAfterSeconds) } },
      );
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
      const fail = recordAccountAuthFailure(payload.email);
      if (fail.shouldNotifyOwner && isResendConfigured()) {
        void sendTemplateEmail('signInAlert', payload.email, {
          method: 'Blocked repeated failed sign-in attempts',
          deviceSummary: request.headers.get('user-agent')?.slice(0, 120) || 'Unknown client',
          appUrl: origin,
        }).catch(() => undefined);
      }
      return NextResponse.json(
        { ok: false, error: result.error },
        {
          status: fail.locked ? 429 : result.status,
          headers: fail.locked
            ? { ...headers, 'Retry-After': String(fail.retryAfterSeconds) }
            : headers,
        },
      );
    }
    clearAccountAuthFailures(payload.email);
    if (isResendConfigured()) {
      const ua = request.headers.get('user-agent')?.slice(0, 120) || 'Web browser';
      void sendTemplateEmail('signInAlert', payload.email, {
        method: 'Email & Password',
        deviceSummary: ua,
        appUrl: origin,
      }).catch(() => undefined);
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
    const lockout = checkAccountLockout(payload.email);
    if (lockout.locked) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Too many failed verification attempts for this account. Try again later.',
        },
        { status: 429, headers: { ...headers, 'Retry-After': String(lockout.retryAfterSeconds) } },
      );
    }
    const result = await callNeonAuth('/sign-in/email-otp', {
      method: 'POST',
      origin,
      body: { email: payload.email, otp: payload.otp },
      mintSessionCookies: true,
    });
    if (!result.ok) {
      const fail = recordAccountAuthFailure(payload.email);
      return NextResponse.json(
        { ok: false, error: result.error },
        {
          status: fail.locked ? 429 : result.status,
          headers: fail.locked
            ? { ...headers, 'Retry-After': String(fail.retryAfterSeconds) }
            : headers,
        },
      );
    }
    clearAccountAuthFailures(payload.email);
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
