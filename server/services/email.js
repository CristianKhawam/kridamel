// Sends emails through Brevo's HTTP API, using fetch (built into Node: no package needed).
// Render's free plan blocks normal email ports (SMTP), so we use an HTTP API instead.
// The API key only lives in the EMAIL_API_KEY environment variable.

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

// Makes text safe to put inside the HTML of an email (a name like "<b>" stays text).
const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The demo accounts use @example.com, a domain reserved for examples: those inboxes never exist.
// Sending to them would only "bounce", and many bounces can get a free email account suspended.
const isDemoAddress = (email) => /@example\.com$/i.test(email);

async function sendEmail({ to, subject, text, html }) {
  if (isDemoAddress(to)) {
    console.log(`Email skipped (demo address @example.com): "${subject}"`);
    return false;
  }
  if (!process.env.EMAIL_API_KEY || !process.env.EMAIL_FROM) {
    console.warn(`Email not sent (EMAIL_API_KEY or EMAIL_FROM missing): "${subject}"`);
    return false;
  }
  const response = await fetch(BREVO_URL, {
    method: 'POST',
    headers: { 'api-key': process.env.EMAIL_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'KRIDAMEL', email: process.env.EMAIL_FROM },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });
  if (!response.ok) {
    throw new Error(`Email API answered ${response.status}: ${await response.text()}`);
  }
  return true;
}

// Sends without making the request wait and without failing it: a problem is only logged.
// Used after the important work is saved (an order, a reset token…), so an email error never loses data.
function sendEmailInBackground(email) {
  sendEmail(email).catch((err) => console.error(`Email "${email.subject}" failed:`, err.message));
}

// Wraps the content in a simple branded layout.
function layout(title, bodyHtml) {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1f2937">
  <div style="background:#1f2937;color:#fff;padding:16px;font-weight:800;letter-spacing:.04em">KRIDAMEL</div>
  <div style="padding:16px"><h2 style="margin-top:0">${escapeHtml(title)}</h2>${bodyHtml}</div>
  <div style="padding:16px;color:#6b7280;font-size:12px">KRIDAMEL · Your World. Your Store. · Demo store for a school project</div>
</div>`;
}

function passwordResetEmail(user, link) {
  return {
    to: user.email,
    subject: 'Reset your KRIDAMEL password',
    text: `Hi ${user.name},\n\nUse this link to choose a new password (valid for 30 minutes, one use only):\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
    html: layout(
      'Reset your password',
      `<p>Hi ${escapeHtml(user.name)},</p>
       <p>Click the button to choose a new password. The link is valid for <b>30 minutes</b> and works only once.</p>
       <p><a href="${escapeHtml(link)}" style="background:#2b4c7e;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Reset password</a></p>
       <p style="color:#6b7280">If you did not ask for this, you can ignore this email.</p>`
    ),
  };
}

module.exports = { sendEmail, sendEmailInBackground, passwordResetEmail, layout, escapeHtml };
