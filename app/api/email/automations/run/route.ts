import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { runDueEmailAutomations } from '@/lib/server/email/automations';

export const runtime = 'nodejs';

function isAuthorized(request: NextRequest): 'ok' | 'unconfigured' | 'unauthorized' {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected || expected.length < 16) return 'unconfigured';
  const provided = request.headers.get('x-cognify-cron-secret')?.trim() ?? '';
  if (!provided) return 'unauthorized';
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return 'unauthorized';
  return timingSafeEqual(providedBuf, expectedBuf) ? 'ok' : 'unauthorized';
}

async function handle(request: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' };
  const auth = isAuthorized(request);
  if (auth === 'unconfigured') {
    return NextResponse.json(
      { ok: false, error: 'Set CRON_SECRET (16+ chars) to enable scheduled email automations.' },
      { status: 503, headers },
    );
  }
  if (auth === 'unauthorized') {
    return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401, headers });
  }

  const summary = await runDueEmailAutomations();
  return NextResponse.json({ ok: true, ...summary }, { status: 200, headers });
}

export async function POST(request: NextRequest) {
  return handle(request);
}

export async function GET(request: NextRequest) {
  return handle(request);
}
