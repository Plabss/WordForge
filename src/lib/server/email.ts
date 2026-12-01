import nodemailer from 'nodemailer';

export interface EmailSendResult {
  deliveredViaSmtp: boolean;
  devPreviewUrl?: string;
}

function getAppBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
}

async function sendEmail(options: {
  to: string;
  subject: string;
  text: string;
  html: string;
  actionUrl: string;
}): Promise<EmailSendResult> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: process.env.EMAIL_FROM || 'WordForge <no-reply@wordforge.app>',
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });

    return { deliveredViaSmtp: true };
  }

  // Safe local development fallback when SMTP is not configured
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
    html: `
      <div style="font-family: system-ui, sans-serif; max-width: 520px; margin: 0 auto; color: #1c1917;">
        <h2 style="font-family: Georgia, serif;">Verify your WordForge account</h2>
        <p>Hi ${name},</p>
        <p>Click the button below to verify your email address and enable cross-device GRE vocabulary sync.</p>
        <p style="margin: 24px 0;">
          <a href="${verifyUrl}" style="background:#0f172a;color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;">
            Verify Email Address
          </a>
        </p>
        <p style="font-size:12px;color:#78716c;">This link expires in 24 hours. If you didn't create a WordForge account, you can safely ignore this email.</p>
      </div>
    `,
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
    html: `
      <div style="font-family: system-ui, sans-serif; max-width: 520px; margin: 0 auto; color: #1c1917;">
        <h2 style="font-family: Georgia, serif;">Reset your WordForge password</h2>
        <p>Hi ${name},</p>
        <p>Click the button below to choose a new password for your account.</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background:#0f172a;color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;">
            Reset Password
          </a>
        </p>
        <p style="font-size:12px;color:#78716c;">This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email.</p>
      </div>
    `,
  });
}
