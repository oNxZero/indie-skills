// Stops a deploy while placeholders are left. Run by the Deploy workflow and by `npm run ready`.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const bad = [];
const look = (p) => {
  if (statSync(p).isDirectory()) { for (const f of readdirSync(p)) look(join(p, f)); return; }
  if (!/\.(html|js|css|txt|jsonc)$/.test(p)) return;
  readFileSync(p, 'utf8').split('\n').forEach((l, i) => {
    for (const w of ['TODO', 'example.com', 'my-app', 'My App', '00000000-0000']) if (l.includes(w)) bad.push(`${p}:${i + 1}  ${w}`);
  });
};
look('public'); look('wrangler.jsonc');
const w = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'));
if (!w.vars.TURNSTILE_SITEKEY) bad.push('wrangler.jsonc  TURNSTILE_SITEKEY is empty');
if (/^[123]x0000/.test(w.vars.TURNSTILE_SITEKEY)) bad.push('wrangler.jsonc  TURNSTILE_SITEKEY is a test key');
if (w.vars.ALLOW_NO_TURNSTILE) bad.push('wrangler.jsonc  ALLOW_NO_TURNSTILE does not belong here');
if (!existsSync('package-lock.json')) bad.push('package-lock.json is missing: npm install');
const until = /Expires: (.+)/.exec(readFileSync('public/.well-known/security.txt', 'utf8'))?.[1];
if (!until || Date.parse(until) < Date.now() + 14 * 864e5) bad.push('security.txt has run out or will within 14 days');
if (bad.length) { console.error('Not ready:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('ready');
