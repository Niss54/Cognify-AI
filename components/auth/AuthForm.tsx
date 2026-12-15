'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Github,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

export type AuthMode = 'signin' | 'signup' | 'forgot' | 'reset' | 'otp';

export interface AuthSessionStatus {
  googleEnabled: boolean;
  googleLoginUrl: string | null;
  githubEnabled: boolean;
  githubLoginUrl: string | null;
  judgeEnabled: boolean;
  emailAuthEnabled: boolean;
  resendEnabled: boolean;
  authenticated: boolean;
  provider: 'google' | 'github' | 'email' | 'judge' | null;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
  ownerId: string | null;
}

interface SecurityChallengeState {
  question: string;
  token: string;
}

export const JUDGE_DEMO_EMAIL_HINT = 'judge@cognifier.in';
export const JUDGE_DEMO_PASS_HINT = 'CognifyJudge#2026';

export function AuthForm({
  initialMode,
  resetToken,
  variant = 'page',
  initialSession = null,
  onClose,
  onAuthenticated,
}: {
  initialMode: 'signin' | 'signup' | 'reset';
  resetToken?: string;
  variant?: 'page' | 'modal';
  initialSession?: AuthSessionStatus | null;
  onClose?: () => void;
  onAuthenticated?: (meta: { isNewSignup: boolean }) => void;
}) {
  const [step, setStep] = useState<'identify' | 'credentials'>(
    initialMode === 'reset' || initialMode === 'signup' ? 'credentials' : 'identify',
  );
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [status, setStatus] = useState<AuthSessionStatus | null>(initialSession);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpPurpose, setOtpPurpose] = useState<'sign-in' | 'email-verification'>('sign-in');
  const [showPassword, setShowPassword] = useState(false);
  const [showJudgeBox, setShowJudgeBox] = useState(false);
  const [challenge, setChallenge] = useState<SecurityChallengeState | null>(null);
  const [challengeAnswer, setChallengeAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AuthSessionStatus | null) => {
        if (data) setStatus(data);
      })
      .catch(() => undefined);
  }, []);

  function completeAuth(isNewSignup: boolean) {
    try {
      if (isNewSignup) {
        sessionStorage.setItem('cognify.needsOnboarding', '1');
      }
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event('auth-change'));
    if (onAuthenticated) {
      onAuthenticated({ isNewSignup });
    } else {
      window.location.href = '/';
    }
  }

  async function callAuth(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const payload = challenge
        ? { ...body, challengeToken: challenge.token, challengeAnswer }
        : body;
      const response = await fetch('/api/auth/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        requiresVerification?: boolean;
        requiresSignIn?: boolean;
        welcomeSent?: boolean;
        verificationCodeSent?: boolean;
        challenge?: SecurityChallengeState;
      };
      if (data.challenge) {
        setChallenge(data.challenge);
        setChallengeAnswer('');
      }
      if (!response.ok || !data.ok) {
        setError(data.error ?? 'Something went wrong. Please try again.');
        return null;
      }
      setChallenge(null);
      setChallengeAnswer('');
      return data;
    } catch {
      setError('Network error. Check your connection and try again.');
      return null;
    } finally {
      setBusy(false);
    }
  }

  function handleContinueEmail(event: FormEvent) {
    event.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    setError(null);
    setEmail(cleaned);
    setStep('credentials');
    if (cleaned.toLowerCase() === JUDGE_DEMO_EMAIL_HINT) {
      setMode('signin');
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (mode === 'signup') {
      const res = await callAuth({ action: 'signup', name, email, password });
      if (!res) return;
      if (res.requiresVerification) {
        setOtpPurpose('email-verification');
        setNotice(
          res.verificationCodeSent
            ? 'Account created! Enter the 6-digit verification code sent to your email.'
            : 'Account created! Check your email for a verification link or click Resend OTP below.',
        );
        setMode('otp');
      } else {
        completeAuth(true);
      }
    } else if (mode === 'signin') {
      const res = await callAuth({ action: 'signin', email, password });
      if (res) completeAuth(false);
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
        setStep('credentials');
      }
    } else if (mode === 'otp') {
      const res = await callAuth({
        action: 'verify-otp',
        email,
        otp,
        type: otpPurpose,
      });
      if (!res) return;
      if (res.requiresSignIn) {
        setNotice('Email verified! Enter your password below to sign in.');
        setMode('signin');
      } else {
        completeAuth(otpPurpose === 'email-verification');
      }
    }
  }

  async function handleSendOtp(purpose: 'sign-in' | 'email-verification' = 'sign-in') {
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address first.');
      return;
    }
    setOtpPurpose(purpose);
    const res = await callAuth({ action: 'send-otp', email, type: purpose });
    if (res) {
      setNotice(res.message ?? 'Verification code sent to your email.');
      setMode('otp');
      setStep('credentials');
    }
  }

  async function handleMagicLink() {
    if (!email.trim() || !email.includes('@')) {
      setError('Enter your email address first.');
      return;
    }
    const res = await callAuth({ action: 'magic-link', email });
    if (res) setNotice(res.message ?? 'Magic sign-in link sent to your email.');
  }

  function handleFillJudgeCredentials() {
    setEmail(JUDGE_DEMO_EMAIL_HINT);
    setPassword(JUDGE_DEMO_PASS_HINT);
    setMode('signin');
    setStep('credentials');
    setError(null);
    setNotice('Hackathon Judge credentials filled. Click Log in to continue.');
  }

  const card = (
    <div
      data-testid="cognify-auth-card"
      className="relative w-full max-w-[400px] rounded-3xl border border-black/10 bg-white p-7 text-neutral-900 shadow-2xl dark:border-white/12 dark:bg-[#2f2f2f] dark:text-[#ececec]"
    >
      {variant === 'modal' && onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          data-testid="auth-modal-close"
          className="absolute right-4 top-4 inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <X className="size-4" />
        </button>
      ) : null}

      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-2xl border border-black/10 bg-neutral-100 p-1.5 dark:border-white/10 dark:bg-[#212121]">
          <img src="/cognify-ai-mark.png" alt="" className="size-7 object-contain" />
        </div>
        <h1 className="text-[24px] font-semibold tracking-tight text-neutral-900 dark:text-white">
          {mode === 'reset'
            ? 'Set a new password'
            : mode === 'forgot'
              ? 'Reset your password'
              : mode === 'otp'
                ? 'Check your inbox'
                : 'Log in or sign up'}
        </h1>
        <p className="mt-1.5 text-[13.5px] leading-snug text-neutral-500 dark:text-[#b4b4b4]">
          {mode === 'otp'
            ? `Enter the 6-digit code sent to ${email || 'your email'}.`
            : "Save classrooms, personalize AI classmates, and sync across web & Android."}
        </p>
      </div>

      {step === 'identify' ? (
        <div className="space-y-2.5">
          {status?.googleEnabled && status.googleLoginUrl ? (
            <a
              href={status.googleLoginUrl}
              data-testid="auth-google-btn"
              className="flex h-11 w-full items-center justify-center gap-3 rounded-full border border-neutral-300 bg-transparent px-4 text-sm font-medium text-neutral-900 transition hover:bg-neutral-100 dark:border-white/20 dark:text-white dark:hover:bg-[#3a3a3a]"
            >
              <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Continue with Google
            </a>
          ) : null}

          {status?.githubEnabled && status.githubLoginUrl ? (
            <a
              href={status.githubLoginUrl}
              data-testid="auth-github-btn"
              className="flex h-11 w-full items-center justify-center gap-3 rounded-full border border-neutral-300 bg-transparent px-4 text-sm font-medium text-neutral-900 transition hover:bg-neutral-100 dark:border-white/20 dark:text-white dark:hover:bg-[#3a3a3a]"
            >
              <Github className="size-4 shrink-0" aria-hidden="true" />
              Continue with GitHub
            </a>
          ) : (
            <button
              type="button"
              data-testid="auth-github-btn-pending"
              onClick={() =>
                setNotice(
                  'GitHub OAuth endpoints are wired! Add GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET in Railway env to activate one-click GitHub login.',
                )
              }
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-neutral-300 bg-transparent px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-white/20 dark:text-neutral-200 dark:hover:bg-[#3a3a3a]"
            >
              <Github className="size-4 shrink-0" aria-hidden="true" />
              Continue with GitHub
            </button>
          )}

          <div className="flex items-center gap-3 py-2 text-[11px] font-medium uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            <span className="h-px flex-1 bg-neutral-200 dark:bg-white/10" />
            OR
            <span className="h-px flex-1 bg-neutral-200 dark:bg-white/10" />
          </div>

          <form onSubmit={handleContinueEmail} className="space-y-3">
            <input
              id="auth-email-identify"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              aria-label="Email address"
              data-testid="auth-email-input"
              className="h-11 w-full rounded-full border border-neutral-300 bg-white px-4 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-neutral-500 dark:border-white/20 dark:bg-[#212121] dark:text-white dark:placeholder:text-neutral-500 dark:focus:border-white/40"
            />
            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300"
              >
                {error}
              </p>
            ) : null}
            {notice ? (
              <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                {notice}
              </p>
            ) : null}
            <button
              type="submit"
              data-testid="auth-continue-btn"
              className="h-11 w-full cursor-pointer rounded-full bg-neutral-900 text-sm font-semibold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-[#171717] dark:hover:bg-neutral-200"
            >
              Continue
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-4">
          {mode !== 'reset' ? (
            <div className="flex items-center justify-between gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs dark:border-white/10 dark:bg-[#212121]">
              <span className="truncate font-medium text-neutral-800 dark:text-neutral-200">
                {email || 'Enter your email'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setStep('identify');
                  setError(null);
                  setNotice(null);
                }}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-medium text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
              >
                <ArrowLeft className="size-3" /> Change
              </button>
            </div>
          ) : null}

          {mode !== 'reset' && mode !== 'forgot' ? (
            <div
              role="tablist"
              aria-label="Authentication method"
              className="grid grid-cols-3 rounded-full bg-neutral-100 p-1 text-xs font-medium dark:bg-[#212121]"
            >
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
                className={`cursor-pointer rounded-full py-1.5 transition ${
                  mode === 'signin'
                    ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#3a3a3a] dark:text-white'
                    : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400'
                }`}
              >
                Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('otp');
                  setError(null);
                }}
                data-testid="auth-tab-otp"
                className={`cursor-pointer rounded-full py-1.5 transition ${
                  mode === 'otp'
                    ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#3a3a3a] dark:text-white'
                    : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400'
                }`}
              >
                Email OTP
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                data-testid="auth-tab-signup"
                className={`cursor-pointer rounded-full py-1.5 transition ${
                  mode === 'signup'
                    ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#3a3a3a] dark:text-white'
                    : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400'
                }`}
              >
                Sign up
              </button>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-3">
            {(!email || mode === 'signup') && mode !== 'reset' ? (
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="h-11 w-full rounded-full border border-neutral-300 bg-white px-4 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-500 dark:border-white/20 dark:bg-[#212121] dark:text-white"
              />
            ) : null}

            {mode === 'signup' ? (
              <input
                type="text"
                required
                minLength={1}
                maxLength={80}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="h-11 w-full rounded-full border border-neutral-300 bg-white px-4 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-500 dark:border-white/20 dark:bg-[#212121] dark:text-white"
              />
            ) : null}

            {mode === 'signin' || mode === 'signup' || mode === 'reset' ? (
              <div className="relative">
                <input
                  id="auth-password-field"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signin' ? 1 : 8}
                  maxLength={128}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Password (min 8 chars)' : 'Password'}
                  data-testid="auth-password-input"
                  className="h-11 w-full rounded-full border border-neutral-300 bg-white pl-4 pr-11 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-500 dark:border-white/20 dark:bg-[#212121] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-neutral-400 hover:text-neutral-700 dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            ) : null}

            {mode === 'otp' ? (
              <div className="space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{4,10}"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="6-digit OTP code"
                    data-testid="auth-otp-input"
                    className="h-11 min-w-0 flex-1 rounded-full border border-neutral-300 bg-white px-4 text-center font-mono text-base tracking-[0.25em] text-neutral-900 outline-none placeholder:tracking-normal placeholder:font-sans placeholder:text-sm dark:border-white/20 dark:bg-[#212121] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSendOtp(otpPurpose)}
                    data-testid="auth-send-otp-btn"
                    className="h-11 shrink-0 cursor-pointer rounded-full border border-neutral-300 px-3.5 text-xs font-medium text-neutral-800 transition hover:bg-neutral-100 disabled:opacity-50 dark:border-white/20 dark:text-white dark:hover:bg-[#3a3a3a]"
                  >
                    Send code
                  </button>
                </div>
              </div>
            ) : null}

            {challenge ? (
              <div className="space-y-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                <p className="font-medium text-amber-700 dark:text-amber-300">
                  Security check: {challenge.question}
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={challengeAnswer}
                  onChange={(e) => setChallengeAnswer(e.target.value)}
                  placeholder="Enter integer x"
                  className="h-9 w-full rounded-full border border-amber-500/40 bg-white px-3 text-xs text-neutral-900 outline-none dark:bg-[#212121] dark:text-white"
                />
              </div>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300"
              >
                {error}
              </p>
            ) : null}
            {notice ? (
              <p
                role="status"
                className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
              >
                {notice}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              data-testid="auth-submit-btn"
              className="h-11 w-full cursor-pointer rounded-full bg-neutral-900 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-[#171717] dark:hover:bg-neutral-200"
            >
              {busy
                ? 'Please wait…'
                : mode === 'signup'
                  ? 'Create account'
                  : mode === 'forgot'
                    ? 'Send reset link'
                    : mode === 'reset'
                      ? 'Update password'
                      : mode === 'otp'
                        ? 'Verify code & log in'
                        : 'Log in'}
            </button>

            {mode === 'signin' ? (
              <div className="flex items-center justify-between pt-1 text-xs text-neutral-500 dark:text-neutral-400">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSendOtp('sign-in')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-neutral-900 dark:hover:text-white"
                >
                  <KeyRound className="size-3.5" /> Email OTP instead
                </button>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleMagicLink()}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-neutral-900 dark:hover:text-white"
                  >
                    <Mail className="size-3.5" /> Magic link
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('forgot')}
                    className="cursor-pointer hover:text-neutral-900 dark:hover:text-white"
                  >
                    Forgot?
                  </button>
                </div>
              </div>
            ) : null}

            {mode === 'forgot' ? (
              <button
                type="button"
                onClick={() => setMode('signin')}
                className="w-full cursor-pointer text-center text-xs text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
              >
                Back to password sign in
              </button>
            ) : null}
          </form>
        </div>
      )}

      {/* Hackathon Judge Demo Quick Access */}
      {status?.judgeEnabled !== false && mode !== 'reset' ? (
        <div className="mt-5 border-t border-neutral-200 pt-4 dark:border-white/10">
          <button
            type="button"
            data-testid="auth-judge-toggle"
            onClick={() => setShowJudgeBox((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between text-xs font-medium text-neutral-500 transition hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-emerald-500" />
              ConstructEd 2026 Judge Access
            </span>
            <span>{showJudgeBox ? 'Hide' : 'Demo credentials'}</span>
          </button>
          {showJudgeBox ? (
            <div
              data-testid="auth-judge-box"
              className="mt-2.5 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-white/10 dark:bg-[#212121]"
            >
              <div className="space-y-1 text-neutral-600 dark:text-neutral-300">
                <p>
                  Email: <code className="font-mono text-neutral-900 dark:text-white">{JUDGE_DEMO_EMAIL_HINT}</code>
                </p>
                <p>
                  Password: <code className="font-mono text-neutral-900 dark:text-white">{JUDGE_DEMO_PASS_HINT}</code>
                </p>
              </div>
              <button
                type="button"
                data-testid="auth-judge-fill-btn"
                onClick={handleFillJudgeCredentials}
                className="mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-neutral-700 dark:bg-white/12 dark:text-white dark:hover:bg-white/20"
              >
                <CheckCircle2 className="size-3.5 text-emerald-400" />
                Fill Judge Credentials
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <p className="mt-5 text-center text-[11px] text-neutral-400 dark:text-neutral-500">
        <Link href="/terms" className="underline hover:text-neutral-600 dark:hover:text-neutral-300">
          Terms of Use
        </Link>
        {' · '}
        <Link href="/privacy" className="underline hover:text-neutral-600 dark:hover:text-neutral-300">
          Privacy Policy
        </Link>
        {' · '}
        <span className="inline-flex items-center gap-1">
          <Sparkles className="size-3" /> Cognify AI
        </span>
      </p>
    </div>
  );

  if (variant === 'modal') {
    return card;
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f8f9fc] px-4 py-12 dark:bg-[#212121]">
      {card}
    </main>
  );
}
