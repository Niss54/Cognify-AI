import { NextResponse, type NextRequest } from 'next/server';
import {
  finishGitHub,
  githubConfig,
  githubSessionAge,
} from '@/lib/server/identity/host/github';
import { notifyOAuthSignIn } from '@/lib/server/email/oauth-notify';

export async function GET(request: NextRequest) {
  const config = githubConfig();
  if (!config) return new NextResponse(null, { status: 503 });
  const token = request.cookies.get(config.flow)?.value;
  const session = token
    ? await finishGitHub(config, request.nextUrl.searchParams, token).catch(() => null)
    : null;

  if (session) {
    await notifyOAuthSignIn({
      email: session.email,
      name: session.name,
      providerLabel: 'GitHub',
      appUrl: config.origin,
    });
  }

  const result = NextResponse.redirect(
    config.origin + (session ? '/' : '/?signin=failed'),
    303,
  );
  result.headers.set('Cache-Control', 'private, no-store');
  result.headers.set('Referrer-Policy', 'no-referrer');
  result.cookies.set(config.flow, '', { ...config.options, maxAge: 0 });
  if (session) {
    result.cookies.set(config.cookie, session.token, {
      ...config.options,
      maxAge: githubSessionAge,
    });
  }
  return result;
}
