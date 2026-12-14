import { NextResponse, type NextRequest } from 'next/server';
import { beginGoogle, googleConfig, readGoogleSession } from '@/lib/server/identity/host/google';

export async function GET(request: NextRequest) {
  const config = googleConfig();
  const headers = { 'Cache-Control': 'private, no-store' };
  if (request.nextUrl.searchParams.has('session')) {
    const session = config && await readGoogleSession(config, request.cookies.get(config.cookie)?.value);
    const result = NextResponse.json({
      enabled: !!config,
      email: session?.email ?? null,
      loginUrl: config ? config.origin + '/api/auth/google' : null,
    }, { headers });
    if (config && !session && request.cookies.has(config.cookie)) {
      result.cookies.set(config.cookie, '', { ...config.options, maxAge: 0 });
    }
    return result;
  }
  if (!config) return NextResponse.json({ enabled: false }, { status: 503, headers });
  const { url, token } = await beginGoogle(config);
  const result = NextResponse.redirect(url, { status: 303, headers });
  result.cookies.set(config.flow, token, { ...config.options, maxAge: 600 });
  return result;
}
export async function POST(request: NextRequest) {
  const config = googleConfig();
  if (!config || request.headers.get('origin') !== config.origin) return new NextResponse(null, { status: 403 });
  const result = NextResponse.redirect(config.origin, 303);
  result.headers.set('Cache-Control','no-store');
  for (const name of [config.cookie, config.flow]) {
    result.cookies.set(name, '', { ...config.options, maxAge: 0 });
  }
  return result;
}
