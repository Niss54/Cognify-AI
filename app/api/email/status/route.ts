import { NextResponse } from 'next/server';
import { isResendConfigured } from '@/lib/server/email/config';
import { EMAIL_TEMPLATE_NAMES } from '@/lib/server/email/templates';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json(
    {
      configured: isResendConfigured(),
      templates: EMAIL_TEMPLATE_NAMES,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
