'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Mail, KeyRound, Sparkles } from 'lucide-react';

type AuthMode = 'signin' | 'signup' | 'forgot' | 'reset' | 'otp';

interface SessionStatus {
  googleEnabled: boolean;
  googleLoginUrl: string | null;
  emailAuthEnabled: boolean;
  authenticated: boolean;
  email: string | null;
}

export function AuthForm({
  initialMode,
  resetToken,
}: {
  initialMode: 'signin' | 'signup' | 'reset';
  resetToken?: string;
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [status, setStatus] = useState<SessionStatus | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SessionStatus | null) => {
        if (data) setStatus(data);
      })
      .catch(() => undefined);
  }, []);

  async function callAuth(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/auth/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        requiresVerification?: boolean;
      };
      if (!response.ok || !data.ok) {
        setError(data.error ?? 'Something went wrong. Please try again.');
        return null;
      }
      return data;
    } catch {
      setError('Network error. Check your connection and try again.');
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (mode === 'signup') {
      const res = await callAuth({ action: 'signup', name, email, password });
      if (!res) return;
      if (res.requiresVerification) {
        setNotice('Account created! Enter the verification code or link sent to your email.');
        setMode('otp');
      } else {
        window.location.href = '/workspace';
      }
    } else if (mode === 'signin') {
      const res = await callAuth({ action: 'signin', email, password });
      if (res) window.location.href = '/workspace';
    } else if (mode === 'forgot') {
      const res = await callAuth({ action: 'forgot-password', email });
      if (res) setNotice(res.message ?? 'Check your email for a password reset link.');
    } else if (mode === 'reset') {
      const res = await callAuth({
        action: 'reset-password',
        token: resetToken ?? '',
        newPassword: password,
      });
      if (res) {
        setNotice(res.message ?? 'Password updated. You can sign in now.');
        setMode('signin');
      }
    } else if (mode === 'otp') {
      const res = await callAuth({ action: 'verify-otp', email, otp });
      if (res) window.location.href = '/workspace';
    }
  }

  async function handleSendOtp() {
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }
    const res = await callAuth({ action: 'send-otp', email, type: 'sign-in' });
    if (res) {
      setNotice(res.message ?? 'Verification code sent.');
      setMode('otp');
    }
  }

  async function handleMagicLink() {
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }
    const res = await callAuth({ action: 'magic-link', email });
    if (res) setNotice(res.message ?? 'Magic sign-in link sent to your email.');
  }

  const heading =
    mode === 'signup'
      ? 'Create your Cognify AI account'
      : mode === 'forgot'
        ? 'Reset your password'
        : mode === 'reset'
          ? 'Set a new password'
          : mode === 'otp'
            ? 'Verify with one-time code'
            : 'Sign in to Cognify AI';

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f8f9fc] px-4 py-10 text-[#141625] dark:bg-[#0b0d14] dark:text-[#f3f4f8]">
      <div className="w-full max-w-md rounded-2xl border border-[#e2e6f0] bg-white p-7 shadow-sm dark:border-[#22273b] dark:bg-[#141724]">
        <div className="mb-6 flex items-center gap-3">
          <img
            src="/icons/icon-192.png"
            alt="Cognify AI"
            width={40}
            height={40}
            className="rounded-xl"
          />
          <div>
            <p className="text-base font-bold tracking-tight">Cognify AI</p>
            <p className="text-xs text-[#525870] dark:text-[#a0a7c0]">Built by NISS</p>
          </div>
        </div>

        <h1 className="text-xl font-semibold tracking-tight">{heading}</h1>
        <p className="mt-1 text-sm text-[#525870] dark:text-[#a0a7c0]">
          {mode === 'signup'
            ? 'Save your classrooms, handouts, and learning progress securely.'
            : mode === 'otp'
              ? 'Enter the numeric code sent to your inbox.'
              : 'Continue to your interactive multi-agent classroom studio.'}
        </p>

        {status?.authenticated && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
            Already signed in{status.email ? ` as ${status.email}` : ''}.{' '}
            <Link href="/workspace" className="font-semibold underline">
              Open workspace
            </Link>
          </div>
        )}

        {status?.googleEnabled && status.googleLoginUrl && (mode === 'signin' || mode === 'signup') && (
          <div className="mt-5">
            <a
              href={status.googleLoginUrl}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d6dae6] bg-white px-4 py-2.5 text-sm font-medium transition hover:bg-[#f4f5fa] dark:border-[#2d334c] dark:bg-[#1a1f33] dark:hover:bg-[#232942]"
            >
              <Sparkles className="size-4 text-[#722ed1]" />
              Continue with Google
            </a>
            <div className="my-4 flex items-center gap-3 text-xs text-[#64708a]">
              <span className="h-px flex-1 bg-[#e7eaf3] dark:bg-[#22273b]" />
              OR
              <span className="h-px flex-1 bg-[#e7eaf3] dark:bg-[#22273b]" />
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {notice && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="mb-1 block text-xs font-medium">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-[#d6dae6] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#722ed1] dark:border-[#2d334c] dark:bg-[#0b0d14]"
              />
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <label htmlFor="auth-email" className="mb-1 block text-xs font-medium">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#d6dae6] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#722ed1] dark:border-[#2d334c] dark:bg-[#0b0d14]"
              />
            </div>
          )}

          {(mode === 'signin' || mode === 'signup' || mode === 'reset') && (
            <div>
              <label htmlFor="auth-password" className="mb-1 block text-xs font-medium">
                {mode === 'reset' ? 'New Password' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signin' ? 1 : 8}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signin' ? 'Enter password' : 'At least 8 characters'}
                  className="w-full rounded-xl border border-[#d6dae6] bg-white px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-[#722ed1] dark:border-[#2d334c] dark:bg-[#0b0d14]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64708a]"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'otp' && (
            <div>
              <label htmlFor="auth-otp" className="mb-1 block text-xs font-medium">
                One-Time Code
              </label>
              <input
                id="auth-otp"
                type="text"
                inputMode="numeric"
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full rounded-xl border border-[#d6dae6] bg-white px-3.5 py-2.5 text-center font-mono text-lg tracking-widest outline-none focus:border-[#722ed1] dark:border-[#2d334c] dark:bg-[#0b0d14]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full cursor-pointer rounded-xl bg-[#722ed1] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5b21b6] disabled:opacity-60"
          >
            {busy
              ? 'Please wait…'
              : mode === 'signup'
                ? 'Create Account'
                : mode === 'forgot'
                  ? 'Send Reset Link'
                  : mode === 'reset'
                    ? 'Update Password'
                    : mode === 'otp'
                      ? 'Verify Code'
                      : 'Sign In'}
          </button>
        </form>

        {(mode === 'signin' || mode === 'signup') && status?.emailAuthEnabled && (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleSendOtp}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#d6dae6] px-3 py-2 text-xs font-medium hover:bg-[#f4f5fa] dark:border-[#2d334c] dark:hover:bg-[#1e2235]"
            >
              <KeyRound className="size-3.5" />
              Email OTP
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleMagicLink}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#d6dae6] px-3 py-2 text-xs font-medium hover:bg-[#f4f5fa] dark:border-[#2d334c] dark:hover:bg-[#1e2235]"
            >
              <Mail className="size-3.5" />
              Magic Link
            </button>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between text-xs text-[#525870] dark:text-[#a0a7c0]">
          {mode === 'signin' ? (
            <>
              <button type="button" onClick={() => setMode('forgot')} className="hover:underline">
                Forgot password?
              </button>
              <button type="button" onClick={() => setMode('signup')} className="font-semibold text-[#722ed1] hover:underline">
                Create account
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setMode('signin')} className="font-semibold text-[#722ed1] hover:underline">
              Back to Sign In
            </button>
          )}
        </div>

        <p className="mt-6 border-t border-[#e7eaf3] pt-4 text-center text-[11px] leading-relaxed text-[#64708a] dark:border-[#22273b]">
          By continuing, you agree to our{' '}
          <Link href="/terms" className="text-[#722ed1] hover:underline">
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="text-[#722ed1] hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
