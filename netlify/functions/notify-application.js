// Sends the owner an email when a new staff application is submitted.
// Env vars (Netlify → Site settings → Environment variables):
//   RESEND_API_KEY  (required)  NOTIFY_EMAIL  (required, where alerts go)
//   FROM_EMAIL (optional, default "onboarding@resend.dev")

const esc = (v) =>
  String(v ?? '').slice(0, 500)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method not allowed' };

  const key = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL;
  if (!key || !to) return { statusCode: 500, body: 'Email not configured' };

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

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `maddhattery <${process.env.FROM_EMAIL || 'onboarding@resend.dev'}>`,
      to: [to],
      subject: `New staff application: ${name}`,
      html,
    }),
  });
  return { statusCode: res.ok ? 200 : 502, body: res.ok ? 'ok' : await res.text() };
};
