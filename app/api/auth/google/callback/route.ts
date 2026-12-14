import { NextResponse, type NextRequest } from 'next/server';
import { finishGoogle, googleConfig, sessionAge } from '@/lib/server/identity/host/google';

export async function GET(request: NextRequest) {
  const config = googleConfig();
  if (!config) return new NextResponse(null, { status: 503 });
  const token = request.cookies.get(config.flow)?.value;
  const session = token && await finishGoogle(config, request.nextUrl.searchParams, token).catch(() => null);
  const result = NextResponse.redirect(config.origin + (session ? '/' : '/?signin=failed'), 303);
  result.headers.set('Cache-Control', 'private, no-store');
  result.headers.set('Referrer-Policy', 'no-referrer');
  result.cookies.set(config.flow, '', { ...config.options, maxAge: 0 });
  if (session) result.cookies.set(config.cookie, session, { ...config.options, maxAge: sessionAge });
  return result;
}
