import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — Cognify AI',
  description:
    'How Cognify AI collects, uses, stores, and protects account data, uploaded learning materials, cookies, and email notifications.',
};

const UPDATED_DATE = 'December 14, 2026';

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-[#f6f7fb] text-[#141625] dark:bg-[#212121] dark:text-[#ececec]">
      <div className="mx-auto max-w-3xl px-6 py-12 sm:py-16">
        <div className="mb-8 flex items-center justify-between gap-4 border-b border-[#e2e6f0] pb-6 dark:border-white/10">
          <Link
            href="/"
            className="text-sm font-semibold tracking-tight text-[#722ed1] hover:underline dark:text-[#b37feb]"
          >
            &larr; Back to Cognify AI
          </Link>
          <span className="text-xs text-[#64708a] dark:text-neutral-400">
            Last updated: {UPDATED_DATE}
          </span>
        </div>

        <article className="space-y-8 rounded-2xl border border-[#e2e6f0] bg-white p-8 shadow-sm dark:border-white/10 dark:bg-[#2a2a2a] sm:p-10">
          <header className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#722ed1] dark:text-[#68eacd]">
              Legal &amp; Data Protection
            </p>
            <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">
              Privacy Policy
            </h1>
            <p className="text-sm leading-relaxed text-[#525870] dark:text-neutral-300">
              Cognify AI (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;the service&rdquo;) helps
              learners and educators turn topics and uploaded materials into interactive multi-agent
              classrooms. This policy explains what information we process when you use the web
              app, PWA, iOS/macOS app, or Android app.
            </p>
          </header>

          <section className="space-y-3 text-sm leading-relaxed text-[#272b3f] dark:text-neutral-200">
            <h2 className="text-lg font-semibold text-[#141625] dark:text-white">
              1. Information We Collect
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Google Sign-In (optional):</strong> When you sign in with Google, we
                request only the <code>openid</code> and <code>email</code> scopes. We store a
                SHA-256 hashed subject identifier as your internal owner ID and keep your verified
                email in an encrypted/signed session cookie. We do not request access to Gmail,
                Google Drive, Contacts, or Calendar.
              </li>
              <li>
                <strong>Email &amp; Password Accounts (optional):</strong> When you register or
                sign in with email, credentials and verification workflows (email verification, OTP,
                magic link, and password reset) are handled by Neon Auth (Managed Better Auth).
              </li>
              <li>
                <strong>Learning Content &amp; Uploads:</strong> Topics, prompts, chat histories,
                generated classrooms, quizzes, and PDFs or documents you upload are stored in our
                database and object storage scoped to your owner account.
              </li>
              <li>
                <strong>Technical Metadata:</strong> Basic request metadata (such as browser user
                agent for sign-in security alerts and server health diagnostics) may be processed to
                protect accounts and prevent abuse.
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#272b3f] dark:text-neutral-200">
            <h2 className="text-lg font-semibold text-[#141625] dark:text-white">
              2. How We Use Information
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>Authenticate you and isolate your classrooms from other users.</li>
              <li>Generate lessons, narration, slides, and interactive simulations you request.</li>
              <li>
                Send transactional emails via <strong>Resend</strong> (such as welcome messages,
                sign-in alerts, email verification, password resets, classroom-ready alerts, and
                requested learning digests).
              </li>
              <li>Rate-limit abuse, maintain uptime, and investigate technical issues.</li>
            </ul>
            <p>
              We do <strong>not</strong> sell your personal information or use it for third-party
              advertising.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#272b3f] dark:text-neutral-200">
            <h2 className="text-lg font-semibold text-[#141625] dark:text-white">
              3. Cookies &amp; Local Storage
            </h2>
            <p>
              Cognify AI uses strictly necessary cookies and local browser storage for sign-in
              sessions, CSRF protection, anonymous guest isolation, and offline PWA shell caching:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <code>__Host-cognify_google</code> / <code>cognify_google</code> &amp;{' '}
                <code>_flow</code>: signed Google OAuth session and PKCE flow cookies.
              </li>
              <li>
                <code>__Secure-neon-auth.session_token</code> /{' '}
                <code>neon-auth.session_token</code>, <code>cognify_auth_email</code>, and{' '}
                <code>cognify_neon_upstream</code>: Neon Auth email/password session cookies.
              </li>
              <li>
                Guest isolation cookie: keeps guest classrooms isolated in your browser before you
                sign in.
              </li>
              <li>
                <code>cognify_ai_access</code>: optional shared access-gate cookie on restricted
                deployments.
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#272b3f] dark:text-neutral-200">
            <h2 className="text-lg font-semibold text-[#141625] dark:text-white">
              4. Third-Party Processors
            </h2>
            <p>Depending on the features you use, data may be processed by:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Infrastructure &amp; Database:</strong> Railway (application hosting),
                Vercel (edge proxy), and Neon (PostgreSQL database, Auth, and Object Storage).
              </li>
              <li>
                <strong>AI &amp; Media Providers:</strong> Configured LLM, web search, and speech
                providers (for example Google Gemini, DeepSeek, Tavily, or ElevenLabs) strictly to
                fulfill requests you initiate.
              </li>
              <li>
                <strong>Email Delivery:</strong> Resend (transactional account and learning emails).
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#272b3f] dark:text-neutral-200">
            <h2 className="text-lg font-semibold text-[#141625] dark:text-white">
              5. Security, Retention &amp; Deletion
            </h2>
            <p>
              All production traffic uses HTTPS, session cookies are marked <code>HttpOnly</code>{' '}
              and <code>SameSite=Lax</code> (and <code>Secure</code> over HTTPS), and sensitive
              credentials are stored server-side. You may sign out at any time, delete individual
              courses and materials from your workspace, or request full account data deletion.
            </p>
            <p>
              To request data export, deletion, or raise a privacy question, contact the operator
              listed on the Cognify AI repository:{' '}
              <a
                href="https://github.com/Niss54/Cognify-AI/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#722ed1] underline dark:text-[#b37feb]"
              >
                github.com/Niss54/Cognify-AI
              </a>
              .
            </p>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e2e6f0] pt-6 text-xs text-[#64708a] dark:border-white/10 dark:text-neutral-400">
            <span>Cognify AI &middot; Built by NISS</span>
            <div className="flex items-center gap-4">
              <Link href="/terms" className="text-[#722ed1] hover:underline dark:text-[#b37feb]">
                Terms of Service
              </Link>
              <Link href="/login" className="text-[#722ed1] hover:underline dark:text-[#b37feb]">
                Sign In
              </Link>
            </div>
          </footer>
        </article>
      </div>
    </main>
  );
}
