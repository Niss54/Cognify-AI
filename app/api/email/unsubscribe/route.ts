import { NextResponse, type NextRequest } from 'next/server';
import {
  isEmailUnsubscribed,
  resubscribeEmail,
  unsubscribeEmail,
  verifyUnsubscribeToken,
} from '@/lib/server/email/preferences';
import { maskEmailForLog } from '@/lib/server/email/webhook';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')?.trim() ?? '';
  const origin = process.env.COGNIFY_PUBLIC_URL?.trim() || request.nextUrl.origin;

  if (!token) {
    return NextResponse.redirect(new URL('/unsubscribe', origin), 303);
  }

  const wantsJson = request.nextUrl.searchParams.get('format') === 'json';
  if (wantsJson) {
    const check = verifyUnsubscribeToken(token);
    if (!check.ok) {
      const status = check.reason === 'not-configured' ? 503 : 401;
      return NextResponse.json({ ok: false, error: 'Invalid unsubscribe link.' }, { status });
    }
    return NextResponse.json(
      {
        ok: true,
        emailMasked: maskEmailForLog(check.email),
        unsubscribed: isEmailUnsubscribed(check.email),
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  // Redirect GETs to the confirmation UI so link-prefetch scanners cannot accidentally opt users out.
  const target = new URL('/unsubscribe', origin);
  target.searchParams.set('token', token);
  return NextResponse.redirect(target, 303);
}

export async function POST(request: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' };
  const queryToken = request.nextUrl.searchParams.get('token')?.trim() ?? '';
  const contentType = request.headers.get('content-type') ?? '';

  let token = queryToken;
  let action: 'unsubscribe' | 'resubscribe' = 'unsubscribe';

  if (contentType.includes('application/json')) {
    const body = (await request.json().catch(() => ({}))) as {
      token?: unknown;
      action?: unknown;
    };
    if (typeof body.token === 'string' && body.token.trim()) token = body.token.trim();
    if (body.action === 'resubscribe') action = 'resubscribe';
  } else if (contentType.includes('application/x-www-form-urlencoded')) {
    // RFC 8058 one-click clients send `List-Unsubscribe=One-Click`.
    await request.text().catch(() => '');
  }

  if (!token) {
    return NextResponse.json({ ok: false, error: 'Missing unsubscribe token.' }, { status: 400, headers });
  }

  const check = verifyUnsubscribeToken(token);
  if (!check.ok) {
    const status = check.reason === 'not-configured' ? 503 : 401;
    const error =
      check.reason === 'not-configured'
        ? 'Unsubscribe service is not configured.'
        : 'Invalid or expired unsubscribe token.';
    return NextResponse.json({ ok: false, error }, { status, headers });
  }

  if (action === 'resubscribe') {
    resubscribeEmail(check.email);
  } else {
    unsubscribeEmail(check.email, queryToken ? 'one-click' : 'user-request');
  }

  console.info(
    JSON.stringify({
      scope: 'email-preferences',
      action,
      recipient: maskEmailForLog(check.email),
    }),
  );

  return NextResponse.json(
    {
      ok: true,
      action,
      emailMasked: maskEmailForLog(check.email),
      unsubscribed: isEmailUnsubscribed(check.email),
    },
    { status: 200, headers },
  );
}
