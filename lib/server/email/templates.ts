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
  readonly eyebrow: string;
  readonly title: string;
  readonly bodyHtml: string;
  readonly ctaLabel?: string;
  readonly ctaUrl?: string;
  readonly footnote?: string;
  readonly unsubscribeUrl?: string;
  readonly isSecurityEmail?: boolean;
}

function resolveFooterUnsubscribeUrl(origin: string, raw?: string): string {
  return raw ? safeEmailUrl(raw, `${origin}/unsubscribe`) : `${origin}/unsubscribe`;
}

function renderBaseLayout(input: BaseLayoutInput): string {
  const base = safeEmailUrl(input.appUrl, 'https://cognifier.in');
  const origin = new URL(base).origin;
  const unsubUrl = resolveFooterUnsubscribeUrl(origin, input.unsubscribeUrl);
  const unsubNote = input.isSecurityEmail
    ? 'Manage email preferences or unsubscribe from learning emails:'
    : 'Prefer fewer emails? You can unsubscribe anytime:';
  const ctaHtml =
    input.ctaLabel && input.ctaUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 12px 0;">
          <tr>
            <td align="center" bgcolor="#722ed1" style="border-radius:10px;">
              <a href="${escapeHtml(safeEmailUrl(input.ctaUrl, origin))}"
                 target="_blank"
                 rel="noopener noreferrer"
                 style="display:inline-block;padding:13px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;background-color:#722ed1;">
                ${escapeHtml(input.ctaLabel)}
              </a>
            </td>
          </tr>
        </table>`
      : '';

  const footnoteHtml = input.footnote
    ? `<p style="margin:20px 0 0 0;padding-top:16px;border-top:1px solid #e7eaf3;font-size:13px;line-height:1.55;color:#525870;">${escapeHtml(input.footnote)}</p>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(input.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f5fa;font-family:Georgia,'Times New Roman',serif;color:#141625;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    ${escapeHtml(input.preheader)}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f5fa;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid #e2e6f0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#4c1d95 0%,#722ed1 100%);background-color:#4c1d95;padding:28px 36px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#ffffff;">
                    Cognify AI
                  </td>
                  <td align="right" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#68eacd;">
                    ${escapeHtml(input.eyebrow)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 36px 28px 36px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
              <h1 style="margin:0 0 18px 0;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:700;color:#141625;">
                ${escapeHtml(input.title)}
              </h1>
              <div style="font-size:15px;line-height:1.65;color:#272b3f;">
                ${input.bodyHtml}
              </div>
              ${ctaHtml}
              ${footnoteHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8f9fc;padding:20px 36px;border-top:1px solid #e7eaf3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#64708a;">
              <p style="margin:0 0 8px 0;">
                <strong>Cognify AI</strong> &middot; Interactive multi-agent classrooms, built by NISS.
              </p>
              <p style="margin:0 0 8px 0;">
                <a href="${escapeHtml(origin)}/privacy" style="color:#722ed1;text-decoration:none;">Privacy Policy</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(origin)}/terms" style="color:#722ed1;text-decoration:none;">Terms of Service</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(origin)}" style="color:#722ed1;text-decoration:none;">Open Studio</a>
              </p>
              <p style="margin:0;color:#64708a;">
                ${escapeHtml(unsubNote)}
                <a href="${escapeHtml(unsubUrl)}" style="color:#722ed1;text-decoration:underline;">Unsubscribe</a>
              </p>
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
        subject: 'Welcome to Cognify AI — your classroom studio is ready',
        html: renderBaseLayout({
          appUrl: origin,
          preheader: 'Turn any topic, question, or PDF into an interactive classroom.',
          eyebrow: 'Welcome',
          title: 'Welcome to Cognify AI',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 14px 0;">Your personal Cognify AI workspace has been created${escapeHtml(via)}. Upload a PDF handout, enter any topic, or open an interactive lab to start building multi-agent classrooms.</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0;background-color:#f8f9fc;border:1px solid #e7eaf3;border-radius:12px;">
              <tr>
                <td style="padding:16px 20px;font-size:14px;line-height:1.6;color:#272b3f;">
                  <strong>What you can do right away:</strong><br />
                  &bull; Generate structured slides, quizzes, and live discussions<br />
                  &bull; Explore offline Motion Lab &amp; Rover Race simulations<br />
                  &bull; Access your studio on web, iPhone, iPad, MacBook, and Android
                </td>
              </tr>
            </table>`,
          ctaLabel: 'Open Your Workspace',
          ctaUrl: `${origin}/workspace`,
          footnote:
            'If you did not create this account, you can ignore this email or review our Privacy Policy below.',
        }),
        text: [
          greet,
          '',
          `Your personal Cognify AI workspace has been created${via}.`,
          'Upload a PDF handout, enter any topic, or open an interactive lab to start learning.',
          '',
          `Open Your Workspace: ${origin}/workspace`,
          `Privacy Policy: ${origin}/privacy`,
        ].join('\n'),
      };
    }

    case 'verifyEmail': {
      const p = props as EmailTemplatePropsMap['verifyEmail'];
      const greet = greeting(p.name);
      const mins = p.expiresInMinutes ?? 15;
      const otpBlock = p.otpCode
        ? `<div style="margin:20px 0;padding:18px;text-align:center;background-color:#f3e8ff;border:1px solid #d8b4fe;border-radius:12px;">
             <div style="font-size:11px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#4c1d95;margin-bottom:6px;">Verification Code</div>
             <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#3b0764;">${escapeHtml(cleanSingleLine(p.otpCode))}</div>
           </div>`
        : '';
      const verifyUrl = p.verifyUrl ? safeEmailUrl(p.verifyUrl, origin) : undefined;
      return {
        subject: 'Verify your email for Cognify AI',
        html: renderBaseLayout({
          appUrl: origin,
          preheader: `Confirm your email address. Expires in ${mins} minutes.`,
          eyebrow: 'Verification',
          title: 'Confirm your email address',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 10px 0;">Please verify your email address to finish securing your Cognify AI account. This verification expires in <strong>${escapeHtml(String(mins))} minutes</strong>.</p>
            ${otpBlock}`,
          ctaLabel: verifyUrl ? 'Verify Email Address' : undefined,
          ctaUrl: verifyUrl,
          footnote:
            'If you did not request this verification, you can safely ignore this message.',
        }),
        text: [
          greet,
          '',
          `Please verify your email address for Cognify AI (expires in ${mins} minutes).`,
          p.otpCode ? `Code: ${cleanSingleLine(p.otpCode)}` : '',
          verifyUrl ? `Verify: ${verifyUrl}` : '',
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
          preheader: `Reset link expires in ${mins} minutes.`,
          eyebrow: 'Security',
          title: 'Reset your password',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 14px 0;">We received a request to reset the password for your Cognify AI account. Click the button below to choose a new password. This link expires in <strong>${escapeHtml(String(mins))} minutes</strong>.</p>`,
          ctaLabel: 'Choose New Password',
          ctaUrl: resetUrl,
          footnote:
            'If you did not request a password reset, no action is needed — your current password remains unchanged.',
        }),
        text: [
          greet,
          '',
          `Reset your Cognify AI password (link expires in ${mins} minutes):`,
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
          preheader: `New sign-in via ${cleanSingleLine(p.method)}.`,
          eyebrow: 'Account Alert',
          title: 'New sign-in detected',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 14px 0;">Your Cognify AI account was just signed in:</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:12px 0;background-color:#f8f9fc;border:1px solid #e7eaf3;border-radius:12px;">
              <tr>
                <td style="padding:14px 18px;font-size:14px;line-height:1.7;color:#272b3f;">
                  <strong>Method:</strong> ${escapeHtml(cleanSingleLine(p.method))}<br />
                  <strong>Time (UTC):</strong> ${escapeHtml(when)}<br />
                  <strong>Device:</strong> ${escapeHtml(device)}
                </td>
              </tr>
            </table>`,
          ctaLabel: 'Open Cognify AI',
          ctaUrl: `${origin}/workspace`,
          footnote:
            'If this was not you, sign out of active sessions and reset your password right away.',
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
          ? `<ul style="margin:14px 0;padding-left:20px;font-size:14px;line-height:1.65;color:#272b3f;">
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
          eyebrow: 'Classroom Ready',
          title: 'Your interactive classroom is ready',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 10px 0;">Your new Cognify AI classroom <strong>${escapeHtml(title)}</strong> has finished generating and is ready to open.</p>
            ${listHtml}`,
          ctaLabel: 'Enter Classroom',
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
          ? `<ul style="margin:14px 0;padding-left:20px;font-size:14px;line-height:1.65;color:#272b3f;">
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
          eyebrow: 'Learning Update',
          title: headline,
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 10px 0;">${escapeHtml(p.summary)}</p>
            ${itemsHtml}`,
          ctaLabel: p.ctaLabel ? cleanSingleLine(p.ctaLabel).slice(0, 48) : 'Continue Learning',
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
        subject: 'Ready to build your next interactive classroom?',
        html: renderBaseLayout({
          appUrl: origin,
          preheader: 'Three quick ideas to get more from Cognify AI this week.',
          eyebrow: 'Day 3 Check-In',
          title: 'Make your next study session interactive',
          unsubscribeUrl: unsubUrl,
          isSecurityEmail,
          bodyHtml: `
            <p style="margin:0 0 14px 0;">${escapeHtml(greet)}</p>
            <p style="margin:0 0 14px 0;">You joined Cognify AI three days ago. If you haven&rsquo;t tried turning your own notes or a tricky topic into a guided classroom yet, here are three fast ways to start:</p>
            <ul style="margin:14px 0;padding-left:20px;font-size:14px;line-height:1.7;color:#272b3f;">
              <li style="margin-bottom:6px;"><strong>Drop in a PDF handout:</strong> generate slides, narration, and mastery quizzes automatically.</li>
              <li style="margin-bottom:6px;"><strong>Ask a visual &ldquo;why&rdquo;:</strong> compare distance-time graphs inside Motion Lab or Rover Race.</li>
              <li style="margin-bottom:6px;"><strong>Install the app:</strong> add Cognify AI to your home screen as a PWA for quick access.</li>
            </ul>`,
          ctaLabel: 'Create a Classroom',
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
          `Create a Classroom: ${origin}/workspace`,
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
