import type { NotificationPayload } from '@waims/types';

export function renderEmailTemplate(payload: NotificationPayload): { html: string; text: string } {
  const currentYear = new Date().getFullYear();
  const actionButton = payload.actionUrl
    ? `<div style="margin: 28px 0; text-align: center;">
        <a href="${payload.actionUrl}" style="background-color: #111827; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block;">
          ${payload.actionLabel || 'View in WAIMS'}
        </a>
      </div>`
    : '';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${payload.title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f3f4f6; margin: 0; padding: 30px 10px; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #e5e7eb; overflow: hidden; }
    .header { background: #111827; padding: 24px 32px; color: #ffffff; text-align: left; }
    .header h2 { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
    .content { padding: 32px; color: #374151; font-size: 15px; line-height: 1.6; }
    .footer { background: #f9fafb; padding: 20px 32px; font-size: 12px; color: #6b7280; text-align: center; border-top: 1px solid #e5e7eb; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2>WAIMS 2.0 Academic Publishing</h2>
    </div>
    <div class="content">
      <p>Dear ${payload.userName},</p>
      <h3 style="color: #111827; margin-top: 16px;">${payload.title}</h3>
      <p>${payload.message}</p>
      ${actionButton}
      <p style="margin-top: 32px; font-size: 13px; color: #6b7280;">
        If you did not expect this communication, please contact <a href="mailto:support@waims.org">support@waims.org</a>.
      </p>
    </div>
    <div class="footer">
      <p>&copy; ${currentYear} WAIMS Academic Publishing Portal. All rights reserved.</p>
      <p>Institutional Area, New Delhi 110001, India.</p>
    </div>
  </div>
</body>
</html>`;

  const text = `WAIMS 2.0 Academic Publishing\n\nDear ${payload.userName},\n\n${payload.title}\n\n${payload.message}\n\n${payload.actionUrl ? `${payload.actionLabel || 'View link'}: ${payload.actionUrl}\n\n` : ''}---\nWAIMS Academic Publishing Portal\nhttps://waims.org`;

  return { html, text };
}
