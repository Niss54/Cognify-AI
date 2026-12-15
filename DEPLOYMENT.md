# Cognify AI deployment

The Next.js application serves the UI, API and generation worker on [Railway](https://cognify-ai-production.up.railway.app). It runs one set of background jobs. [Cognify on Vercel](https://cognify-ai-blue.vercel.app) proxies requests to the same app using [vercel.json](./vercel.json). This avoids running an additional worker on a serverless host.

## Railway

1. Connect the repository root to the existing Railway service. Use the Dockerfile and the health check set by [railway.toml](./railway.toml). Keep the service awake for generation. Attach persistent storage at `/app/data` for local uploads and use an initialized PostgreSQL schema. Keep the same instance key across restarts.
2. Use [Railway public networking](https://docs.railway.com/networking/public-networking) to confirm the public domain. Both mobile clients default to `https://cognify-ai-production.up.railway.app`. For a different deployment, change their server settings and the rewrite destination.
3. Set these service variables through the Railway dashboard. Do not put real secrets in git, the public environment, the mobile apps or Vercel.

| Variable | Value or source |
| --- | --- |
| `DATABASE_URL` | Existing Neon Studio direct PostgreSQL URL with TLS and the scoped `cognify_studio` role. Retain the correct schema and search path. |
| `DATABASE_URL_UNPOOLED` | If set, use the same scoped direct URL. Remove any conflicting `DIRECT_URL` override. |
| `COGNIFY_AI_SECRET_KEY` | Existing stable encryption secret. Replacing it can make saved provider keys unreadable. |
| `OWNER_SINGLE_USER` | `false`. Unset `PERSISTENCE_SHARED_OWNER_ID` for individual accounts. |
| `COGNIFY_PUBLIC_URL` | `https://cognify-ai-production.up.railway.app` for the current primary site. No path. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth web application credentials for sign-in. Leave both unset to turn the buttons off. |
| `GOOGLE_SESSION_SECRET` | A separate random signing secret. Generate once with `openssl rand -hex 32` and save privately. |
| `COGNIFY_AI_CONFIG` | `configs/studio-hosted.yml` for the three-provider configuration below. |
| `STUDIO_GOOGLE` | Gemini API key for text generation. This is separate from OAuth. |
| `STUDIO_SEARCH` | Tavily key for web search. |
| `STUDIO_VOICE` | ElevenLabs key with audio generation permission. |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Neon Object Storage credentials and endpoint for the Studio bucket. |
| `ASSET_S3_BUCKET`, `AWS_S3_FORCE_PATH_STYLE` | `assets` and `true` for the existing bucket. Keep the same byte store for existing assets. |
| `ASSET_BYTE_EGRESS` | `redirect` for signed storage downloads, if the bucket permits the required browser access. |
| `ACCESS_CODE` | Optional shared gate for a restricted demo. Google sign-in still allows guest browsing and isn't a billing limit. |
| `RENDER_SERVICE_URL` | For server MP4 export, deploy [render-service](./render-service) separately and set its private URL after its health check passes. |
| `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` | Neon Auth (Managed Better Auth) endpoints for email/password sign-up, sign-in, OTP, magic link, and password reset. |
| `NEON_AUTH_SESSION_SECRET` | Optional fallback signing secret (16+ chars) for `cognify_auth_email` if neither `GOOGLE_SESSION_SECRET` nor `COGNIFY_AI_SECRET_KEY` is set. |
| `RESEND_API_KEY` | Resend API key for transactional emails (welcome, sign-in alert, verification, password reset, course ready, learning digest). |
| `RESEND_FROM_EMAIL` | Verified sender on your custom domain, e.g. `Cognify AI <no-reply@mail.yourdomain.com>`. Required together with `RESEND_API_KEY`. |
| `RESEND_REPLY_TO` | Optional reply-to email address for outgoing Resend emails. |

The supplied YAML requires **all three** referenced provider keys. Remove a provider and its slot together if unavailable. Image and video generation need separate supported models and slots. They are not enabled by this file. The editor flag `NEXT_PUBLIC_COGNIFY_AI_EDITOR_ENABLED=true` must be present during the Next.js build for editor deployments. Only non-secret public flags may use the `NEXT_PUBLIC_` prefix.

## Google sign-in and sign-up

1. Select a project in [Google Cloud](https://console.cloud.google.com/auth/overview). Configure Branding, support email, Audience and Data Access in [Google Auth Platform](https://developers.google.com/workspace/guides/configure-oauth-consent). For a student audience choose External. While testing, add the Google accounts used in the demo.
2. Under [Clients](https://console.cloud.google.com/auth/clients), create a **Web application** OAuth client. Add this exact authorized redirect URI for the current public site.
   
   `https://cognify-ai-production.up.railway.app/api/auth/google/callback`

   To keep sign-in on Vercel instead, use `COGNIFY_PUBLIC_URL=https://cognify-ai-blue.vercel.app` and register `https://cognify-ai-blue.vercel.app/api/auth/google/callback` as an authorized redirect URI. The server uses one primary host at a time.

   Use a separate development client with `http://localhost:3240/api/auth/google/callback` and the matching local public URL. Use the same host throughout. This server flow needs an authorized redirect, with no browser-side Google SDK.
3. Store the ID, client secret and session secret on the server and redeploy. Never paste a secret into a ticket. The app requests OpenID and verified email. First login assigns an owner based on the Google subject ID. Later logins resolve to the same owner. No password or Resend mailbox is involved. Existing single-user data is not automatically reassigned.
4. Add the policy links in Google Auth Platform Branding:
   - Privacy Policy URL: `https://cognify-ai-production.up.railway.app/privacy`
   - Terms of Service URL: `https://cognify-ai-production.up.railway.app/terms`
   - Application home page: `https://cognify-ai-production.up.railway.app`
5. Test two accounts in separate browser profiles. Create a private classroom as A, then verify that B cannot open its private URL. Verify sign-out and cancellation. Complete the required Google audience publishing and branding steps before giving judges access.
6. Native app sign-in opens the system browser under [Google's OAuth policy](https://developers.google.com/identity/protocols/oauth2/policies). The session stays in that browser. The embedded app has no native account handoff yet.

Public OAuth Client IDs (non-secret; keep Client Secret only in Railway Variables):
- **Web:** `156684708616-f52q3552j5lhfgaj49fthrqmi8rkulta.apps.googleusercontent.com`
- **Android (`com.niss.cognifyai`):** `156684708616-uqcok57aup1vm9uk8v7jgs1mdfs3mshh.apps.googleusercontent.com` (stored in `android/app/src/main/res/values/strings.xml`)
- **iOS (`com.niss.cognifyai`):** `156684708616-3uniee5ak8dctikqrelsdq2vffk9rusr.apps.googleusercontent.com` (stored in `apple/Sources/CognifyAIApp/Info.plist`)

## Email/password authentication (Neon Auth)

Full email/password UI and API routes are built in:

- Pages: `/login`, `/signup`, `/reset-password`, `/privacy`, `/terms`
- APIs: `GET /api/auth/session`, `POST /api/auth/email` (actions: `signup`, `signin`, `signout`, `send-otp`, `verify-otp`, `magic-link`, `forgot-password`, `reset-password`, `resend-verification`)

Set `NEON_AUTH_BASE_URL` (and optionally `NEON_AUTH_JWKS_URL`) on Railway. In the Neon Console → Auth → Trusted Domains, add `https://cognify-ai-production.up.railway.app` (and `https://cognify-ai-blue.vercel.app` if signing in there). Google sign-in and Neon Auth email/password work together when both are configured.

## Transactional email (Resend)

Built-in email engine (`lib/server/email/`) uses native `fetch` against `https://api.resend.com/emails` with 7 classic branded HTML + plain-text templates: `welcome`, `verifyEmail`, `passwordReset`, `signInAlert`, `courseReady`, `learningUpdate`, and `day3FollowUp`. Every template includes a visible **Unsubscribe** link (and outgoing emails carry RFC 8058 `List-Unsubscribe` + `List-Unsubscribe-Post` headers).

- `GET /api/email/status` — reports `{ configured, templates }`
- `GET /api/email/preview?template=welcome` — renders a safe CSP-locked HTML preview (`&format=text` for plain text)
- `POST /api/email/send` — sends notifications to the signed-in user's verified session email (rate-limited: 5/min/owner)
- `GET` / `POST /api/email/unsubscribe` + `/unsubscribe` — HMAC-signed one-click unsubscribe / resubscribe for non-security emails (`EMAIL_UNSUBSCRIBE_SECRET`, or falls back to `GOOGLE_SESSION_SECRET` / `COGNIFY_AI_SECRET_KEY`; security emails stay active).
- `POST` / `GET /api/email/automations/run` — runs due Day-3 follow-ups and weekly learning digests enrolled on `/signup`. Protected by `x-cognify-cron-secret: <CRON_SECRET>`. Paired with `.github/workflows/email-automations.yml` (set `EMAIL_AUTOMATION_URL` and `CRON_SECRET` GitHub repository secrets + `CRON_SECRET` on Railway to activate daily 09:00 UTC runs).
- `POST /api/webhooks/resend` — Svix-signed webhook handler (`RESEND_WEBHOOK_SECRET=whsec_...`) that logs delivery events (with masked recipients) and suppresses hard bounces / spam complaints in-process (add a PostgreSQL table before multi-replica scaling)

To send to all users (not just your Resend account email):

1. Open **Resend Dashboard → Domains → Add Domain** (e.g. `mail.yourdomain.com`).
2. Add the DNS records Resend provides to Cloudflare / Namecheap / GoDaddy:
   - **DKIM** (`TXT` record, e.g. `resend._domainkey.mail`)
   - **SPF** (`MX` and `TXT` records for `send.mail`)
   - **DMARC** (recommended `TXT` record on `_dmarc.yourdomain.com`: `v=DMARC1; p=none;`)
3. Wait until the domain status shows **Verified**.
4. Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL=Cognify AI <no-reply@mail.yourdomain.com>` on Railway and redeploy.
5. `welcome` and `signInAlert` emails send automatically on `/signup` and `/login` when Resend is configured. To send Neon Auth's own OTP / verification / reset links through your custom domain, configure Resend SMTP inside Neon Console → Auth → Email Provider.

## Vercel

Use the repository root and Framework Preset **Other**. Remove dashboard overrides forcing Next.js builds. The static output directory is `deploy/vercel`. The [external rewrite](https://vercel.com/docs/rewrites) targets the existing Railway origin. Vercel needs **zero API secrets** in this setup. If the Railway domain changes, update the rewrite before redeploying. Use the Railway URL directly for long streams and large file uploads if a proxy limit is reached.

The primary sign-in origin is `COGNIFY_PUBLIC_URL`. Login from a secondary hostname continues on the primary origin. Browser cookies and offline storage are isolated by hostname. To move the primary site, change this variable and the exact Google callback together. Never make Railway proxy back to Vercel.

## Acceptance checks

- Open `/api/health` on both domains. Verify JSON, individual capability flags and a numeric generation concurrency. A healthy server alone does not prove a provider can generate.
- Check `/api/auth/google?session=1` for `enabled` and the canonical login URL. Check `/manifest.webmanifest`, `/sw.js`, `/offline.html` and `/icons/icon-512.png`. Verify the offline page after a first online load. AI work requires a connection.
- Run `node scripts/check-mobile.cjs` on a production build with `TEST_ORIGIN` set to the chosen HTTPS origin. Set `TEST_WEBKIT=1` to use installed Playwright WebKit for the second profile. Browser emulation does not replace installing the app on Android and iOS.
- Run `node scripts/check-studio.cjs` against the local production server, then verify an actual generated class, narration, playback, reports, PPTX and MP4 exports on the deployed service.
- Before public launch, verify usage limits or a demo gate, rotate credentials that were shared in chat, check CI and confirm the signing configuration for native distributions. Check `/api/auth/session`, `/api/email/status`, `/login`, `/signup`, `/privacy`, and `/terms` on the deployed service.

## Security & rate limiting

- **Global middleware shield (`lib/server/security-shield.ts`, `middleware.ts`):**
  - Blocks vulnerability/credential scanner probes (`/.env`, `/.git`, `/wp-admin`, `/wp-login.php`, `/phpmyadmin`, `/xmlrpc.php`, `/.aws`, `/cgi-bin`) with `403` (+3 strikes).
  - Tiered per-IP sliding-window limits (enabled behind trusted proxies via `TRUST_PROXY_HEADERS=true`): `auth` (`20/min`), `email` (`10/min`), `expensive-ai` (`40/min`), `general-api` (`180/min`). Exempt: `/api/health`, `/api/webhooks/resend`, `/api/email/automations/run`, `/api/security/status`, `/api/sandbox/preview/resolve`.
  - Auto-quarantine: `>= 6` strikes within 10 min → 15-min IP block (`429` + `Retry-After`).
- **Account-level anomaly lockout (`app/api/auth/email/route.ts`):** 8 failed `signin` or `verify-otp` attempts in 15 min lock the email for 15 min across any IP and trigger a cooldown-gated `signInAlert` email (1 alert / 30 min).
- **Security telemetry:** `GET /api/security/status` (header `x-cognify-cron-secret: <CRON_SECRET>`) returns active quarantined IP count, locked account count, and last 25 masked audit events.
- **HTTP security headers (`next.config.ts`):** `HSTS`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`, `X-Permitted-Cross-Domain-Policies: none`, `poweredByHeader: false`.
- **In-process trade-off:** Rate limits, strikes, and lockouts live per Railway instance; pair with Vercel Edge Firewall (WAF) and move counters to Redis/PostgreSQL before scaling to multiple replicas.
