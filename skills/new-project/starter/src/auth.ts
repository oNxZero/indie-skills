import { hash, keyed, leaked, NOBODY, sha, stale, token, verify } from './crypto.ts';
import type { Env } from './env.ts';
import { gate, human, json, network, Stop } from './http.ts';
import { mail } from './mail.ts';

/*
 * Accounts with e-mail and password.
 *
 * There is ONE way to a password: a link in a mail. A new account and a forgotten password are the same request with the same answer, so
 * nobody learns which addresses have an account, there are no unconfirmed accounts, and nobody can take an address before its owner does.
 */
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const LINK_MS = HOUR, SESSION_MS = 30 * DAY, COOKIE = '__Host-s';
const WRONG = 'Email or password is wrong.';
export type User = { id: string; email: string; created: number; session: string };

/** Counts one more and says how many there were in this window. One statement, so parallel requests can't slip through. */
async function hit(env: Env, purpose: string, who: string, ms: number, now: number): Promise<number> {
  const r = await env.DB.prepare(
    `INSERT INTO counters (key, until, n) VALUES (?1, ?2, 1) ON CONFLICT (key) DO UPDATE SET
       n = CASE WHEN until <= ?3 THEN 1 ELSE n + 1 END, until = CASE WHEN until <= ?3 THEN ?2 ELSE until END RETURNING n`,
  ).bind(keyed(env.PEPPER, purpose, who), now + ms, now).first<{ n: number }>();
  return r!.n;
}
async function hard(env: Env, purpose: string, who: string, max: number, ms: number, now: number): Promise<void> {
  if ((await hit(env, purpose, who, ms, now)) > max) throw new Stop(429, 'Too many attempts. Wait a while and try again.');
}

/** Lower case, IDN domains as punycode, plain ASCII before the @; null when it is no address. */
export function address(x: unknown): string | null {
  if (typeof x !== 'string' || x.length > 254) return null;
  const m = /^([a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64})@([^\s@/:?#\\]+\.[^\s@/:?#\\.]+)$/.exec(x.normalize('NFKC').trim().toLowerCase());
  if (!m) return null;
  try { const s = `${m[1]}@${new URL('http://' + m[2]).hostname}`; return s.length <= 254 ? s : null; } catch { return null; }
}

function cookieOf(req: Request): string | null {
  const all = (req.headers.get('Cookie') ?? '').split(/;\s*/).filter((c) => c.startsWith(COOKIE + '='));
  return all.length === 1 ? all[0]!.slice(COOKIE.length + 1) : null; // twice: somebody planted one, so none counts
}
const setCookie = (v: string, ms: number): Record<string, string> => ({ 'Set-Cookie': `${COOKIE}=${v}; Path=/; Max-Age=${Math.floor(ms / 1000)}; HttpOnly; Secure; SameSite=Lax` });

export async function userOf(req: Request, env: Env, now: number): Promise<User | null> {
  const c = cookieOf(req);
  if (!c) return null;
  return env.DB.prepare('SELECT u.id, u.email, u.created, s.hash AS session FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.until > ?').bind(sha(c), now).first<User>();
}
/** A session for exactly the password that was checked: if it was changed meanwhile, there is none. */
async function open(env: Env, id: string, pass: string, now: number): Promise<Response> {
  const t = token();
  const r = await env.DB.prepare('INSERT INTO sessions (hash, user_id, created, until) SELECT ?1, id, ?2, ?3 FROM users WHERE id = ?4 AND pass = ?5').bind(sha(t), now, now + SESSION_MS, id, pass).run();
  if (!r.meta.changes) throw new Stop(401, WRONG);
  return json({ ok: true }, 200, setCookie(t, SESSION_MS));
}

/** Sends a link, unless the address or the day has had enough. Two pools, so a flood of sign-ups can't block people who forgot theirs. */
async function sendLink(env: Env, email: string, now: number): Promise<void> {
  if ((await hit(env, 'link-to', email, HOUR, now)) > 5) return;
  const known = await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first();
  if ((await hit(env, known ? 'mail-known' : 'mail-new', 'all', DAY, now)) > (known ? 500 : 200)) { console.error(new Error('daily mail limit reached: ' + (known ? 'known' : 'new'))); return; }
  const t = token();
  const r = await env.DB.prepare('INSERT INTO links (hash, email, until) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM links WHERE email = ?2 AND until > ?4) < 3').bind(sha(t), email, now + LINK_MS, now).run();
  if (!r.meta.changes) return;
  await mail(env, email, {
    subject: known ? 'Choose a new password' : 'Set up your account',
    lines: [known ? 'Choose a new password here.' : 'Good to have you. Choose a password and your account is ready.', 'The link works for one hour. You did not ask for this? Then there is nothing to do.'],
    button: { label: 'Choose a password', url: `${env.ORIGIN}/password#${t}` },
  });
}

/** POST /api/auth/link { email, human } */
export async function link(req: Request, env: Env, ctx: ExecutionContext, now: number): Promise<Response> {
  const b = await gate(req, env), email = address(b.email);
  if (!email) throw new Stop(400, 'That is not a valid email address.');
  await hard(env, 'link-net', network(req), 10, HOUR, now);
  await human(req, env, b.human);
  // after the answer, so that it takes equally long for every address
  ctx.waitUntil(sendLink(env, email, now).catch((e) => console.error(e)));
  return json({ ok: true });
}

/** POST /api/auth/password { token, password }: uses up the link, makes the account if there is none, ends all other sessions. */
export async function password(req: Request, env: Env, ctx: ExecutionContext, now: number): Promise<Response> {
  const b = await gate(req, env), pw = b.password, gone = new Stop(410, 'The link has expired or was used already. Ask for a new one.');
  await hard(env, 'password-net', network(req), 20, HOUR, now);
  if (typeof b.token !== 'string' || b.token.length !== 43) throw gone;
  if (typeof pw !== 'string' || pw.length < 10 || pw.length > 200) throw new Stop(400, 'The password needs 10 to 200 characters.');
  const h = sha(b.token);
  if (!(await env.DB.prepare('SELECT 1 FROM links WHERE hash = ? AND until > ?').bind(h, now).first())) throw gone;
  if (await leaked(pw)) throw new Stop(400, 'This password is in known data leaks. Pick another one.');
  const pass = await hash(pw, env.PEPPER);
  const l = await env.DB.prepare('DELETE FROM links WHERE hash = ? AND until > ? RETURNING email').bind(h, now).first<{ email: string }>();
  if (!l) throw gone;
  const old = await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(l.email).first();
  const u = await env.DB.prepare('INSERT INTO users (id, email, pass, created) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO UPDATE SET pass = excluded.pass RETURNING id').bind(crypto.randomUUID(), l.email, pass, now).first<{ id: string }>();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u!.id),
    env.DB.prepare('DELETE FROM links WHERE email = ?').bind(l.email),
    env.DB.prepare('DELETE FROM counters WHERE key = ?').bind(keyed(env.PEPPER, 'login-to', l.email)),
  ]);
  if (old) ctx.waitUntil(mail(env, l.email, { subject: 'Your password was changed', lines: ['Your password was changed just now. You are signed out on all other devices.', 'That was not you? Then ask for a new one on the sign-in page at once and write to us.'] }).catch((e) => console.error(e)));
  return open(env, u!.id, pass, now);
}

/**
 * POST /api/auth/login { email, password }
 * Hard limit per network. Per address the limit is soft: after 10 tries nobody is signed in any more, the right password sends a link to
 * the mailbox instead. So a stranger who guesses can't lock the owner out, and the answer is the same for right and wrong: no hint.
 */
export async function login(req: Request, env: Env, ctx: ExecutionContext, now: number): Promise<Response> {
  const b = await gate(req, env), email = address(b.email), pw = b.password;
  await hard(env, 'login-net', network(req), 30, 15 * MIN, now);
  if (!email || typeof pw !== 'string' || !pw || pw.length > 200) throw new Stop(401, WRONG);
  const tries = await hit(env, 'login-to', email, 15 * MIN, now); // counted before the check: parallel guesses count too
  const u = await env.DB.prepare('SELECT id, pass FROM users WHERE email = ?').bind(email).first<{ id: string; pass: string }>();
  const ok = await verify(pw, env.PEPPER, u?.pass ?? NOBODY);
  if (tries > 10) {
    if (u && ok) ctx.waitUntil(sendLink(env, email, now).catch((e) => console.error(e)));
    return json({ mail: true });
  }
  if (!u || !ok) throw new Stop(401, WRONG);
  let pass = u.pass;
  if (stale(pass)) {
    const fresh = await hash(pw, env.PEPPER);
    if ((await env.DB.prepare('UPDATE users SET pass = ? WHERE id = ? AND pass = ?').bind(fresh, u.id, pass).run()).meta.changes) pass = fresh;
  }
  await env.DB.prepare('DELETE FROM counters WHERE key = ?').bind(keyed(env.PEPPER, 'login-to', email)).run();
  return open(env, u.id, pass, now);
}

/** POST /api/auth/logout { all?: true } */
export async function logout(req: Request, env: Env, _ctx: ExecutionContext, now: number): Promise<Response> {
  const b = await gate(req, env), u = await userOf(req, env, now);
  if (u) await env.DB.prepare(b.all === true ? 'DELETE FROM sessions WHERE user_id = ?' : 'DELETE FROM sessions WHERE hash = ?').bind(b.all === true ? u.id : u.session).run();
  return json({ ok: true }, 200, setCookie('', 0));
}

/** GET /api/me */
export async function me(req: Request, env: Env, _ctx: ExecutionContext, now: number): Promise<Response> {
  const u = await userOf(req, env, now);
  return json({ user: u && { email: u.email, created: u.created }, sitekey: env.TURNSTILE_SITEKEY || null });
}

/** GET /api/account/export: everything stored about the person. EVERY new table with a user_id belongs in here and in `remove`. */
export async function exportAll(req: Request, env: Env, _ctx: ExecutionContext, now: number): Promise<Response> {
  const u = await userOf(req, env, now);
  if (!u) throw new Stop(401, 'Sign in first.');
  const s = await env.DB.prepare('SELECT created, until FROM sessions WHERE user_id = ?').bind(u.id).all();
  return json({ account: { email: u.email, created: new Date(u.created).toISOString() }, sessions: s.results }, 200, { 'Content-Disposition': 'attachment; filename="my-data.json"' });
}

/** POST /api/account/delete { password } */
export async function remove(req: Request, env: Env, _ctx: ExecutionContext, now: number): Promise<Response> {
  const b = await gate(req, env), u = await userOf(req, env, now);
  if (!u) throw new Stop(401, 'Sign in first.');
  await hard(env, 'confirm', u.id, 5, 15 * MIN, now);
  const row = await env.DB.prepare('SELECT pass FROM users WHERE id = ?').bind(u.id).first<{ pass: string }>();
  if (!row || typeof b.password !== 'string' || b.password.length > 200 || !(await verify(b.password, env.PEPPER, row.pass))) throw new Stop(403, 'The password is wrong.');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM links WHERE email = ?').bind(u.email),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(u.id),
  ]);
  return json({ ok: true }, 200, setCookie('', 0));
}

/** Once a day (cron): what has run out goes. */
export async function cleanup(env: Env, now: number): Promise<void> {
  await env.DB.batch(['sessions', 'links', 'counters'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE until <= ?`).bind(now)));
}
