const emailjs = require('@emailjs/nodejs');

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const EMAILJS_SERVICE_ID = process.env.EMAILJS_SERVICE_ID;
const EMAILJS_TEMPLATE_ID = process.env.EMAILJS_TEMPLATE_ID;
const EMAILJS_PUBLIC_KEY = process.env.EMAILJS_PUBLIC_KEY;
const EMAILJS_PRIVATE_KEY = process.env.EMAILJS_PRIVATE_KEY;

/**
 * Send password reset email via EmailJS.
 * Template should include variables: {{to_email}} and {{reset_link}}.
 * If EmailJS is not configured, logs the reset link to console (for dev).
 *
 * Env: EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY, EMAILJS_PRIVATE_KEY
 * In EmailJS dashboard: Account > Security > enable "Allow server-side API calls".
 */
async function sendPasswordResetEmail(to, resetToken) {
  const resetLink = `${FRONTEND_URL.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(resetToken)}`;

  const hasEmailJS =
    EMAILJS_SERVICE_ID &&
    EMAILJS_TEMPLATE_ID &&
    EMAILJS_PUBLIC_KEY &&
    EMAILJS_PRIVATE_KEY;

  if (hasEmailJS) {
    const recipient = String(to || '').trim();
    if (!recipient) {
      // eslint-disable-next-line no-console
      console.error('[Password reset] No recipient email provided.');
      return;
    }
    try {
      await emailjs.send(
        EMAILJS_SERVICE_ID,
        EMAILJS_TEMPLATE_ID,
        {
          to_email: recipient,
          user_email: recipient,
          email: recipient,
          reply_to: recipient,
          to: recipient,
          reset_link: resetLink,
          reset_url: resetLink,
        },
        {
          publicKey: EMAILJS_PUBLIC_KEY,
          privateKey: EMAILJS_PRIVATE_KEY,
        }
      );
      return;
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[Password reset] EmailJS send failed:', err?.message || err);
      // eslint-disable-next-line no-console
      console.log('[Password reset] Reset link for', to, ':', resetLink);
      return;
    }
  }

  // No EmailJS configured: log link for development
  // eslint-disable-next-line no-console
  console.log('[Password reset] EmailJS not configured. Set EMAILJS_* in .env. Reset link for', to, ':', resetLink);
}

module.exports = { sendPasswordResetEmail, FRONTEND_URL };
