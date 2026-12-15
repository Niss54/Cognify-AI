'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

interface PrefState {
  loading: boolean;
  emailMasked: string | null;
  unsubscribed: boolean;
  error: string | null;
  notice: string | null;
}

export function UnsubscribeClient({ token }: { token?: string }) {
  const [state, setState] = useState<PrefState>({
    loading: Boolean(token),
    emailMasked: null,
    unsubscribed: false,
    error: null,
    notice: null,
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    fetch(`/api/email/unsubscribe?format=json&token=${encodeURIComponent(token)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          emailMasked?: string;
          unsubscribed?: boolean;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          setState({
            loading: false,
            emailMasked: null,
            unsubscribed: false,
            error: data.error ?? 'This unsubscribe link is invalid.',
            notice: null,
          });
          return;
        }
        setState({
          loading: false,
          emailMasked: data.emailMasked ?? null,
          unsubscribed: Boolean(data.unsubscribed),
          error: null,
          notice: null,
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: 'Could not verify this unsubscribe link right now.',
          }));
        }
      });
    return () => controller.abort();
  }, [token]);

  async function updatePreference(action: 'unsubscribe' | 'resubscribe') {
    if (!token) return;
    setBusy(true);
    try {
      const res = await fetch('/api/email/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, action }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        unsubscribed?: boolean;
        emailMasked?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setState((prev) => ({
          ...prev,
          error: data.error ?? 'Unable to update email preferences.',
          notice: null,
        }));
        return;
      }
      setState({
        loading: false,
        emailMasked: data.emailMasked ?? state.emailMasked,
        unsubscribed: Boolean(data.unsubscribed),
        error: null,
        notice: data.unsubscribed
          ? 'You have been unsubscribed from Cognify AI onboarding, digest, and learning update emails.'
          : 'Welcome back! You are re-subscribed to Cognify AI learning updates.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f6f7fb] px-4 py-12 text-[#141625] dark:bg-[#212121] dark:text-[#ececec]">
      <div className="w-full max-w-md rounded-2xl border border-[#e2e6f0] bg-white p-8 shadow-sm dark:border-white/10 dark:bg-[#2a2a2a]">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#722ed1] dark:text-[#68eacd]">
          Email Preferences
        </p>
        <h1 className="mt-2 font-serif text-2xl font-bold tracking-tight">
          Manage your Cognify AI emails
        </h1>

        {!token ? (
          <p className="mt-4 text-sm leading-relaxed text-[#525870] dark:text-neutral-300">
            Open the personal <strong>Unsubscribe</strong> link at the bottom of any Cognify AI
            email to update your preferences in one click.
          </p>
        ) : state.loading ? (
          <p className="mt-4 text-sm text-[#525870] dark:text-neutral-300">
            Checking your email preferences&hellip;
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {state.emailMasked && (
              <p className="text-sm text-[#272b3f] dark:text-neutral-200">
                Account: <strong>{state.emailMasked}</strong>
              </p>
            )}
            {state.error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                {state.error}
              </div>
            )}
            {state.notice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                {state.notice}
              </div>
            )}
            {!state.error && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  updatePreference(state.unsubscribed ? 'resubscribe' : 'unsubscribe')
                }
                className={
                  state.unsubscribed
                    ? 'w-full cursor-pointer rounded-xl bg-[#722ed1] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5b21b6] disabled:opacity-60'
                    : 'w-full cursor-pointer rounded-xl border border-[#d6dae6] px-4 py-2.5 text-sm font-semibold hover:bg-[#f4f5fa] disabled:opacity-60 dark:border-white/15 dark:hover:bg-white/5'
                }
              >
                {busy
                  ? 'Updating…'
                  : state.unsubscribed
                    ? 'Resubscribe to Learning Updates'
                    : 'Unsubscribe from Learning Emails'}
              </button>
            )}
            <p className="text-xs leading-relaxed text-[#64708a] dark:text-neutral-400">
              Important security messages (email verification codes, password resets, and sign-in
              alerts) remain enabled to keep your account safe.
            </p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-[#e7eaf3] pt-4 text-xs text-[#64708a] dark:border-white/10 dark:text-neutral-400">
          <Link href="/" className="text-[#722ed1] hover:underline dark:text-[#b37feb]">
            &larr; Back to Cognify AI
          </Link>
          <Link href="/privacy" className="hover:underline">
            Privacy Policy
          </Link>
        </div>
      </div>
    </main>
  );
}
