import { NextResponse, type NextRequest } from 'next/server';
import {
  EMAIL_TEMPLATE_NAMES,
  renderEmailTemplate,
  sampleEmailProps,
  type EmailTemplateName,
} from '@/lib/server/email/templates';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const name = request.nextUrl.searchParams.get('template') ?? 'welcome';
  if (!EMAIL_TEMPLATE_NAMES.includes(name as EmailTemplateName)) {
    return NextResponse.json(
      { error: 'Unknown template', available: EMAIL_TEMPLATE_NAMES },
      { status: 400 },
    );
  }
  const template = name as EmailTemplateName;
  const baseUrl = process.env.COGNIFY_PUBLIC_URL?.trim() || request.nextUrl.origin;
  const rendered = renderEmailTemplate(template, sampleEmailProps(template, baseUrl));

  if (request.nextUrl.searchParams.get('format') === 'text') {
    return new NextResponse(rendered.text, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  }

  return new NextResponse(rendered.html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src https: data:",
      'Cache-Control': 'private, no-store',
    },
  });
}
