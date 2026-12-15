import { NextRequest, NextResponse } from 'next/server';
import {
  DEPRECATED_PROVIDER_HEADERS,
  PROVIDER_MIGRATION_URL,
} from '@/lib/config/provider-migration';
import { isAgentRuntimeConfigured, isWorkbenchEnabled } from '@/lib/config/feature-flags';
import { verifyAccessTokenEdge } from '@/lib/server/access-token-edge';
import {
  anonymousOwnerForNavigation,
  type NavigationIdentity,
} from '@/lib/server/identity/navigation';
import {
  addClientStrike,
  checkClientRateLimit,
  classifyApiRateLimitTier,
  isSuspiciousProbePath,
  resolveTrustedClientIp,
} from '@/lib/server/security-shield';
/**
 * Let the request through, carrying the anonymous owner a page request
 * establishes: the cookie is set on the page response, and the forwarded
 * request carries it too, so the page and every request it sends resolve one
 * owner (see `lib/server/identity/navigation.ts`).
 */
function next(request: NextRequest, identity: NavigationIdentity | undefined): NextResponse {
  if (!identity) return NextResponse.next();
  const headers = new Headers(request.headers);
  headers.set('cookie', identity.requestCookie);
  const response = NextResponse.next({ request: { headers } });
  response.headers.append('set-cookie', identity.setCookie);
  return response;
}
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // This machine-only route verifies its own signed gateway request in Node.
  if (pathname === '/api/sandbox/preview/resolve') return NextResponse.next();

  const clientIp = resolveTrustedClientIp(request.headers);

  // Immediately block common vulnerability/credential scanner probes before any heavy work.
  if (isSuspiciousProbePath(pathname)) {
    if (clientIp) addClientStrike(clientIp, 3, 'probe-blocked', pathname);
    return new NextResponse('Forbidden', { status: 403 });
  }

  // Tiered per-IP rate limiting + strike quarantine (active behind trusted reverse proxies).
  const rateRule = clientIp ? classifyApiRateLimitTier(pathname) : null;
  const rateDecision =
    clientIp && rateRule ? checkClientRateLimit(clientIp, rateRule, pathname) : null;
  if (rateDecision && !rateDecision.allowed) {
    return NextResponse.json(
      {
        success: false,
        errorCode: 'RATE_LIMITED',
        error: rateDecision.quarantined
          ? 'Temporarily blocked due to repeated abusive requests.'
          : 'Too many requests. Please slow down and try again shortly.',
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rateDecision.retryAfterSeconds),
          'X-RateLimit-Limit': String(rateDecision.limit),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(rateDecision.resetEpochSeconds),
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  const withRateHeaders = (response: NextResponse): NextResponse => {
    if (rateDecision) {
      response.headers.set('X-RateLimit-Limit', String(rateDecision.limit));
      response.headers.set('X-RateLimit-Remaining', String(rateDecision.remaining));
      response.headers.set('X-RateLimit-Reset', String(rateDecision.resetEpochSeconds));
    }
    return response;
  };
  // Return an actual server-side 404 when either half of the workbench is off.
  // Edge middleware cannot reliably inspect server-only deployment variables,
  // so it enforces the public gate and leaves the complete runtime/database
  // check to Node. A Node-hosted middleware uses the same gate as startup.
  const canInspectServerRuntime = process.env.NEXT_RUNTIME !== 'edge';
  const workbenchEnabled =
    isWorkbenchEnabled() && (!canInspectServerRuntime || isAgentRuntimeConfigured());
  if (!workbenchEnabled && (pathname === '/workbench' || pathname.startsWith('/workbench/'))) {
    return new NextResponse('Not found', { status: 404 });
  }
  // One anonymous owner per browser, established on the page response before
  // any API request can mint its own.
  const identity = anonymousOwnerForNavigation({
    method: request.method,
    headers: request.headers,
    pathname,
  });
  // Keep the existing access gate ahead of migration errors.
  const forward =  () => {
    if (pathname.startsWith('/api/') && pathname !== '/api/health') {
      const deprecated = DEPRECATED_PROVIDER_HEADERS.filter((name) => request.headers.has(name));
      if (deprecated.length) {
        return NextResponse.json(
          {
            success: false,
            errorCode: 'INVALID_REQUEST',
            error: `Remove deprecated provider headers: ${deprecated.join(', ')}. Configure providers and slots in Cognify AI instead. Migration: ${PROVIDER_MIGRATION_URL}`,
          },
          { status: 400 },
        );
      }
    }
    return withRateHeaders(next(request, identity));
  };
  const accessCode = process.env.ACCESS_CODE;
  if (!accessCode) {
    return forward();
  }
  // Whitelist: access-code endpoints, health check, auth flows, email status/unsubscribe, signed webhooks/cron/telemetry
  if (
    pathname.startsWith('/api/access-code/') ||
    pathname === '/api/health' ||
    pathname.startsWith('/api/auth/') ||
    pathname === '/api/email/status' ||
    pathname === '/api/email/unsubscribe' ||
    pathname === '/api/email/automations/run' ||
    pathname === '/api/webhooks/resend' ||
    pathname === '/api/security/status'
  ) {
    return forward();
  }
  // Check cookie — validate HMAC signature, not just existence
  const cookie = request.cookies.get('cognify_ai_access');
  if (cookie?.value && (await verifyAccessTokenEdge(cookie.value, accessCode))) {
    return forward();
  }
  // API requests without valid cookie → 401
  if (pathname.startsWith('/api/')) {
    return withRateHeaders(
      NextResponse.json(
        { success: false, errorCode: 'INVALID_REQUEST', error: 'Access code required' },
        { status: 401 },
      ),
    );
  }
  // Page requests → let through, frontend shows modal
  return withRateHeaders(next(request, identity));
}
export const config = {
  // The duplex machine route authenticates its signed descriptor itself. Middleware
  // forwarding buffers POST bodies and would deadlock a bidirectional stream.
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots\\.txt$|sitemap\\.xml$|sw\\.js$|manifest\\.webmanifest$|icons/|offline$|offline\\.html$|privacy$|terms$|unsubscribe$|logos/|api/sandbox/preview/tunnel$).*)',
  ],
};
