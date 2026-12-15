'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CircleUserRound } from 'lucide-react';
import { useCognifyHostAuth } from '@/components/auth/CognifyHostShellProvider';

interface UnifiedSession {
  googleEnabled: boolean;
  googleLoginUrl: string | null;
  githubEnabled: boolean;
  githubLoginUrl: string | null;
  judgeEnabled: boolean;
  emailAuthEnabled: boolean;
  authenticated: boolean;
  provider: 'google' | 'github' | 'email' | 'judge' | null;
  email: string | null;
}

export function GoogleAccount({
  placement = 'down',
  align = 'right',
}: {
  placement?: 'down' | 'up';
  align?: 'right' | 'center';
} = {}) {
  const hostAuth = useCognifyHostAuth();
  const [session, setSession] = useState<UnifiedSession | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const signinFailed = new URLSearchParams(location.search).get('signin') === 'failed';
    fetch('/api/auth/session', { cache: 'no-store', signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: UnifiedSession | null) => {
        if (signinFailed) setFailed(true);
        if (data) setSession(data);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  if (!session || (!session.googleEnabled && !session.githubEnabled && !session.emailAuthEnabled && !session.judgeEnabled)) return null;

  async function signOutEmail() {
    await fetch('/api/auth/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'signout' }),
    });
    window.location.href = '/';
  }

  return (
    <details className="relative text-sm">
      <summary
        aria-label={session.email || 'Sign in or sign up'}
        onClick={(e) => {
          if (hostAuth && !session.authenticated) {
            e.preventDefault();
            hostAuth.openAuthModal('signin');
          }
        }}
        className="flex cursor-pointer list-none items-center gap-2 rounded-full px-2.5 py-2 hover:bg-neutral-100 dark:hover:bg-white/10"
      >
        <CircleUserRound size={19} />
        <span className="hidden sm:inline">{session.authenticated ? 'Account' : 'Sign in'}</span>
      </summary>
        <div
          className={`absolute z-50 w-64 rounded-2xl border bg-white p-4 text-left text-zinc-950 shadow-lg dark:border-white/12 dark:bg-[#2f2f2f] dark:text-white ${
            placement === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
          } ${align === 'center' ? 'left-1/2 -translate-x-1/2' : 'right-0'}`}
        >
          {session.authenticated ? (
            <div>
              <p className="mb-1 text-xs uppercase tracking-wider text-zinc-500">
                Signed in via{' '}
                {session.provider === 'google'
                  ? 'Google'
                  : session.provider === 'github'
                    ? 'GitHub'
                    : session.provider === 'judge'
                      ? 'Judge Demo'
                      : 'Email'}
              </p>
              {session.email && <p className="mb-3 break-all font-medium">{session.email}</p>}
              <button
                type="button"
                onClick={signOutEmail}
                className="cursor-pointer font-medium underline"
              >
                Sign out
              </button>
            </div>
          ) : (
            <>
              <p className="mb-1 font-semibold">Log in or sign up</p>
              <p className="mb-3 text-xs text-zinc-600 dark:text-zinc-400">
                Your first sign-in creates your private Cognify AI workspace.
              </p>
              {failed && (
                <p role="alert" className="mb-2 text-xs text-red-500">
                  Sign-in failed. Please try again.
                </p>
              )}
              <div className="space-y-2">
                {session.googleEnabled && session.googleLoginUrl && (
                  <a
                    href={session.googleLoginUrl}
                    className="block rounded-full border px-3 py-2 text-center font-medium hover:bg-zinc-100 dark:border-white/15 dark:hover:bg-[#3a3a3a]"
                  >
                    Continue with Google
                  </a>
                )}
                {session.githubEnabled && session.githubLoginUrl && (
                  <a
                    href={session.githubLoginUrl}
                    className="block rounded-full border px-3 py-2 text-center font-medium hover:bg-zinc-100 dark:border-white/15 dark:hover:bg-[#3a3a3a]"
                  >
                    Continue with GitHub
                  </a>
                )}
                {(session.emailAuthEnabled || session.judgeEnabled) && (
                  <div className="flex gap-2">
                    <Link
                      href="/login"
                      className="flex-1 rounded-full bg-neutral-900 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-[#171717] dark:hover:bg-neutral-200"
                    >
                      Log in
                    </Link>
                    <Link
                      href="/signup"
                      className="flex-1 rounded-full border px-3 py-2 text-center text-xs font-medium hover:bg-zinc-100 dark:border-white/15 dark:hover:bg-[#3a3a3a]"
                    >
                      Sign up
                    </Link>
                  </div>
                )}
              </div>
            <p className="mt-3 border-t pt-2 text-[11px] text-zinc-500 dark:border-zinc-800">
              <Link href="/privacy" className="hover:underline">
                Privacy
              </Link>
              {' · '}
              <Link href="/terms" className="hover:underline">
                Terms
              </Link>
            </p>
          </>
        )}
      </div>
    </details>
  );
}
