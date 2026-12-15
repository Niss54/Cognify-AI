import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { resolveRequestOwner } from '@/lib/server/identity/resolve';
import { attachOwnerCookies } from '@/lib/server/identity/with-owner';
import { sendTemplateEmail } from '@/lib/server/email/client';
import { googleConfig, readGoogleSession } from '@/lib/server/identity/host/google';
import { readAccountEmailCookie } from '@/lib/server/identity/host/neon-auth-client';

export const runtime = 'nodejs';

const sendSchema = z.discriminatedUnion('template', [
  z.object({ template: z.literal('welcome'), name: z.string().max(80).optional() }),
  z.object({
    template: z.literal('signInAlert'),
    method: z.string().min(1).max(40),
    deviceSummary: z.string().max(120).optional(),
  }),
  z.object({
    template: z.literal('courseReady'),
    courseTitle: z.string().min(1).max(120),
    coursePath: z
      .string()
      .regex(/^\/[a-zA-Z0-9/_-]*$/)
      .max(200)
      .optional(),
    highlights: z.array(z.string().max(180)).max(5).optional(),
  }),
  z.object({
    template: z.literal('learningUpdate'),
    headline: z.string().min(1).max(120),
    summary: z.string().min(1).max(500),
    items: z.array(z.string().max(180)).max(6).optional(),
  }),
]);

// Simple per-owner sliding window (prevents accidental duplicate clicks/spam).
const recentSends = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;

function allowSend(ownerId: string): boolean {
  const now = Date.now();
  const kept = (recentSends.get(ownerId) ?? []).filter((ts) => now - ts < WINDOW_MS);
  if (kept.length >= MAX_PER_WINDOW) {
    recentSends.set(ownerId, kept);
    return false;
  }
  kept.push(now);
  recentSends.set(ownerId, kept);
  return true;
}

async function resolveVerifiedRecipientEmail(request: NextRequest): Promise<string | null> {
  let google = null;
  try {
    google = googleConfig();
  } catch {
    google = null;
  }
  if (google) {
    const session = await readGoogleSession(google, request.cookies.get(google.cookie)?.value);
    if (session?.email) return session.email;
  }
  return readAccountEmailCookie(request.headers.get('cookie'));
}

export async function POST(request: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' };
  const owner = await resolveRequestOwner(request);
  const setCookies = owner.ok ? owner.setCookies : [];
  const respond = (response: NextResponse) => attachOwnerCookies(response, setCookies);
  if (!owner.ok || owner.principal.kind !== 'user') {
    return respond(
      NextResponse.json(
        { ok: false, error: 'Sign in required to send notification emails.' },
        { status: 401, headers },
      ),
    );
  }

  const recipient = await resolveVerifiedRecipientEmail(request);
  if (!recipient) {
    return respond(
      NextResponse.json(
        { ok: false, error: 'No verified email address associated with this session.' },
        { status: 400, headers },
      ),
    );
  }

  if (!allowSend(owner.principal.ownerId)) {
    return respond(
      NextResponse.json(
        { ok: false, error: 'Rate limit exceeded. Try again in a minute.' },
        { status: 429, headers },
      ),
    );
  }

  const parsed = sendSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return respond(
      NextResponse.json(
        { ok: false, error: 'Invalid email notification payload.' },
        { status: 400, headers },
      ),
    );
  }

  const body = parsed.data;
  const result =
    body.template === 'welcome'
      ? await sendTemplateEmail('welcome', recipient, { name: body.name })
      : body.template === 'signInAlert'
        ? await sendTemplateEmail('signInAlert', recipient, {
            method: body.method,
            deviceSummary: body.deviceSummary,
          })
        : body.template === 'courseReady'
          ? await sendTemplateEmail('courseReady', recipient, {
              courseTitle: body.courseTitle,
              courseUrl: `${process.env.COGNIFY_PUBLIC_URL?.replace(/\/$/, '') || request.nextUrl.origin}${body.coursePath ?? '/workspace'}`,
              highlights: body.highlights,
            })
          : await sendTemplateEmail('learningUpdate', recipient, {
              headline: body.headline,
              summary: body.summary,
              items: body.items,
            });

  if (!result.ok) {
    const status =
      result.reason === 'not-configured'
        ? 503
        : result.reason === 'invalid-input'
          ? 400
          : result.reason === 'suppressed'
            ? 422
            : 502;
    return respond(NextResponse.json({ ok: false, error: result.message }, { status, headers }));
  }

  return respond(NextResponse.json({ ok: true, id: result.id }, { headers }));
}
