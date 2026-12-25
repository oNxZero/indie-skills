// Layout audit: every page at several widths. Flags sideways scroll, boxes poking out of the viewport
// or out of their card, clipped text, broken images, images without reserved size, tiny tap targets,
// tiny text, console errors and failed requests. Writes report.json and screenshots.
// Usage: BASE=https://example.com PAGES=pages.json [SHOTS=shots.json] [WIDTHS=320,375,768,1280]
//        [COOKIE='name=value;name2=value2'] [CHROME=/path/to/chrome] node layout-audit.mjs
// Needs playwright (or playwright-core plus a Chrome). pages.json: ["/", "/pricing", ...].
// shots.json: the paths that also get full-page screenshots at 375 and 1280.
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:8799';
const OUT = process.cwd() + '/';
const pages = JSON.parse(fs.readFileSync(OUT + (process.env.PAGES || 'pages.json'), 'utf8'));
const widths = (process.env.WIDTHS || '320,375,768,1280').split(',').map(Number);
const shotPages = new Set(fs.existsSync(OUT + (process.env.SHOTS || 'shots.json')) ? JSON.parse(fs.readFileSync(OUT + (process.env.SHOTS || 'shots.json'), 'utf8')) : []);
fs.mkdirSync(OUT + 'shots', { recursive: true });
const cookie = process.env.COOKIE || '';

const check = () => {
  const vw = innerWidth;
  const out = [];
  const sel = (el) => {
    const parts = [];
    for (let e = el; e && e.nodeType === 1 && parts.length < 4; e = e.parentElement) {
      let s = e.tagName.toLowerCase();
      if (e.id) { s += '#' + e.id; parts.unshift(s); break; }
      const c = [...e.classList].slice(0, 2).join('.');
      if (c) s += '.' + c;
      parts.unshift(s);
    }
    return parts.join(' > ');
  };
  const visible = (el, r) => {
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.01;
  };
  const clippedBy = (el, r) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (/(hidden|auto|scroll|clip)/.test(cs.overflowX)) {
        const pr = p.getBoundingClientRect();
        if (r.right <= pr.right + 1 && r.left >= pr.left - 1) return false; // inside clipper: fine
        return true; // clipped by an ancestor: hidden part, not page overflow
      }
      if (cs.position === 'fixed') break;
    }
    return false;
  };
  const de = document.documentElement;
  if (de.scrollWidth > vw + 1) out.push({ t: 'hscroll', w: de.scrollWidth });
  const all = [...document.body.querySelectorAll('*')];
  for (const el of all) {
    if (el.closest('svg') && el.tagName !== 'svg') continue;
    if (el.closest('[aria-hidden="true"], .sr-only, script, style, noscript, template')) continue;
    const r = el.getBoundingClientRect();
    if (!visible(el, r)) continue;
    // out of viewport sideways
    if ((r.right > vw + 1 || r.left < -1) && !clippedBy(el, r)) {
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' || r.width < vw) out.push({ t: 'offscreen', s: sel(el), l: Math.round(r.left), r: Math.round(r.right) });
    }
    // text wider than its own box (sticks out)
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (hasText) {
      const cs = getComputedStyle(el);
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX === 'visible' && cs.display !== 'inline' && el.clientWidth > 0) out.push({ t: 'textover', s: sel(el), txt: el.textContent.trim().slice(0, 40), by: el.scrollWidth - el.clientWidth });
      if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.push({ t: 'ellipsis', s: sel(el), txt: el.textContent.trim().slice(0, 40) });
      const fs = parseFloat(cs.fontSize);
      if (fs < 11.5 && el.textContent.trim().length > 2) out.push({ t: 'tinytext', s: sel(el), fs, txt: el.textContent.trim().slice(0, 30) });
      // text poking out of the nearest card-like box
      for (let p = el.parentElement, i = 0; p && p !== document.body && i < 8; p = p.parentElement, i++) {
        const ps = getComputedStyle(p);
        const card = parseFloat(ps.borderRadius) > 3 && (ps.borderStyle !== 'none' && parseFloat(ps.borderWidth) > 0 || ps.backgroundColor !== 'rgba(0, 0, 0, 0)');
        if (!card) continue;
        const pr = p.getBoundingClientRect();
        const range = document.createRange(); range.selectNodeContents(el);
        const tr = range.getBoundingClientRect();
        if (tr.width > 0 && (tr.right > pr.right + 1 || tr.left < pr.left - 1)) out.push({ t: 'outofcard', s: sel(el), card: sel(p), by: Math.round(Math.max(tr.right - pr.right, pr.left - tr.left)), txt: el.textContent.trim().slice(0, 40) });
        break;
      }
    }
    if (el.tagName === 'IMG') {
      if (el.complete && el.naturalWidth === 0 && el.getAttribute('src')) out.push({ t: 'brokenimg', s: sel(el), src: el.getAttribute('src').slice(0, 80) });
      if (!el.getAttribute('width') && !el.getAttribute('height') && getComputedStyle(el).aspectRatio === 'auto') out.push({ t: 'imgnosize', s: sel(el), src: (el.getAttribute('src') || '').slice(0, 60) });
    }
    if (vw < 500 && /^(A|BUTTON)$/.test(el.tagName) && !el.closest('p, li, .prose, nav.crumbs, .crumbs') && (r.height < 24 || r.width < 24)) out.push({ t: 'smalltap', s: sel(el), h: Math.round(r.height), w: Math.round(r.width), txt: el.textContent.trim().slice(0, 30) });
  }
  return out;
};

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const report = {};
for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'de-DE' });
  if (cookie) await ctx.addCookies(cookie.split(';').map((c) => { const [n, ...v] = c.trim().split('='); return { name: n, value: v.join('='), domain: new URL(BASE).hostname, path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }; }));
  const page = await ctx.newPage();
  let errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + String(e).slice(0, 160)));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/me')) errs.push(`${r.status()} ${r.url().replace(BASE, '')}`); });
  for (const p of pages) {
    errs = [];
    try {
      await page.goto(BASE + p, { waitUntil: 'networkidle', timeout: 20000 });
      await page.waitForTimeout(400);
      await page.evaluate(async () => { // trigger lazy images
        for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); }
        scrollTo(0, 0); await new Promise((r) => setTimeout(r, 200));
      });
      const issues = await page.evaluate(check);
      const key = `${p} @${w}`;
      const seen = new Set();
      const uniq = issues.filter((i) => { const k = i.t + (i.s || ''); if (seen.has(k)) return false; seen.add(k); return true; });
      if (uniq.length || errs.length) report[key] = { issues: uniq, errs: [...new Set(errs)] };
      if (shotPages.has(p) && (w === 375 || w === 1280)) {
        const name = (process.env.TAG || '') + (p.replace(/\//g, '_') || '_root') + `-${w}.jpg`;
        await page.screenshot({ path: OUT + 'shots/' + name, fullPage: true, type: 'jpeg', quality: 55 });
      }
    } catch (e) { report[`${p} @${w}`] = { fail: String(e).slice(0, 200) }; }
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(OUT + (process.env.REPORT || 'report.json'), JSON.stringify(report, null, 1));
console.log('pages', pages.length, 'widths', widths.join(','), 'with findings', Object.keys(report).length);
