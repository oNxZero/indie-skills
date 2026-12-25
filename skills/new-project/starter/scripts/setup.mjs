// Puts the real names into a fresh copy: node scripts/setup.mjs <worker-name> <domain> "<Brand>"
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [name, domain, brand] = process.argv.slice(2);
if (!/^[a-z][a-z0-9-]{1,40}$/.test(name ?? '') || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain ?? '') || !brand || /[<>"\\]/.test(brand)) {
  console.error('node scripts/setup.mjs <worker-name> <domain> "<Brand>"'); process.exit(1);
}
const skip = new Set(['node_modules', '.git', '.wrangler', 'scripts', 'test']);
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (skip.has(f)) continue;
    if (statSync(p).isDirectory()) { walk(p); continue; }
    const a = readFileSync(p, 'utf8');
    const b = a.replaceAll('example.com', domain).replaceAll('my-app', name).replaceAll('My App', f.endsWith('.html') ? brand.replaceAll('&', '&amp;') : brand);
    if (a !== b) { writeFileSync(p, b); console.log(p); }
  }
})('.');
