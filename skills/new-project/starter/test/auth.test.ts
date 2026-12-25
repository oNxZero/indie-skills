import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import worker from '../src/index.ts';
import { address } from '../src/auth.ts';
import { hash, NOBODY, stale, verify } from '../src/crypto.ts';
import { network } from '../src/http.ts';
import { d1 } from './d1.ts';

const ORIGIN = 'http://localhost', PEPPER = 'x'.repeat(32), PW = 'four red shoes in the rain', T0 = Date.UTC(2026, 11, 1);
let env: any, mails: any[], waits: Promise<unknown>[], errors: unknown[], net = 0;
let outside: (url: string) => Response;
mock.method(globalThis, 'fetch', async (u: any) => outside(String(u)));
mock.method(console, 'error', (e: unknown) => { errors.push(e); });

beforeEach(() => {
  mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: T0 });
  mails = []; waits = []; errors = []; net = 0; outside = () => new Response('');
  env = {
    DB: d1(), ORIGIN, PEPPER, BRAND: 'Test', MAIL_FROM: 'noreply@test', MAIL_REPLY: 'support@test', TURNSTILE_SITEKEY: '', ALLOW_NO_TURNSTILE: '1',
    EMAIL: { send: async (m: any) => { mails.push(m); } }, API_LIMIT: { limit: async () => ({ success: true }) },
  };
});
type Opt = { cookie?: string; ip?: string; origin?: string | null; type?: string; raw?: string };
/** Every call comes from its own network unless one is named, so the limits per network are tested only where they are meant. */
async function call(method: string, path: string, body?: unknown, o: Opt = {}) {
  const h = new Headers({ 'CF-Connecting-IP': o.ip ?? `10.0.${net >> 8}.${net++ & 255}` });
  if (o.cookie !== undefined) h.set('Cookie', o.cookie);
  if (method === 'POST') { if (o.origin !== null) h.set('Origin', o.origin ?? ORIGIN); h.set('Content-Type', o.type ?? 'application/json'); }
  const r = await worker.fetch!(new Request(ORIGIN + path, { method, headers: h, body: method === 'POST' ? o.raw ?? JSON.stringify(body ?? {}) : undefined }) as any, env, { waitUntil: (p: Promise<unknown>) => waits.push(p) } as any);
  await Promise.all(waits.splice(0));
  return { status: r.status, body: (await r.json()) as any, set: r.headers.get('Set-Cookie') ?? '', headers: r.headers };
}
const post = (p: string, b?: unknown, o?: Opt) => call('POST', p, b, o);
const tokenIn = (m: any): string => /#([\w-]{43})/.exec(m.text)![1]!;
const cookie = (r: { set: string }): string => r.set.split(';')[0]!;
async function account(email = 'a@b.com', pw = PW): Promise<string> {
  await post('/api/auth/link', { email });
  const r = await post('/api/auth/password', { token: tokenIn(mails.pop()), password: pw });
  assert.equal(r.status, 200);
  return cookie(r);
}
const count = (t: string): number => (env.DB.raw.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as any).n;

test('a new account: link by mail, password, signed in, out and in again', async () => {
  assert.deepEqual((await post('/api/auth/link', { email: ' A@B.com ' })).body, { ok: true });
  assert.equal(count('users'), 0); // nothing before the mail was read
  assert.equal(mails[0].to, 'a@b.com'); assert.match(mails[0].subject, /Set up/);
  const r = await post('/api/auth/password', { token: tokenIn(mails[0]), password: PW });
  assert.match(r.set, /^__Host-s=[\w-]{43}; Path=\/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax$/);
  assert.equal((await call('GET', '/api/me', undefined, { cookie: cookie(r) })).body.user.email, 'a@b.com');
  assert.match((await post('/api/auth/logout', {}, { cookie: cookie(r) })).set, /Max-Age=0/);
  assert.equal((await call('GET', '/api/me', undefined, { cookie: cookie(r) })).body.user, null);
  const again = await post('/api/auth/login', { email: 'a@b.com', password: PW });
  assert.equal(again.status, 200); assert.notEqual(cookie(again), cookie(r));
});

test('nothing secret is stored readable', async () => {
  const c = await account();
  await post('/api/auth/link', { email: 'a@b.com' });
  const all = JSON.stringify(['users', 'sessions', 'links', 'counters'].map((t) => env.DB.raw.prepare(`SELECT * FROM ${t}`).all()));
  for (const s of [PW, c.slice(9), tokenIn(mails[0]), '10.0.0']) assert.ok(!all.includes(s), s);
  assert.ok(!JSON.stringify(env.DB.raw.prepare('SELECT key FROM counters').all()).includes('a@b.com'));
});

test('nobody learns whether an address has an account', async () => {
  await account();
  const known = await post('/api/auth/link', { email: 'a@b.com' }), unknown = await post('/api/auth/link', { email: 'x@y.com' });
  assert.deepEqual([known.status, known.body], [unknown.status, unknown.body]);
  const a = await post('/api/auth/login', { email: 'a@b.com', password: 'wrong' }), b = await post('/api/auth/login', { email: 'x@y.com', password: 'wrong' });
  assert.deepEqual([a.status, a.body, a.set], [b.status, b.body, b.set]); assert.equal(a.status, 401);
});

test('a link works once, for an hour, and three at a time', async () => {
  for (let i = 0; i < 5; i++) await post('/api/auth/link', { email: 'a@b.com' });
  assert.equal(mails.length, 3); assert.equal(count('links'), 3);
  const t = tokenIn(mails[0]);
  const both = await Promise.all([1, 2].map(() => post('/api/auth/password', { token: t, password: PW })));
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 410]);
  assert.equal((await post('/api/auth/password', { token: tokenIn(mails[1]), password: PW })).status, 410); // the others went with it
  await post('/api/auth/link', { email: 'c@d.com' });
  mock.timers.tick(3_600_000);
  assert.equal((await post('/api/auth/password', { token: tokenIn(mails.pop()), password: PW })).status, 410);
  assert.equal(count('users'), 1);
});

test('a new password ends every other session and says so by mail', async () => {
  const old = await account(), other = await account('c@d.com');
  await post('/api/auth/link', { email: 'a@b.com' });
  assert.match(mails[0].subject, /new password/);
  const r = await post('/api/auth/password', { token: tokenIn(mails[0]), password: PW + '!' });
  assert.match(mails[1].subject, /changed/);
  assert.equal((await call('GET', '/api/me', undefined, { cookie: old })).body.user, null);
  assert.ok((await call('GET', '/api/me', undefined, { cookie: cookie(r) })).body.user);
  assert.ok((await call('GET', '/api/me', undefined, { cookie: other })).body.user); // somebody else's stays
  assert.equal((await post('/api/auth/login', { email: 'a@b.com', password: PW })).status, 401);
});

test('guessing: strangers cannot lock the owner out, and parallel guesses count', async () => {
  await account();
  const r = await Promise.all(Array.from({ length: 12 }, () => post('/api/auth/login', { email: 'a@b.com', password: 'wrong' })));
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 200, ...Array(10).fill(401)]);
  assert.equal(mails.length, 0);
  const right = await post('/api/auth/login', { email: 'a@b.com', password: PW }), wrong = await post('/api/auth/login', { email: 'a@b.com', password: 'wrong' });
  assert.deepEqual([right.status, right.body, right.set], [200, { mail: true }, '']);
  assert.deepEqual([wrong.status, wrong.body, wrong.set], [right.status, right.body, right.set]); // no hint for a guesser
  assert.equal(mails.length, 1);
  assert.equal((await post('/api/auth/password', { token: tokenIn(mails.pop()), password: PW })).status, 200);
  assert.deepEqual((await post('/api/auth/login', { email: 'a@b.com', password: PW })).body, { ok: true }); // the counter is gone
});

test('one network runs into the hard limit, the next one does not', async () => {
  const codes = [];
  for (let i = 0; i < 32; i++) codes.push((await post('/api/auth/login', { email: `u${i}@b.com`, password: '' }, { ip: '2001:db8:1:200::' + i })).status);
  assert.deepEqual(codes.slice(29), [401, 429, 429]);
  assert.equal((await post('/api/auth/login', { email: 'u@b.com', password: '' }, { ip: '2001:db8:1:300::1' })).status, 401);
  mock.timers.tick(15 * 60_000);
  assert.equal((await post('/api/auth/login', { email: 'u@b.com', password: '' }, { ip: '2001:db8:1:200::1' })).status, 401);
});

test('a flood of sign-ups does not block a forgotten password', async () => {
  await account();
  for (let i = 0; i < 205; i++) await post('/api/auth/link', { email: `n${i}@b.com` });
  assert.equal(mails.length, 199); assert.ok(errors.length); // 200 a day, one was the account above
  mails = [];
  await post('/api/auth/link', { email: 'a@b.com' });
  assert.equal(mails.length, 1);
});

test('what does not come from our page is refused, and changes nothing', async () => {
  const c = await account(), before = JSON.stringify(env.DB.raw.prepare('SELECT * FROM users').all());
  for (const p of ['/api/auth/link', '/api/auth/password', '/api/auth/login', '/api/auth/logout', '/api/account/delete']) {
    for (const origin of [null, 'https://evil.example', 'null']) assert.equal((await post(p, { password: PW }, { cookie: c, origin })).status, 403, p);
    assert.equal((await post(p, {}, { cookie: c, type: 'text/plain' })).status, 415);
    assert.equal((await post(p, {}, { cookie: c, raw: '[1]' })).status, 400);
    assert.equal((await post(p, {}, { cookie: c, raw: '{"a":"' + 'x'.repeat(9000) + '"}' })).status, 413);
    assert.equal((await call('GET', p, undefined, { cookie: c })).status, 404);
  }
  assert.equal(JSON.stringify(env.DB.raw.prepare('SELECT * FROM users').all()), before); assert.equal(count('sessions'), 1);
  env.API_LIMIT.limit = async () => ({ success: false });
  assert.equal((await post('/api/auth/login', {})).status, 429);
});

test('cookies: forged, doubled and run out ones are nobody', async () => {
  const c = await account(), user = async (cookie: string) => (await call('GET', '/api/me', undefined, { cookie })).body.user;
  assert.ok(await user('x=1; ' + c));
  assert.equal(await user('__Host-s=' + 'A'.repeat(43)), null);
  assert.equal(await user(c + '; __Host-s=other'), null);
  mock.timers.tick(30 * 864e5);
  assert.equal(await user(c), null);
  await worker.scheduled!({} as any, env);
  assert.deepEqual([count('sessions'), count('links'), count('counters'), count('users')], [0, 0, 0, 1]);
});

test('export and deletion: only the own account, only with the password', async () => {
  const c = await account(), other = await account('c@d.com');
  assert.equal((await call('GET', '/api/account/export')).status, 401);
  const e = await call('GET', '/api/account/export', undefined, { cookie: c });
  assert.equal(e.body.account.email, 'a@b.com'); assert.ok(!JSON.stringify(e.body).includes('c@d.com')); assert.ok(!JSON.stringify(e.body).includes('scrypt'));
  assert.equal((await post('/api/account/delete', { password: PW })).status, 401);
  assert.equal((await post('/api/account/delete', { password: 'wrong' }, { cookie: c })).status, 403);
  assert.equal(count('users'), 2);
  assert.equal((await post('/api/account/delete', { password: PW }, { cookie: c })).status, 200);
  assert.deepEqual([count('users'), count('sessions')], [1, 1]);
  assert.ok((await call('GET', '/api/me', undefined, { cookie: other })).body.user);
  for (let i = 0; i < 5; i++) await post('/api/account/delete', { password: 'wrong' }, { cookie: other });
  assert.equal((await post('/api/account/delete', { password: PW }, { cookie: other })).status, 429);
});

test('passwords: length, leaks (no answer is no obstacle), old settings are renewed', async () => {
  await post('/api/auth/link', { email: 'a@b.com' });
  const t = tokenIn(mails[0]);
  assert.equal((await post('/api/auth/password', { token: t, password: 'short' })).status, 400);
  // SHA-1 of "password123" is CBFDAC6008F9CAB4083784CBD1874F76618D2A97
  outside = (u) => { assert.equal(u, 'https://api.pwnedpasswords.com/range/CBFDA'); return new Response('C6008F9CAB4083784CBD1874F76618D2A97:2254650\r\n'); };
  assert.match((await post('/api/auth/password', { token: t, password: 'password123' })).body.error, /data leaks/);
  outside = () => { throw new Error('down'); };
  assert.equal((await post('/api/auth/password', { token: t, password: PW })).status, 200);
  const h = await hash(PW, PEPPER);
  assert.ok(await verify(PW, PEPPER, h)); assert.ok(!(await verify(PW, 'y'.repeat(32), h))); assert.ok(!(await verify(PW, PEPPER, NOBODY))); assert.ok(!stale(h));
  // a hash with weaker settings, made by hand with the same steps
  const { createHmac, scryptSync } = await import('node:crypto');
  const weak = 'scrypt$10$8$1$' + Buffer.alloc(16, 7).toString('base64url') + '$' + scryptSync(createHmac('sha256', PEPPER).update(PW).digest(), Buffer.alloc(16, 7), 32, { N: 1024, r: 8, p: 1 }).toString('base64url');
  env.DB.raw.prepare('UPDATE users SET pass = ?').run(weak);
  assert.equal((await post('/api/auth/login', { email: 'a@b.com', password: PW })).status, 200);
  assert.ok(!stale((env.DB.raw.prepare('SELECT pass FROM users').get() as any).pass));
});

test('Turnstile: closed without a secret on a real site, and only our own host counts', async () => {
  env.ORIGIN = 'https://real.test';
  const go = (human?: string) => post('/api/auth/link', { email: 'a@b.com', human }, { origin: 'https://real.test' });
  assert.equal((await go('t')).status, 503);
  env.TURNSTILE_SECRET = 's';
  for (const [answer, want] of [[{ success: false }, 403], [{ success: true, hostname: 'evil.test' }, 403], [{ success: true, hostname: 'real.test' }, 200]] as const) {
    outside = () => Response.json(answer);
    assert.equal((await go('t')).status, want);
  }
  assert.equal((await go()).status, 403);
  assert.equal(mails.length, 1); assert.ok(mails[0].text.includes('https://real.test/password#'));
});

test('errors tell nothing, and a missing pepper closes everything', async () => {
  env.DB.prepare = () => { throw new Error('secret detail'); };
  const r = await call('GET', '/api/me', undefined, { cookie: '__Host-s=x' });
  assert.equal(r.status, 500); assert.ok(!JSON.stringify(r.body).includes('secret detail')); assert.equal(errors.length, 1);
  env.PEPPER = 'short';
  assert.equal((await call('GET', '/api/health')).status, 500);
});

test('addresses and networks', () => {
  assert.equal(address('Max.M+x@Müller.example'), 'max.m+x@xn--mller-kva.example');
  for (const x of ['a', 'a@b', 'a b@c.com', 'a@b.com\nBcc: x@y.com', 'ä@b.com', 'a@b.com/x', 'a@b.com:80', '@b.com', 5, null, 'a'.repeat(65) + '@b.com']) assert.equal(address(x), null, String(x));
  const n = (ip: string) => network(new Request('http://x', { headers: { 'CF-Connecting-IP': ip } }));
  assert.equal(n('1.2.3.4'), '1.2.3.4');
  assert.equal(n('2001:db8:1:2ff::1'), '2001:0db8:0001:02'); assert.equal(n('2001:db8:1:2aa:1:2:3:4'), '2001:0db8:0001:02'); assert.equal(n('::1'), '0000:0000:0000:00');
});
