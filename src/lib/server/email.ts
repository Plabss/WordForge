import nodemailer, { type Transporter } from 'nodemailer';

export interface EmailSendResult {
  deliveredViaSmtp: boolean;
  devPreviewUrl?: string;
}

const DEFAULT_DOMAIN = 'https://wordforge.plabonchowdhury.tech';

function getAppBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || DEFAULT_DOMAIN).replace(/\/$/, '');
}

function getFromAddress(): string {
  return (
    process.env.EMAIL_FROM || 'WordForge <no-reply@wordforge.plabonchowdhury.tech>'
  );
}

let cachedTransporter: Transporter | null = null;

/**
 * Creates a Nodemailer SMTP transporter configured for Resend (smtp.resend.com)
 * or any custom SMTP provider.
 *
 * Supports:
 * 1. Explicit SMTP_HOST / SMTP_PORT / SMTP_SECURE / SMTP_USER / SMTP_PASS
 * 2. Shorthand RESEND_API_KEY (auto-configures smtp.resend.com:465 with user "resend")
 */
function getSmtpTransporter(): Transporter | null {
  if (cachedTransporter) return cachedTransporter;

  const resendApiKey = process.env.RESEND_API_KEY;
  const host = process.env.SMTP_HOST || (resendApiKey ? 'smtp.resend.com' : '');
  const user = process.env.SMTP_USER || (resendApiKey ? 'resend' : '');
  const pass = process.env.SMTP_PASS || resendApiKey || '';

  if (!host || !user || !pass) {
    return null;
  }

  const port = Number(process.env.SMTP_PORT || (host === 'smtp.resend.com' ? 465 : 587));
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === 'true'
      : port === 465;

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  return cachedTransporter;
}

function renderEmailShell(options: {
  heading: string;
  greeting: string;
  body: string;
  buttonText: string;
  actionUrl: string;
  footer: string;
}): string {
  return `
    <div style="background:#faf9f6;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1c1917;">
      <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e6e2d8;border-radius:16px;padding:32px;">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:24px;">
          <div style="width:34px;height:34px;border-radius:9px;background:#0f172a;color:#ffffff;font-family:Georgia,serif;font-weight:700;font-size:18px;line-height:34px;text-align:center;">W</div>
          <span style="font-weight:700;font-size:16px;letter-spacing:-0.02em;color:#0f172a;">WordForge</span>
        </div>
        <h2 style="font-family:Georgia,serif;font-size:22px;margin:0 0 12px;color:#0f172a;">${options.heading}</h2>
        <p style="font-size:14px;line-height:1.6;margin:0 0 12px;color:#44403c;">${options.greeting}</p>
        <p style="font-size:14px;line-height:1.6;margin:0 0 24px;color:#44403c;">${options.body}</p>
        <p style="margin:0 0 24px;">
          <a href="${options.actionUrl}" style="display:inline-block;background:#0f172a;color:#ffffff;padding:12px 22px;border-radius:10px;text-decoration:none;font-size:14px;font-weight:600;">
            ${options.buttonText}
          </a>
        </p>
        <p style="font-size:12px;line-height:1.5;color:#78716c;margin:0 0 12px;">${options.footer}</p>
        <p style="font-size:11px;color:#a8a29e;word-break:break-all;margin:0;">Or copy this link: ${options.actionUrl}</p>
      </div>
    </div>
  `;
}

async function sendEmail(options: {
  to: string;
  subject: string;
  text: string;
  html: string;
  actionUrl: string;
}): Promise<EmailSendResult> {
  const transporter = getSmtpTransporter();

  if (transporter) {
    await transporter.sendMail({
      from: getFromAddress(),
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });

    return { deliveredViaSmtp: true };
  }

  // Safe local development fallback when SMTP / Resend is not configured
  console.info(
    `\n[WordForge Email Dev Preview]\nTo: ${options.to}\nSubject: ${options.subject}\nAction URL: ${options.actionUrl}\n`
  );

  return {
    deliveredViaSmtp: false,
    devPreviewUrl:
      process.env.NODE_ENV !== 'production' ? options.actionUrl : undefined,
  };
}

export async function sendVerificationEmail(
  to: string,
  name: string,
  rawToken: string
): Promise<EmailSendResult> {
  const verifyUrl = `${getAppBaseUrl()}/verify-email?token=${encodeURIComponent(rawToken)}`;
  return sendEmail({
    to,
    subject: 'Verify your WordForge email address',
    actionUrl: verifyUrl,
    text: `Hi ${name},\n\nWelcome to WordForge! Verify your email address by visiting:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: renderEmailShell({
      heading: 'Verify your email address',
      greeting: `Hi ${name},`,
      body: 'Welcome to WordForge. Confirm your email address to secure your account and keep your GRE 333 progress synced across devices.',
      buttonText: 'Verify Email Address',
      actionUrl: verifyUrl,
      footer:
        "This link expires in 24 hours. If you didn't create a WordForge account, you can safely ignore this email.",
    }),
  });
}

export async function sendPasswordResetEmail(
  to: string,
  name: string,
  rawToken: string
): Promise<EmailSendResult> {
  const resetUrl = `${getAppBaseUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;
  return sendEmail({
    to,
    subject: 'Reset your WordForge password',
    actionUrl: resetUrl,
    text: `Hi ${name},\n\nWe received a request to reset your WordForge password. Visit:\n${resetUrl}\n\nThis link expires in 1 hour.`,
    html: renderEmailShell({
      heading: 'Reset your password',
      greeting: `Hi ${name},`,
      body: 'Click the button below to choose a new password for your WordForge account.',
      buttonText: 'Reset Password',
      actionUrl: resetUrl,
      footer:
        "This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email.",
    }),
  });
}
