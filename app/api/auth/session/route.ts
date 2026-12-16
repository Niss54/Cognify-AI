import { NextResponse, type NextRequest } from 'next/server';
import { googleConfig, readGoogleSession } from '@/lib/server/identity/host/google';
import {
  isNeonEmailAuthEnabled,
  readAccountEmailCookie,
} from '@/lib/server/identity/host/neon-auth-client';
import { isResendConfigured } from '@/lib/server/email/config';
import { resolveRequestOwner } from '@/lib/server/identity/resolve';
import { attachOwnerCookies } from '@/lib/server/identity/with-owner';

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

  let setCookies: readonly string[] = [];
  if (!authenticated && emailAuthEnabled) {
    const owner = await resolveRequestOwner(request);
    if (owner.ok) {
      setCookies = owner.setCookies ?? [];
      if (owner.principal.kind === 'user' && owner.principal.channel === 'neon-auth') {
        authenticated = true;
        provider = 'email';
        ownerId = owner.principal.ownerId;
        email = await readAccountEmailCookie(request.headers.get('cookie'));
      }
    }
  }

  const { githubConfig, readGitHubSession } = await import('@/lib/server/identity/host/github');
  const { judgeConfig, readJudgeSession } = await import('@/lib/server/identity/host/judge');
  let github = null;
  try {
    github = githubConfig();
  } catch {
    github = null;
  }
  const judge = await judgeConfig();
  const githubSession = github
    ? await readGitHubSession(github, request.cookies.get(github.cookie)?.value)
    : null;
  const judgeSession = judge
    ? await readJudgeSession(judge, request.cookies.get(judge.cookie)?.value)
    : null;

  const response = NextResponse.json(
    {
      googleEnabled: Boolean(google),
      googleLoginUrl: google ? `${google.origin}/api/auth/google` : null,
      githubEnabled: Boolean(github),
      githubLoginUrl: github ? `${github.origin}/api/auth/github` : null,
      judgeEnabled: Boolean(judge),
      emailAuthEnabled,
      resendEnabled,
      authenticated: authenticated || Boolean(githubSession) || Boolean(judgeSession),
      provider: githubSession ? 'github' : judgeSession ? 'judge' : provider,
      email: githubSession?.email ?? judgeSession?.email ?? email,
      name: githubSession?.name ?? judgeSession?.name ?? null,
      avatarUrl: githubSession?.avatarUrl ?? null,
      ownerId: githubSession?.ownerId ?? judgeSession?.ownerId ?? ownerId,
    },
    { headers },
  );
  return attachOwnerCookies(response, setCookies);
}
