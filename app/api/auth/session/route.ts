import { NextResponse, type NextRequest } from 'next/server';
import { googleConfig, readGoogleSession } from '@/lib/server/identity/host/google';
import {
  isNeonEmailAuthEnabled,
  readAccountEmailCookie,
} from '@/lib/server/identity/host/neon-auth-client';
import { isResendConfigured } from '@/lib/server/email/config';
import { resolveRequestOwner } from '@/lib/server/identity/resolve';

export const runtime = 'nodejs';

function safeGoogleConfig() {
  try {
    return googleConfig();
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' };
  const google = safeGoogleConfig();
  const emailAuthEnabled = isNeonEmailAuthEnabled();
  const resendEnabled = isResendConfigured();

  let authenticated = false;
  let provider: 'google' | 'email' | null = null;
  let email: string | null = null;
  let ownerId: string | null = null;

  if (google) {
    const session = await readGoogleSession(google, request.cookies.get(google.cookie)?.value);
    if (session) {
      authenticated = true;
      provider = 'google';
      email = session.email;
      ownerId = session.ownerId;
    }
  }

  if (!authenticated && emailAuthEnabled) {
    const owner = await resolveRequestOwner(request);
    if (owner.ok && owner.principal.kind === 'user' && owner.principal.channel === 'neon-auth') {
      authenticated = true;
      provider = 'email';
      ownerId = owner.principal.ownerId;
      email = await readAccountEmailCookie(request.headers.get('cookie'));
    }
  }

  return NextResponse.json(
    {
      googleEnabled: Boolean(google),
      googleLoginUrl: google ? `${google.origin}/api/auth/google` : null,
      emailAuthEnabled,
      resendEnabled,
      authenticated,
      provider,
      email,
      ownerId,
    },
    { headers },
  );
}
