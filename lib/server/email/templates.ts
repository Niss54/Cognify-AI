export type EmailTemplateName =
  | 'welcome'
  | 'verifyEmail'
  | 'passwordReset'
  | 'signInAlert'
  | 'courseReady'
  | 'learningUpdate'
  | 'day3FollowUp';

export const EMAIL_TEMPLATE_NAMES: readonly EmailTemplateName[] = [
  'welcome',
  'verifyEmail',
  'passwordReset',
  'signInAlert',
  'courseReady',
  'learningUpdate',
  'day3FollowUp',
] as const;

export interface RenderedEmail {
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

export interface EmailTemplatePropsMap {
  welcome: {
    name?: string;
    appUrl: string;
    method?: string;
  };
  verifyEmail: {
    name?: string;
    appUrl: string;
    verifyUrl?: string;
    otpCode?: string;
    expiresInMinutes?: number;
  };
  passwordReset: {
    name?: string;
    appUrl: string;
    resetUrl: string;
    expiresInMinutes?: number;
  };
  signInAlert: {
    name?: string;
    appUrl: string;
    method: string;
    timestampIso?: string;
    deviceSummary?: string;
  };
  courseReady: {
    name?: string;
    appUrl: string;
    courseTitle: string;
    courseUrl: string;
    highlights?: readonly string[];
  };
  learningUpdate: {
    name?: string;
    appUrl: string;
    headline: string;
    summary: string;
    items?: readonly string[];
    ctaLabel?: string;
    ctaUrl?: string;
  };
  day3FollowUp: {
    name?: string;
    appUrl: string;
  };
}

export interface EmailRenderOptions {
  readonly unsubscribeUrl?: string;
  readonly isSecurityEmail?: boolean;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeEmailUrl(raw: string, fallback: string): string {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') return parsed.toString();
    if (
      parsed.protocol === 'http:' &&
      ['localhost', '127.0.0.1'].includes(parsed.hostname.toLowerCase())
    ) {
      return parsed.toString();
    }
  } catch {
    // fall back
  }
  return fallback;
}

function cleanSingleLine(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function greeting(name?: string): string {
  const cleaned = name ? cleanSingleLine(name).slice(0, 80) : '';
  return cleaned ? `Hello ${cleaned},` : 'Hello,';
}

interface BaseLayoutInput {
  readonly appUrl: string;
  readonly preheader: string;
  readonly title: string;
  readonly bodyHtml: string;
  readonly ctaLabel?: string;
  readonly ctaUrl?: string;
  readonly showFallbackUrl?: boolean;
  readonly footnote?: string;
  readonly unsubscribeUrl?: string;
  readonly isSecurityEmail?: boolean;
}

const FONT_SANS =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Helvetica,Arial,sans-serif";
const FONT_MONO =
  "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Monaco,Consolas,'Liberation Mono',monospace";

function resolveFooterUnsubscribeUrl(origin: string, raw?: string): string {
  return raw ? safeEmailUrl(raw, `${origin}/unsubscribe`) : `${origin}/unsubscribe`;
}

function renderBaseLayout(input: BaseLayoutInput): string {
  const base = safeEmailUrl(input.appUrl, 'https://cognifier.in');
  const origin = new URL(base).origin;
  const unsubUrl = resolveFooterUnsubscribeUrl(origin, input.unsubscribeUrl);
  const safeCtaUrl = input.ctaUrl ? safeEmailUrl(input.ctaUrl, origin) : undefined;
  const unsubNote = input.isSecurityEmail
    ? 'Manage email preferences or unsubscribe from learning emails:'
    : 'Prefer fewer emails? You can unsubscribe anytime:';

  const ctaHtml =
    input.ctaLabel && safeCtaUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 8px 0;">
          <tr>
            <td align="center" bgcolor="#0d0d0d" class="email-btn-cell" style="border-radius:6px;background-color:#0d0d0d;">
              <a href="${escapeHtml(safeCtaUrl)}"
                 target="_blank"
                 rel="noopener noreferrer"
                 class="email-btn"
                 style="display:inline-block;padding:12px 24px;font-family:${FONT_SANS};font-size:14px;font-weight:500;line-height:1.2;color:#ffffff;text-decoration:none;border-radius:6px;background-color:#0d0d0d;">
                ${escapeHtml(input.ctaLabel)}
              </a>
            </td>
          </tr>
        </table>${
          input.showFallbackUrl
            ? `<p class="email-muted" style="margin:14px 0 0 0;font-family:${FONT_SANS};font-size:12px;line-height:1.55;color:#6e6e80;">
                If the button doesn&rsquo;t work, copy and paste this link into your browser:<br />
                <a href="${escapeHtml(safeCtaUrl)}" target="_blank" rel="noopener noreferrer" class="email-text" style="color:#353740;text-decoration:underline;word-break:break-all;">${escapeHtml(safeCtaUrl)}</a>
              </p>`
            : ''
        }`
      : '';

  const footnoteHtml = input.footnote
    ? `<p class="email-muted" style="margin:24px 0 0 0;font-family:${FONT_SANS};font-size:13px;line-height:1.55;color:#6e6e80;">${escapeHtml(input.footnote)}</p>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${escapeHtml(input.title)}</title>
  <style>
    @media (prefers-color-scheme: dark) {
      .email-bg { background-color: #212121 !important; color: #ececec !important; }
      .email-ink { color: #ececec !important; }
      .email-text { color: #d4d4d4 !important; }
      .email-muted { color: #a3a3a3 !important; }
      .email-surface { background-color: #2f2f2f !important; border-color: #3f3f3f !important; }
      .email-rule { border-color: #3a3a3a !important; }
      .email-btn-cell, .email-btn { background-color: #ececec !important; color: #171717 !important; }
      .email-link { color: #a3a3a3 !important; }
    }
  </style>
</head>
<body class="email-bg" style="margin:0;padding:0;background-color:#ffffff;font-family:${FONT_SANS};color:#0d0d0d;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    ${escapeHtml(input.preheader)}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-bg" style="background-color:#ffffff;">
    <tr>
      <td align="center" style="padding:48px 20px 40px 20px;">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;text-align:left;">
          <tr>
            <td style="padding:0 0 32px 0;">
              <a href="${escapeHtml(origin)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;color:#0d0d0d;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="vertical-align:middle;padding-right:9px;">
                      <img src="${escapeHtml(origin)}/cognify-ai-mark.png" width="24" height="24" alt="" style="display:block;width:24px;height:24px;border:0;outline:none;" />
                    </td>
                    <td class="email-ink" style="vertical-align:middle;font-family:${FONT_SANS};font-size:17px;font-weight:600;letter-spacing:-0.02em;color:#0d0d0d;">
                      Cognify AI
                    </td>
                  </tr>
                </table>
              </a>
            </td>
          </tr>
          <tr>
            <td style="font-family:${FONT_SANS};">
              <h1 class="email-ink" style="margin:0 0 18px 0;font-family:${FONT_SANS};font-size:24px;line-height:1.3;font-weight:600;letter-spacing:-0.02em;color:#0d0d0d;">
                ${escapeHtml(input.title)}
              </h1>
              <div class="email-text" style="font-family:${FONT_SANS};font-size:15px;line-height:1.6;color:#353740;">
                ${input.bodyHtml}
              </div>
              ${ctaHtml}
              ${footnoteHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:36px 0 0 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td class="email-rule email-muted" style="border-top:1px solid #e5e5e5;padding:20px 0 0 0;font-family:${FONT_SANS};font-size:12px;line-height:1.65;color:#6e6e80;">
                    <p style="margin:0 0 6px 0;">
                      Cognify AI &middot; Built by NISS
                    </p>
                    <p style="margin:0 0 6px 0;">
                      <a href="${escapeHtml(origin)}/privacy" class="email-link" style="color:#6e6e80;text-decoration:none;">Privacy Policy</a>
                      &nbsp;&middot;&nbsp;
                      <a href="${escapeHtml(origin)}/terms" class="email-link" style="color:#6e6e80;text-decoration:none;">Terms of Service</a>
                      &nbsp;&middot;&nbsp;
                      <a href="${escapeHtml(origin)}" class="email-link" style="color:#6e6e80;text-decoration:none;">Open Studio</a>
                    </p>
                    <p style="margin:0;">
                      ${escapeHtml(unsubNote)}
                      <a href="${escapeHtml(unsubUrl)}" class="email-link" style="color:#6e6e80;text-decoration:underline;">Unsubscribe</a>
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderEmailTemplate<K extends EmailTemplateName>(
  template: K,
  props: EmailTemplatePropsMap[K],
  options: EmailRenderOptions = {},
): RenderedEmail {
  const origin = new URL(safeEmailUrl(props.appUrl, 'https://cognifier.in')).origin;
  const unsubUrl = resolveFooterUnsubscribeUrl(origin, options.unsubscribeUrl);
  const isSecurityEmail =
    options.isSecurityEmail ??
    (template === 'verifyEmail' || template === 'passwordReset' || template === 'signInAlert');
  const footerText = isSecurityEmail
    ? `Manage email preferences / Unsubscribe from learning emails: ${unsubUrl}`
    : `Unsubscribe: ${unsubUrl}`;

  const render = (): RenderedEmail => {
  switch (template) {
    case 'welcome': {
      const p = props as EmailTemplatePropsMap['welcome'];
      const greet = greeting(p.name);
      const via = p.method ? ` via ${cleanSingleLine(p.method)}` : '';
      return {
        subject: 'Welcome to Cognify AI',
        html: renderBaseLayout({
          appUrl: origin,
          preheader: 'Turn any topic, question, or PDF into an interactive classroom.',
          title: 'Welcome to Cognify AI',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 18px 0;">Your personal Cognify AI workspace has been created${escapeHtml(via)}. Upload a PDF handout, enter any topic, or open an interactive lab to start building multi-agent classrooms.</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-surface" style="margin:20px 0 4px 0;background-color:#f9f9f9;border:1px solid #ebebeb;border-radius:8px;">
              <tr>
                <td class="email-text" style="padding:18px 20px;font-family:${FONT_SANS};font-size:14px;line-height:1.65;color:#353740;">
                  <div class="email-ink" style="font-weight:600;color:#0d0d0d;margin-bottom:8px;">What you can do right away</div>
                  <div style="margin-bottom:4px;">&bull;&nbsp; Generate structured slides, quizzes, and live discussions</div>
                  <div style="margin-bottom:4px;">&bull;&nbsp; Explore offline Motion Lab &amp; Rover Race simulations</div>
                  <div>&bull;&nbsp; Use your studio on web, iPhone, iPad, MacBook, and Android</div>
                </td>
              </tr>
            </table>`,
          ctaLabel: 'Open Workspace',
          ctaUrl: `${origin}/workspace`,
          footnote:
            'If you did not create this account, you can safely ignore this email or review our Privacy Policy below.',
        }),
        text: [
          greet,
          '',
          `Your personal Cognify AI workspace has been created${via}.`,
          'Upload a PDF handout, enter any topic, or open an interactive lab to start learning.',
          '',
          `Open Workspace: ${origin}/workspace`,
          `Privacy Policy: ${origin}/privacy`,
        ].join('\n'),
      };
    }

    case 'verifyEmail': {
      const p = props as EmailTemplatePropsMap['verifyEmail'];
      const greet = greeting(p.name);
      const mins = p.expiresInMinutes ?? 15;
      const otpBlock = p.otpCode
        ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-surface" style="margin:24px 0;background-color:#f4f4f4;border:1px solid #e5e5e5;border-radius:8px;">
             <tr>
               <td align="center" style="padding:22px 24px;">
                 <div class="email-muted" style="font-family:${FONT_SANS};font-size:12px;font-weight:500;letter-spacing:0.02em;color:#6e6e80;margin-bottom:8px;">Verification code</div>
                 <div class="email-ink" style="font-family:${FONT_MONO};font-size:32px;font-weight:600;letter-spacing:0.22em;color:#0d0d0d;font-variant-numeric:tabular-nums;">${escapeHtml(cleanSingleLine(p.otpCode))}</div>
               </td>
             </tr>
           </table>`
        : '';
      const verifyUrl = p.verifyUrl ? safeEmailUrl(p.verifyUrl, origin) : undefined;
      return {
        subject: p.otpCode
          ? `Your Cognify AI verification code is ${cleanSingleLine(p.otpCode)}`
          : 'Verify your email address',
        html: renderBaseLayout({
          appUrl: origin,
          preheader: `Enter this code to confirm your email address. Expires in ${mins} minutes.`,
          title: 'Confirm your email address',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 6px 0;">Please verify your email address to finish securing your Cognify AI account. This code expires in <strong class="email-ink" style="color:#0d0d0d;">${escapeHtml(String(mins))} minutes</strong>.</p>
            ${otpBlock}`,
          ctaLabel: verifyUrl ? 'Verify email address' : undefined,
          ctaUrl: verifyUrl,
          showFallbackUrl: Boolean(verifyUrl),
          footnote:
            'If you did not request this verification, you can safely ignore this email. Someone else may have typed your address by mistake.',
        }),
        text: [
          greet,
          '',
          `Please verify your email address for Cognify AI (expires in ${mins} minutes).`,
          p.otpCode ? `Verification code: ${cleanSingleLine(p.otpCode)}` : '',
          verifyUrl ? `Verify link: ${verifyUrl}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    case 'passwordReset': {
      const p = props as EmailTemplatePropsMap['passwordReset'];
      const greet = greeting(p.name);
      const mins = p.expiresInMinutes ?? 30;
      const resetUrl = safeEmailUrl(p.resetUrl, `${origin}/reset-password`);
      return {
        subject: 'Reset your Cognify AI password',
        html: renderBaseLayout({
          appUrl: origin,
          preheader: `Your password reset link expires in ${mins} minutes.`,
          title: 'Change password',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 8px 0;">A password change was requested for your Cognify AI account. Click the button below to choose a new password. This link expires in <strong class="email-ink" style="color:#0d0d0d;">${escapeHtml(String(mins))} minutes</strong>.</p>`,
          ctaLabel: 'Reset password',
          ctaUrl: resetUrl,
          showFallbackUrl: true,
          footnote:
            'If you did not request this, you can safely ignore this email. Your current password will remain unchanged.',
        }),
        text: [
          greet,
          '',
          `A password change was requested for your Cognify AI account (link expires in ${mins} minutes):`,
          resetUrl,
          '',
          'If you did not request this, you can safely ignore this email.',
        ].join('\n'),
      };
    }

    case 'signInAlert': {
      const p = props as EmailTemplatePropsMap['signInAlert'];
      const greet = greeting(p.name);
      const when = cleanSingleLine(p.timestampIso ?? new Date().toISOString());
      const device = p.deviceSummary ? cleanSingleLine(p.deviceSummary).slice(0, 120) : 'Web browser';
      return {
        subject: 'New sign-in to your Cognify AI account',
        html: renderBaseLayout({
          appUrl: origin,
          preheader: `New sign-in detected via ${cleanSingleLine(p.method)}.`,
          title: 'New sign-in to your account',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 18px 0;">We noticed a new sign-in to your Cognify AI account. If this was you, no action is needed.</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-rule" style="margin:4px 0 8px 0;border-top:1px solid #e5e5e5;border-bottom:1px solid #e5e5e5;">
              <tr>
                <td class="email-muted email-rule" style="width:110px;padding:11px 0;border-bottom:1px solid #f0f0f0;font-family:${FONT_SANS};font-size:13px;color:#6e6e80;">Method</td>
                <td class="email-ink email-rule" style="padding:11px 0;border-bottom:1px solid #f0f0f0;font-family:${FONT_SANS};font-size:14px;font-weight:500;color:#0d0d0d;">${escapeHtml(cleanSingleLine(p.method))}</td>
              </tr>
              <tr>
                <td class="email-muted email-rule" style="width:110px;padding:11px 0;border-bottom:1px solid #f0f0f0;font-family:${FONT_SANS};font-size:13px;color:#6e6e80;">Time (UTC)</td>
                <td class="email-ink email-rule" style="padding:11px 0;border-bottom:1px solid #f0f0f0;font-family:${FONT_SANS};font-size:14px;font-weight:500;color:#0d0d0d;">${escapeHtml(when)}</td>
              </tr>
              <tr>
                <td class="email-muted" style="width:110px;padding:11px 0;font-family:${FONT_SANS};font-size:13px;color:#6e6e80;">Device</td>
                <td class="email-ink" style="padding:11px 0;font-family:${FONT_SANS};font-size:14px;font-weight:500;color:#0d0d0d;">${escapeHtml(device)}</td>
              </tr>
            </table>`,
          ctaLabel: 'Open Cognify AI',
          ctaUrl: `${origin}/workspace`,
          footnote:
            'If this was not you, sign out of active sessions and reset your password immediately.',
        }),
        text: [
          greet,
          '',
          `New sign-in to your Cognify AI account:`,
          `Method: ${cleanSingleLine(p.method)}`,
          `Time (UTC): ${when}`,
          `Device: ${device}`,
          '',
          `If this was not you, reset your password at ${origin}/login`,
        ].join('\n'),
      };
    }

    case 'courseReady': {
      const p = props as EmailTemplatePropsMap['courseReady'];
      const greet = greeting(p.name);
      const title = cleanSingleLine(p.courseTitle).slice(0, 120);
      const courseUrl = safeEmailUrl(p.courseUrl, `${origin}/workspace`);
      const listHtml =
        p.highlights && p.highlights.length > 0
          ? `<ul style="margin:16px 0 6px 0;padding-left:20px;font-size:14px;line-height:1.65;color:#353740;" class="email-text">
               ${p.highlights
                 .slice(0, 5)
                 .map((item) => `<li style="margin-bottom:6px;">${escapeHtml(cleanSingleLine(item).slice(0, 180))}</li>`)
                 .join('')}
             </ul>`
          : '';
      return {
        subject: `Your classroom is ready: ${title}`,
        html: renderBaseLayout({
          appUrl: origin,
          preheader: `${title} is ready to explore in Cognify AI.`,
          title: 'Your classroom is ready',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 6px 0;">Your new Cognify AI classroom <strong class="email-ink" style="color:#0d0d0d;">${escapeHtml(title)}</strong> has finished generating and is ready to open.</p>
            ${listHtml}`,
          ctaLabel: 'Open classroom',
          ctaUrl: courseUrl,
        }),
        text: [
          greet,
          '',
          `Your classroom "${title}" is ready to open:`,
          courseUrl,
        ].join('\n'),
      };
    }

    case 'learningUpdate': {
      const p = props as EmailTemplatePropsMap['learningUpdate'];
      const greet = greeting(p.name);
      const headline = cleanSingleLine(p.headline).slice(0, 120);
      const itemsHtml =
        p.items && p.items.length > 0
          ? `<ul style="margin:16px 0 6px 0;padding-left:20px;font-size:14px;line-height:1.65;color:#353740;" class="email-text">
               ${p.items
                 .slice(0, 6)
                 .map((item) => `<li style="margin-bottom:6px;">${escapeHtml(cleanSingleLine(item).slice(0, 180))}</li>`)
                 .join('')}
             </ul>`
          : '';
      const ctaUrl = p.ctaUrl ? safeEmailUrl(p.ctaUrl, `${origin}/workspace`) : `${origin}/workspace`;
      return {
        subject: headline,
        html: renderBaseLayout({
          appUrl: origin,
          preheader: cleanSingleLine(p.summary).slice(0, 140),
          title: headline,
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 6px 0;">${escapeHtml(p.summary)}</p>
            ${itemsHtml}`,
          ctaLabel: p.ctaLabel ? cleanSingleLine(p.ctaLabel).slice(0, 48) : 'Continue learning',
          ctaUrl,
        }),
        text: [
          greet,
          '',
          headline,
          p.summary,
          ...(p.items?.slice(0, 6).map((item) => `- ${cleanSingleLine(item)}`) ?? []),
          '',
          ctaUrl,
        ].join('\n'),
      };
    }

    case 'day3FollowUp': {
      const p = props as EmailTemplatePropsMap['day3FollowUp'];
      const greet = greeting(p.name);
      return {
        subject: 'Ready to build your next classroom?',
        html: renderBaseLayout({
          appUrl: origin,
          preheader: 'Three quick ideas to get more from Cognify AI this week.',
          title: 'Three quick ways to get started',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 14px 0;">You joined Cognify AI three days ago. If you haven&rsquo;t turned your own notes or a tricky topic into a guided classroom yet, here are three fast places to start:</p>
            <ul style="margin:14px 0 6px 0;padding-left:20px;font-size:14px;line-height:1.7;color:#353740;" class="email-text">
              <li style="margin-bottom:8px;"><strong class="email-ink" style="color:#0d0d0d;">Drop in a PDF handout</strong> &mdash; generate slides, narration, and mastery quizzes automatically.</li>
              <li style="margin-bottom:8px;"><strong class="email-ink" style="color:#0d0d0d;">Ask a visual &ldquo;why&rdquo;</strong> &mdash; compare distance-time graphs inside Motion Lab or Rover Race.</li>
              <li style="margin-bottom:4px;"><strong class="email-ink" style="color:#0d0d0d;">Install the app</strong> &mdash; add Cognify AI to your home screen as a PWA for quick access.</li>
            </ul>`,
          ctaLabel: 'Create a classroom',
          ctaUrl: `${origin}/workspace`,
          footnote: 'This is a one-time Day-3 check-in after signing up.',
        }),
        text: [
          greet,
          '',
          'You joined Cognify AI three days ago. Here are three quick ways to get more out of your studio:',
          '- Drop in a PDF handout to generate slides, narration, and quizzes',
          '- Explore Motion Lab and Rover Race interactive simulations',
          '- Install Cognify AI as a PWA on your phone or laptop',
          '',
          `Create a classroom: ${origin}/workspace`,
        ].join('\n'),
      };
    }
  }
  };

  const result = render();
  return {
    ...result,
    text: `${result.text}\n\n---\n${footerText}`,
  };
}

export function sampleEmailProps<K extends EmailTemplateName>(
  template: K,
  appUrl: string,
): EmailTemplatePropsMap[K] {
  const samples: EmailTemplatePropsMap = {
    welcome: { name: 'Aarav', appUrl, method: 'Email & Password' },
    verifyEmail: {
      name: 'Aarav',
      appUrl,
      verifyUrl: `${appUrl}/login?verified=1`,
      otpCode: '482913',
      expiresInMinutes: 15,
    },
    passwordReset: {
      name: 'Aarav',
      appUrl,
      resetUrl: `${appUrl}/reset-password?token=preview-token`,
      expiresInMinutes: 30,
    },
    signInAlert: {
      name: 'Aarav',
      appUrl,
      method: 'Google',
      timestampIso: '2026-12-14T15:30:00Z',
      deviceSummary: 'Safari on macOS',
    },
    courseReady: {
      name: 'Aarav',
      appUrl,
      courseTitle: "Newton's Laws — Visual Lab",
      courseUrl: `${appUrl}/workspace`,
      highlights: [
        'Interactive position-time graph exploration',
        'AI tutor & classmate discussion prompts',
        '3-question conceptual mastery check',
      ],
    },
    learningUpdate: {
      name: 'Aarav',
      appUrl,
      headline: 'Your weekly learning digest',
      summary: 'Here is a snapshot of what you explored inside Cognify AI this week.',
      items: [
        'Completed Motion Lab simulation',
        'Created 2 new interactive classrooms',
        'Next suggested topic: Quadratic functions visually',
      ],
      ctaLabel: 'Resume Workspace',
      ctaUrl: `${appUrl}/workspace`,
    },
    day3FollowUp: {
      name: 'Aarav',
      appUrl,
    },
  };
  return samples[template];
}
