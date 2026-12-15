'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CircleUserRound } from 'lucide-react';

interface UnifiedSession {
  googleEnabled: boolean;
  googleLoginUrl: string | null;
  emailAuthEnabled: boolean;
  authenticated: boolean;
  provider: 'google' | 'email' | null;
  email: string | null;
}

export function GoogleAccount({
  placement = 'down',
  align = 'right',
}: {
  placement?: 'down' | 'up';
  align?: 'right' | 'center';
} = {}) {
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

  if (!session || (!session.googleEnabled && !session.emailAuthEnabled)) return null;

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
        className="flex cursor-pointer list-none items-center gap-2 rounded-full px-2 py-2 hover:bg-violet-100 dark:hover:bg-violet-950"
      >
        <CircleUserRound size={19} />
        <span className="hidden sm:inline">{session.authenticated ? 'Account' : 'Sign in'}</span>
      </summary>
      <div
        className={`absolute z-50 w-64 rounded-2xl border bg-white p-4 text-left text-zinc-950 shadow-lg dark:border-zinc-800 dark:bg-zinc-900 dark:text-white ${
          placement === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
        } ${align === 'center' ? 'left-1/2 -translate-x-1/2' : 'right-0'}`}
      >
        {session.authenticated ? (
          <div>
            <p className="mb-1 text-xs uppercase tracking-wider text-zinc-500">
              Signed in via {session.provider === 'google' ? 'Google' : 'Email'}
            </p>
            {session.email && <p className="mb-3 break-all font-medium">{session.email}</p>}
            {session.provider === 'google' ? (
              <form action="/api/auth/google" method="post">
                <button className="cursor-pointer font-medium underline">Sign out</button>
              </form>
            ) : (
              <button
                type="button"
                onClick={signOutEmail}
                className="cursor-pointer font-medium underline"
              >
                Sign out
              </button>
            )}
          </div>
        ) : (
          <>
            <p className="mb-1 font-semibold">Sign in or sign up</p>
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
                  className="block rounded-full border px-3 py-2 text-center font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  Continue with Google
                </a>
              )}
              {session.emailAuthEnabled && (
                <div className="flex gap-2">
                  <Link
                    href="/login"
                    className="flex-1 rounded-full bg-[#722ed1] px-3 py-2 text-center text-xs font-semibold text-white hover:bg-[#5b21b6]"
                  >
                    Email Sign in
                  </Link>
                  <Link
                    href="/signup"
                    className="flex-1 rounded-full border px-3 py-2 text-center text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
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
