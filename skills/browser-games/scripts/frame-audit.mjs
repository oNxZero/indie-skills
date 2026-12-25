// Frame audit: how smoothly does a page run while somebody plays? Prints frame rate, frame gaps, script time per
// frame, style and layout time and the costliest functions. Headless Chrome draws without a graphics card, so this
// is the worst case: compare old and new on the same quiet machine, never against a real phone.
// Usage: URL=http://localhost:8000/game [SIZE=1400x900] [DPR=2] [SECONDS=9] [START='button text, next button']
//        [THROTTLE=4] [KEYS=ArrowRight,Space] [MOUSE=1] [SHOT=out.png] [CHROME=/path/to/chrome] node frame-audit.mjs
// START clicks these texts one after the other; KEYS are pressed in turn; MOUSE=1 moves the pointer in circles.
// THROTTLE slows the processor down that many times (weak phone: SIZE=390x844 DPR=2 THROTTLE=4).
// Needs playwright (or playwright-core plus a Chrome). Several agents on one machine: flock perf.lock node frame-audit.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const E = process.env, [width, height] = (E.SIZE || '1400x900').split('x').map(Number);
const seconds = +(E.SECONDS || 9), list = (s) => (s || '').split(',').map((x) => x.trim()).filter(Boolean);
if (!E.URL) { console.error('URL is missing'); process.exit(2); }

const browser = await chromium.launch(E.CHROME ? { executablePath: E.CHROME } : {});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: +(E.DPR || 2) });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));

// runs in every frame of the page, so games in an iframe on the same site are counted as well
await page.addInitScript(() => {
  let top; try { top = window.top; top.__fa = top.__fa || { js: [], gap: [], t: 0 }; } catch { top = window; top.__fa = { js: [], gap: [], t: 0 }; }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf((t) => {
    const a = performance.now();
    try { f(t); } finally {
      const p = top.__fa, d = performance.now() - a, at = performance.timeOrigin + t;
      if (Math.abs(at - p.t) < 1) p.js[p.js.length - 1] += d;
      else { if (p.t) p.gap.push(at - p.t); p.js.push(d); p.t = at; }
    }
  });
});

await page.goto(E.URL);
await page.waitForTimeout(1500);
for (const text of list(E.START)) { // the game may be in an iframe
  let done = false;
  for (const f of page.frames()) {
    const b = f.getByText(text).last();
    if (await b.count().catch(() => 0)) { done = await b.click({ timeout: 3000 }).then(() => true, () => false); if (done) break; }
  }
  if (!done) { console.error('could not click "' + text + '"'); await browser.close(); process.exit(1); }
  await page.waitForTimeout(1500);
}
await page.waitForTimeout(1500);

const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable'); await cdp.send('Profiler.enable');
if (E.THROTTLE) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +E.THROTTLE });
const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
const before = await metrics();
await page.evaluate(() => { window.__fa.js = []; window.__fa.gap = []; window.__fa.t = 0; });
await cdp.send('Profiler.start');
const t0 = Date.now(), keys = list(E.KEYS);
for (let k = 0; Date.now() - t0 < seconds * 1000; k++) {
  if (keys.length) { const key = keys[k % keys.length]; await page.keyboard.down(key); await page.waitForTimeout(200); await page.keyboard.up(key); }
  if (E.MOUSE) await page.mouse.move(width * (0.5 + Math.cos(k / 9) * 0.25), height * (0.55 + Math.sin(k / 9) * 0.18));
  await page.waitForTimeout(25);
}
const profile = (await cdp.send('Profiler.stop')).profile, after = await metrics(), real = (Date.now() - t0) / 1000;
const { js, gap } = await page.evaluate(() => window.__fa);

const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1) : '-'; };
const per = (name) => Math.round((after[name] - before[name]) * 1000 / real);
const nodes = new Map(profile.nodes.map((n) => [n.id, n.callFrame])), self = {};
profile.samples.forEach((id, i) => { const n = nodes.get(id), name = (n.functionName || 'anonymous') + ' ' + n.url.split('/').pop().split('?')[0] + ':' + (n.lineNumber + 1); self[name] = (self[name] || 0) + profile.timeDeltas[i] / 1000; });
console.log(`${width}x${height}@${E.DPR || 2}: ${(js.length / real).toFixed(0)} drawing frames a second (0 while nothing moves is right)`);
console.log(`gap between frames ms: median ${q(gap, 0.5)}, 95 % ${q(gap, 0.95)}, longest ${q(gap, 1)}`);
console.log(`script per frame ms: median ${q(js, 0.5)}, 95 % ${q(js, 0.95)}, longest ${q(js, 1)}`);
console.log(`ms per second: script ${per('ScriptDuration')}, style ${per('RecalcStyleDuration')}, layout ${per('LayoutDuration')}, all main thread work ${per('TaskDuration')}`);
console.log('costliest functions (ms per second):');
Object.entries(self).filter(([n]) => !/^\((idle|program|root)/.test(n)).sort((a, b) => b[1] - a[1]).slice(0, 8).forEach(([n, v]) => console.log('  ' + (v / real).toFixed(1).padStart(6) + '  ' + n));
if (errors.length) console.log('page errors:', errors);
if (E.SHOT) await page.screenshot({ path: E.SHOT });
await browser.close();
