import nodemailer from 'nodemailer';
import { getEnv } from '../env.js';
let cachedTransporter = null;
function getTransporter() {
    const env = getEnv();
    if (!env.SMTP_USER || !env.SMTP_PASS) {
        return null;
    }
    if (!cachedTransporter) {
        cachedTransporter = nodemailer.createTransport({
            host: env.SMTP_HOST,
            port: env.SMTP_PORT,
            secure: env.SMTP_PORT === 465,
            auth: {
                user: env.SMTP_USER,
                pass: env.SMTP_PASS,
            },
        });
    }
    return cachedTransporter;
}
export function isMailerConfigured() {
    const env = getEnv();
    return Boolean(env.BREVO_API_KEY || (env.SMTP_USER && env.SMTP_PASS));
}
function parseSender(rawFrom, fallbackEmail) {
    if (!rawFrom)
        return { name: 'Maths With Swapnil', email: fallbackEmail };
    const match = /^(.*)<([^>]+)>$/.exec(rawFrom.trim());
    if (match && match[2]) {
        return {
            name: (match[1] ?? '').trim().replace(/^"|"$/g, '') || 'Maths With Swapnil',
            email: match[2].trim(),
        };
    }
    return { name: 'Maths With Swapnil', email: rawFrom.trim() };
}
/**
 * Sends a 6-digit password reset OTP email via Brevo HTTPS API (port 443, works on Render Free)
 * or configured SMTP (port 587). In non-production without either configured, logs OTP to console.
 */
export async function sendPasswordResetOtpEmail(params) {
    const env = getEnv();
    const greetingName = params.fullName?.trim() || 'Student';
    const subject = `Here's your Maths With Swapnil password reset code.`;
    const textContent = [
        `Hi ${greetingName},`,
        '',
        `Here's your OTP to reset your password: ${params.otp}`,
        '',
        'This code expires in 15 minutes. If you did not request a password reset, you can safely ignore this email.',
        '',
        'Cheering you on,',
        'Team Maths With Swapnil',
    ].join('\n');
    const htmlContent = `
      <div style="background-color: #f6f7f9; padding: 32px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
        <div style="max-width: 480px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 40px 32px; text-align: center;">
          <div style="font-size: 16px; font-weight: 700; color: #111827; letter-spacing: -0.01em; margin-bottom: 24px;">
            Maths With Swapnil
          </div>
          <h1 style="margin: 0 0 8px; font-size: 20px; font-weight: 700; color: #111827;">
            Reset your password
          </h1>
          <p style="margin: 0 0 28px; font-size: 14px; color: #6b7280;">
            Here is your OTP
          </p>
          <div style="margin: 0 0 28px; font-size: 34px; font-weight: 700; letter-spacing: 6px; color: #111827; line-height: 1.2;">
            ${params.otp}
          </div>
          <p style="margin: 0 0 8px; font-size: 12px; color: #9ca3af; line-height: 1.6;">
            If you didn't request this email, you can safely ignore it.
          </p>
          <p style="margin: 0; font-size: 12px; color: #9ca3af; line-height: 1.6;">
            This code expires in 15 minutes.
          </p>
        </div>
      </div>
    `;
    if (env.BREVO_API_KEY) {
        const sender = parseSender(env.MAIL_FROM, env.SMTP_USER || 'no-reply@mathswithswapnil.com');
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'api-key': env.BREVO_API_KEY,
                'Content-Type': 'application/json',
                Accept: 'application/json',
            },
            body: JSON.stringify({
                sender,
                to: [{ email: params.to, name: greetingName }],
                subject,
                textContent,
                htmlContent,
            }),
        });
        if (!res.ok) {
            const detail = await res.text().catch(() => '');
            throw new Error(`Brevo HTTPS API error (${res.status}): ${detail}`);
        }
        return { delivered: true };
    }
    const transporter = getTransporter();
    if (!transporter) {
        if (env.NODE_ENV !== 'production') {
            console.log(`[dev-mail] Password reset OTP for ${params.to}: ${params.otp}`);
        }
        else {
            console.warn('[mail] Neither BREVO_API_KEY nor SMTP_USER/SMTP_PASS is configured.');
        }
        return { delivered: false };
    }
    const from = env.MAIL_FROM || `Maths With Swapnil <${env.SMTP_USER}>`;
    await transporter.sendMail({
        from,
        to: params.to,
        subject,
        text: textContent,
        html: htmlContent,
    });
    return { delivered: true };
}
