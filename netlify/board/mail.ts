// Writes the owner's notification emails and sends them through Resend.
export interface Mail { id: string; subject: string; text: string; html: string; replyTo?: string | undefined }
/** `later`: the provider is unavailable or over its allowance. `refused`: it won't take this one email. */
export type Delivery = 'sent' | 'refused' | 'later';
/** Never throws. */
export type Send = (mail: Mail) => Promise<Delivery>;

const TIME_ZONE = 'Australia/Melbourne';
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`).replace(/&#38;/g, '&amp;').replace(/&#60;/g, '&lt;').replace(/&#62;/g, '&gt;');
export const ownerTime = (iso: string) => new Intl.DateTimeFormat('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short', timeZone: TIME_ZONE }).format(new Date(iso));

export interface MailContent { id: string; subject: string; heading: string; rows: [label: string, value: string | undefined][]; message: string; createdAt: string; siteUrl: string; removeUrl?: string | undefined; replyTo?: string | undefined }

export function writeMail({ id, subject, heading, rows, message, createdAt, siteUrl, removeUrl, replyTo }: MailContent): Mail {
  const facts = [...rows, ['Sent', ownerTime(createdAt)] as const].filter((row): row is [string, string] => Boolean(row[1]));
  const text = [heading, '', ...facts.map(([label, value]) => `${label}: ${value}`), '', message, '', `Your website: ${siteUrl}`, ...(removeUrl ? ['', `Remove it from the website: ${removeUrl}`, 'Anyone with that link can remove this one message, so avoid forwarding this email.'] : [])].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#2f3a2c;max-width:560px">
<h1 style="font-size:20px;margin:0 0 14px">${escapeHtml(heading)}</h1>
<table style="border-collapse:collapse;font-size:14px">${facts.map(([label, value]) => `<tr><td style="padding:3px 16px 3px 0;color:#6b7264;vertical-align:top">${escapeHtml(label)}</td><td style="padding:3px 0">${escapeHtml(value)}</td></tr>`).join('')}</table>
<p style="white-space:pre-wrap;background:#fbf3d9;border-radius:6px;padding:14px 16px;margin:16px 0">${escapeHtml(message)}</p>
<p><a href="${escapeHtml(siteUrl)}">Open your website</a> (${escapeHtml(siteUrl)})</p>
${removeUrl ? `<p style="font-size:13px;color:#6b7264"><a href="${escapeHtml(removeUrl)}">Remove it from the website</a>. Anyone with that link can remove this one message, so avoid forwarding this email.</p>` : ''}</div>`;
  return { id, subject, text, html, replyTo };
}

/** Returns null while email isn't set up, so messages wait safely instead of being lost. */
export function resend({ apiKey, to, from, url = 'https://api.resend.com/emails' }: { apiKey: string | undefined; to: string | undefined; from?: string | undefined; url?: string }): Send | null {
  if (!apiKey || !to) return null;
  return async mail => {
    try {
      const response = await fetch(url, {
        method: 'POST',
        // Resend ignores a repeat with the same key for 24 hours, so a retry can't arrive twice.
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json', 'idempotency-key': mail.id },
        body: JSON.stringify({ from: from || 'My Mindscape <onboarding@resend.dev>', to: [to], subject: mail.subject, text: mail.text, html: mail.html, ...(mail.replyTo ? { reply_to: mail.replyTo } : {}) }),
        signal: AbortSignal.timeout(8000),
      });
      if (response.ok) return 'sent';
      console.error(`Email not accepted (${response.status}). It will be retried.`);
      return [400, 409, 422].includes(response.status) ? 'refused' : 'later';
    } catch (error) {
      console.error(`Email provider unreachable (${error instanceof Error ? error.name : 'unknown error'}). It will be retried.`);
      return 'later';
    }
  };
}
