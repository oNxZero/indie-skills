import type { Env } from './env.ts';

/** Ends a request with a message the visitor may read. Everything else that is thrown becomes a plain 500. */
export class Stop extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Strict-Transport-Security': 'max-age=31536000',
      ...headers,
    },
  });
}

/** The caller's network: the IPv4 address, or the first 56 bits of an IPv6 address (one customer owns at least that much). */
export function network(req: Request): string {
  const ip = (req.headers.get('CF-Connecting-IP') ?? '0.0.0.0').toLowerCase();
  if (!ip.includes(':')) return ip;
  const [a = '', b] = ip.split('::');
  const left = a ? a.split(':') : [], right = b ? b.split(':') : [];
  const all = b === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  const h = all.slice(0, 4).map((x) => x.padStart(4, '0'));
  return h.slice(0, 3).join(':') + ':' + (h[3] ?? '0000').slice(0, 2);
}

/** Every change goes through here: right origin, not too often, JSON, small. In this order, cheapest first. */
export async function gate(req: Request, env: Env, max = 8192): Promise<Record<string, unknown>> {
  if (req.headers.get('Origin') !== env.ORIGIN) throw new Stop(403, 'This request did not come from our site.');
  const { success } = await env.API_LIMIT.limit({ key: network(req) });
  if (!success) throw new Stop(429, 'Too many requests. Wait a moment and try again.');
  if (!/^application\/json\b/i.test(req.headers.get('Content-Type') ?? '')) throw new Stop(415, 'Wrong format.');
  const reader = req.body?.getReader(), parts: Uint8Array[] = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) { await reader.cancel(); throw new Stop(413, 'That is too much at once.'); }
    parts.push(value);
  }
  let body: unknown;
  try { body = JSON.parse(new TextDecoder().decode(Buffer.concat(parts))); } catch { throw new Stop(400, 'Wrong format.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Stop(400, 'Wrong format.');
  return body as Record<string, unknown>;
}

/** Turnstile. Fails closed: without a secret nothing passes, except on localhost with ALLOW_NO_TURNSTILE=1. */
export async function human(req: Request, env: Env, token: unknown): Promise<void> {
  if (!env.TURNSTILE_SECRET) {
    if (env.ALLOW_NO_TURNSTILE === '1' && new URL(env.ORIGIN).hostname === 'localhost') return;
    console.error(new Error('TURNSTILE_SECRET is missing: sign-up and reset are closed'));
    throw new Stop(503, 'This is not possible right now. Try again later.');
  }
  const no = new Stop(403, 'The bot check did not work. Reload the page and try again.');
  if (typeof token !== 'string' || !token || token.length > 2048) throw no;
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: req.headers.get('CF-Connecting-IP') ?? '' }),
  }).then((x) => x.json() as Promise<{ success?: boolean; hostname?: string }>).catch(() => null);
  if (!r?.success || r.hostname !== new URL(env.ORIGIN).hostname) throw no;
}
