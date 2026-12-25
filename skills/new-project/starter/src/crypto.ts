import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export const token = (): string => randomBytes(32).toString('base64url');
export const sha = (s: string): string => createHash('sha256').update(s).digest('base64url');
/** For anything that must be found again but not read: addresses and networks in the counters. */
export const keyed = (pepper: string, purpose: string, s: string): string => purpose + ':' + createHmac('sha256', pepper).update(purpose + '\0' + s).digest('base64url');

/**
 * Passwords: scrypt with N=2^14, r=8, p=5 (one of the settings OWASP lists as equal). 16 MiB each, because an isolate has 128 MB for
 * ALL requests that run in it; about 0.15 s of CPU, which needs the Workers Paid plan. Argon2 is not in the Workers runtime.
 * The settings are stored with every hash, so they can be raised later: `stale` says when to hash again (at the next sign-in).
 */
const NOW = { n: 14, r: 8, p: 5 };
const derive = (pw: string, pepper: string, salt: Uint8Array, o: typeof NOW): Promise<Buffer> =>
  new Promise((ok, no) => scrypt(
    createHmac('sha256', pepper).update(pw.normalize('NFKC')).digest(), salt, 32,
    { N: 2 ** o.n, r: o.r, p: o.p, maxmem: 2 ** o.n * o.r * 256 }, (e, k) => (e ? no(e) : ok(k)),
  ));

export async function hash(pw: string, pepper: string): Promise<string> {
  const salt = randomBytes(16);
  return ['scrypt', NOW.n, NOW.r, NOW.p, salt.toString('base64url'), (await derive(pw, pepper, salt, NOW)).toString('base64url')].join('$');
}
export async function verify(pw: string, pepper: string, stored: string): Promise<boolean> {
  const [kind, n, r, p, salt, want] = stored.split('$');
  if (kind !== 'scrypt' || !salt || !want) return false;
  const w = Buffer.from(want, 'base64url'), got = await derive(pw, pepper, Buffer.from(salt, 'base64url'), { n: Number(n), r: Number(r), p: Number(p) });
  return w.length === got.length && timingSafeEqual(w, got);
}
export const stale = (stored: string): boolean => !stored.startsWith(`scrypt$${NOW.n}$${NOW.r}$${NOW.p}$`);
/** Checked when there is no such account, so the answer takes as long as for a real one. No password fits it. */
export const NOBODY = `scrypt$${NOW.n}$${NOW.r}$${NOW.p}$${'A'.repeat(22)}$${'A'.repeat(43)}`;

/** Known from a leak? Only the first five characters of the SHA-1 leave the server. No answer counts as no. */
export async function leaked(pw: string): Promise<boolean> {
  const h = createHash('sha1').update(pw).digest('hex').toUpperCase();
  try {
    const r = await fetch('https://api.pwnedpasswords.com/range/' + h.slice(0, 5), { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(2000) });
    return r.ok && (await r.text()).split('\n').some((l) => { const [rest, n] = l.trim().split(':'); return rest === h.slice(5) && Number(n) > 0; });
  } catch { return false; }
}
