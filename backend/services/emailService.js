import sgMail from '@sendgrid/mail';

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
const FROM_EMAIL = process.env.FROM_EMAIL || 'noreply@glimmr.com';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

if (SENDGRID_API_KEY) {
  sgMail.setApiKey(SENDGRID_API_KEY);
} else {
  console.warn('⚠️  SENDGRID_API_KEY not set — emails will be logged to console only');
}

/**
 * Send a password reset email
 */
export async function sendPasswordResetEmail(email, resetToken) {
  const resetUrl = `${FRONTEND_URL}/reset-password/${resetToken}`;

  const msg = {
    to: email,
    from: { email: FROM_EMAIL, name: 'Glimmr' },
    subject: 'Reset Your Glimmr Password',
    text: `You requested a password reset.\n\nClick the link below to reset your password (expires in 1 hour):\n\n${resetUrl}\n\nIf you didn't request this, you can safely ignore this email.`,
    html: `
      <div style="max-width: 480px; margin: 0 auto; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1a1a1a;">
        <div style="text-align: center; padding: 32px 0 24px;">
          <span style="font-size: 28px; font-weight: 800; background: linear-gradient(to right, #e11d48, #ec4899, #9333ea); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">
            Glimmr
          </span>
        </div>
        <div style="background: #ffffff; border: 1px solid #e5e5e5; border-radius: 12px; padding: 32px;">
          <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600;">Reset Your Password</h2>
          <p style="margin: 0 0 24px; color: #525252; line-height: 1.6;">
            We received a request to reset the password for your Glimmr account. Click the button below to choose a new password.
          </p>
          <div style="text-align: center; margin: 0 0 24px;">
            <a href="${resetUrl}" style="display: inline-block; padding: 12px 32px; background: linear-gradient(to right, #e11d48, #ec4899); color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
              Reset Password
            </a>
          </div>
          <p style="margin: 0 0 8px; color: #737373; font-size: 13px;">
            This link expires in <strong>1 hour</strong>.
          </p>
          <p style="margin: 0; color: #737373; font-size: 13px;">
            If you didn't request a password reset, you can safely ignore this email.
          </p>
        </div>
        <p style="text-align: center; color: #a3a3a3; font-size: 12px; margin-top: 24px;">
          &copy; ${new Date().getFullYear()} Glimmr. All rights reserved.
        </p>
      </div>
    `,
  };

  if (!SENDGRID_API_KEY) {
    console.log('📧 [DEV] Password reset email:');
    console.log(`   To: ${email}`);
    console.log(`   Reset URL: ${resetUrl}`);
    return;
  }

  await sgMail.send(msg);
}
