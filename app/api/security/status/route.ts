import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { getSecurityTelemetry } from '@/lib/server/security-shield';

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

export async function GET(request: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' };
  const auth = isAuthorized(request);
  if (auth === 'unconfigured') {
    return NextResponse.json(
      { ok: false, error: 'Security telemetry requires CRON_SECRET.' },
      { status: 503, headers },
    );
  }
  if (auth === 'unauthorized') {
    return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401, headers });
  }
  return NextResponse.json({ ok: true, ...getSecurityTelemetry() }, { status: 200, headers });
}
