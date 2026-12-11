// Sends the owner an email when a new staff application is submitted.
// Sends through your Gmail account using a Google App Password.
// Env vars (Netlify → Site settings → Environment variables):
//   GMAIL_USER (your gmail address)  GMAIL_APP_PASSWORD (16-char app password)
//   NOTIFY_EMAIL (optional; where alerts go, defaults to GMAIL_USER)
const nodemailer = require('nodemailer');

const esc = (v) =>
  String(v ?? '').slice(0, 500)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

exports.handler = async (event) => {
  console.log('notify-application called', event.httpMethod);
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method not allowed' };

  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) console.error('Missing GMAIL_USER or GMAIL_APP_PASSWORD');
  if (!user || !pass) return { statusCode: 500, body: 'Email not configured' };
  const to = process.env.NOTIFY_EMAIL || user;

  let a;
  try { a = JSON.parse(event.body || '{}'); } catch { return { statusCode: 400, body: 'Bad JSON' }; }

  const name = `${a.first_name || ''} ${a.last_name || ''}`.trim() || 'Someone';
  const rows = [
    ['Name', name], ['Email', a.email], ['Phone', a.phone], ['City', a.city],
    ['Heard about us', a.referral],
    ['Available days', Array.isArray(a.avail_days) ? a.avail_days.join(', ') : a.avail_days],
    ['Shift preference', a.shift_pref], ['Desired rate', a.rate], ['Travel', a.travel],
    ['Hat bar experience', a.hat_bar_exp],
  ].filter(([, v]) => v);

  const html = `
    <div style="font-family:Arial,sans-serif;color:#2a2018">
      <h2 style="margin:0 0 12px">New staff application: ${esc(name)}</h2>
      <table cellpadding="6" style="border-collapse:collapse;font-size:14px">
        ${rows.map(([k, v]) => `<tr><td style="color:#7a6e5c">${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join('')}
      </table>
      <p style="margin-top:16px">Review it in Admin → Staff → Applications.</p>
    </div>`;

  try {
    const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
    await transporter.sendMail({
      from: `maddhattery <${user}>`,
      to,
      subject: `New staff application: ${name}`,
      html,
    });
    return { statusCode: 200, body: 'ok' };
  } catch (err) {
    console.error('mail error', err);
    return { statusCode: 502, body: 'Send failed' };
  }
};
