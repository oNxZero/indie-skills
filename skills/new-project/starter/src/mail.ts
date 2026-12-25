import type { Env } from './env.ts';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** One layout for every mail of the product. Text and HTML say the same. */
export async function mail(env: Env, to: string, m: { subject: string; lines: string[]; button?: { label: string; url: string } }): Promise<void> {
  const foot = `This mail is from ${env.BRAND} (${new URL(env.ORIGIN).host}). Questions? Just reply.`;
  await env.EMAIL.send({
    to, from: { email: env.MAIL_FROM, name: env.BRAND }, replyTo: env.MAIL_REPLY, subject: m.subject,
    text: [...m.lines, ...(m.button ? [m.button.url] : []), foot].join('\n\n'),
    html: `<!doctype html><html lang="en"><meta name="color-scheme" content="light only"><body style="margin:0;background:#f3f1ec;font:16px/1.5 Arial,sans-serif;color:#22201c">
<div style="max-width:520px;margin:0 auto;padding:32px 16px"><div style="font-weight:bold;font-size:18px;padding:0 0 16px">${esc(env.BRAND)}</div>
<div style="background:#fff;border-radius:12px;padding:28px">${m.lines.map((l) => `<p style="margin:0 0 16px">${esc(l)}</p>`).join('')}${m.button ? `<p style="margin:24px 0 8px"><a href="${esc(m.button.url)}" style="background:#22201c;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block">${esc(m.button.label)}</a></p>` : ''}</div>
<p style="font-size:13px;color:#6b665c;padding:16px 0">${esc(foot)}</p></div></body></html>`,
  });
}
