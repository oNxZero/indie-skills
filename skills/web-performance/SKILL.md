---
name: web-performance
description: Keep a content site fast on PageSpeed and real phones while it still has heavy visuals. Covers deferring below-the-fold 3D, WebGL, video and big scripts until the visitor interacts or the section is visible, pausing loops off screen, keeping intros and entrance animations short and home-only, image and font discipline (a width ladder per kind of image, measured sizes hints, checking image delivery by calculation), forced-layout fixes, cache headers for hashed assets, and how to measure with PageSpeed Insights and Lighthouse before and after. Use when PageSpeed or Core Web Vitals scores drop, when adding three.js or other heavy scenes, animations or intros, when LCP, TBT or INP are poor, or when the site feels slow on mobile.
---

# Web performance

**Rule:** the first paint is for the content the visitor came for. Everything heavy waits until it is needed: until it is on screen, or until the visitor shows they are there (mouse move, touch, wheel, key).

## Defer heavy work

- 3D scenes, WebGL, maps, video players, chat widgets: render a static preview image first; load the library with a dynamic `import()` only when warm.
- "Warm" means: **visible on screen**, or **the visitor has engaged and the section is near** (for example 600px ahead). Before any engagement the page is still painting, so only truly visible sections start.
- Engagement events: `pointermove`, `pointerdown`, `wheel`, `keydown`, `touchstart`. **Not** `scroll`: smooth scrolling and scroll restoration fire it on their own during load.
- Latch it: once warm, stay warm (no reloading the scene when it scrolls back).
- Pause animation loops while off screen (IntersectionObserver), and stop them when the tab is hidden.

## Intros and animations

- Intros, splash screens and entrance animations only on the home page, short (well under a second), and never blocking the main content from being painted or clicked.
- Respect `prefers-reduced-motion`.
- Do not animate layout properties; animate `transform` and `opacity`.

- For canvas games and other things that move all the time, measure frames instead of page load: `browser-games` has `scripts/frame-audit.mjs` and the usual causes.

## Assets

- Hashed build files that exist: `Cache-Control: public, max-age=31536000, immutable`. Never let that header reach a 404: a path rule like `/assets/*` also stamped "immutable, 1 year" on the 404 for a chunk that no longer existed.
- Tabs opened before a deploy ask for chunk files the deploy removed (a bundler upgrade renames all of them, and an open editor goes blank). Keep the previous build's files for a day, or have a small classic script retry the page once with a cache-busting query when a built file fails, and reload once when a lazy chunk fails and the server reports a newer build. A live check right after a deploy may still catch the switch-over: wait a few minutes.
- Images: right size per breakpoint, modern formats, explicit width and height (no layout shift), `loading="lazy"` below the fold, `fetchpriority="high"` on the LCP image only.
- Fonts: self-host, subset, `font-display: swap`, preload only the one used above the fold.
- Third-party scripts: each one needs a reason. None of them on the first paint.

## Right-sized images (PageSpeed "Improve image delivery")

PageSpeed flags every image more than about 4 KB larger than its shown size × pixel density (phone profile 412 px wide at 1.75×, desktop 1350 px at 1×). A site at 100 in every category can still list hundreds of KB here. What clears it:

- **A ladder of widths per kind of image, about 15 % apart,** written by a script (for example cards 280–540, thumbnails 120–560, a screenshot 700–1100). Two or three versions leave gaps: a picture shown at 380 px had to load 760.
- **The build offers every version next to an image in `srcset`,** reading real widths from the files. Never trust file names or hand-written descriptors: a file named `-640w` was 760 px wide, and the hero's markup claimed 640w and 1240w.
- **`sizes` from measured display widths,** read at 412, 600, 768, 1024, 1350 and 1600 px, written into the page or the generator (`(max-width: 900px) 40vw, (max-width: 1300px) 20vw, 240px`). The build keeps a written `sizes`. Eagerly loaded images need one: falling back to the width attribute made the browser fetch 760 px files for 240 px slots. `sizes="auto"` works only with `loading="lazy"`, and needs a real fallback after it for browsers without it.
- **Shared helpers know the context.** An illustration helper shown at 150 px on normal pages and 180 px in hub headers takes the maximum as a parameter; the phone size differs too (90 px against 110 px).
- **Check by calculation, not by the browser you're using.** A browser reuses a larger version it already has cached, so "what loaded" reflects your history. In the page, evaluate each image's `sizes` with `matchMedia`, pick the smallest candidate at least slot × density, read that file's real width and bytes, and add up the waste above 4 KB per image, for both profiles. Home page: 287 KB → 0 on desktop, about 300 KB → 0 on phones.
- Cost: about 1,500 small extra files; static assets on Workers are free (limit 20,000 files per Worker).

## Forced layouts ("Forced reflow")

- Startup code that changes styles and then measures (`getBoundingClientRect`, `offsetWidth`) makes the browser lay the page out again on the spot. Do the first measurement in `requestAnimationFrame`.
- Measure sizes that rarely change (carousel card width) with a `ResizeObserver`, never per animation frame.
- In a loop, read every element's position first, then change classes; alternating read and write forces a layout per element.
- Restart a CSS animation with two nested `requestAnimationFrame` calls instead of `void el.offsetWidth`.

## Layout storms (pages that change all the time)

Trace "Layout" and "UpdateLayoutTree" with stack traces and invalidation tracking, and look who asks. One game board spent 490 ms of layout in six seconds; these brought it to 46:

- **Writing the same text again lays out the page.** A clock that sets `textContent` four times a second, mostly to the same value: compare first. Numbers that count up need 20 steps a second, not 60.
- **Give the layer where things fly its own box:** `contain: size layout style` on an absolutely placed layer keeps every new sparkle from laying out the board under it.
- **A `ResizeObserver` that calls a big `layout()` wakes itself.** Note what `layout()` goes by (sizes, classes), and return when nothing of it differs.
- **`body:has(dialog[open]) …`** makes the browser look at the whole page again on every change anywhere. Set a class from a small observer instead.
- Hidden parts aren't rebuilt.

## Measure

1. PageSpeed Insights (mobile) for the home page and one deep page, **before** the change. Note LCP, TBT, CLS, INP and the score.
2. Make one change.
3. Measure again (PSI varies run to run: take two or three runs). Report the numbers before and after in plain words.
4. Check the real thing on a phone or a throttled profile.

## Server and bundle

- Budgets: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, Lighthouse performance ≥ 90 and accessibility ≥ 95 on a production build.
- Hydration is the usual mobile TBT cost (250 to 350 KB of script dominated it). Keep validation libraries (zod and friends) out of client bundles: one in the shell added about 32 KB gzip to every route. A test can walk the shell's client imports to stop it coming back.
- Link prefetch renders the target page on the server. Turn it off globally unless measured safe.
- Cache the router's follow-up navigation fetches (RSC), not only full documents: clicks between public pages went from 0.4 to 1.8 s down to about 0.1 s on a hit.
- Batch requests (for example 50 items per call) instead of one per item; per-item fetches make a waterfall.
- Database: log rows read per query and check the plan. Index-backed rewrites cut average rows read from about 2,700 to 530. A `COUNT` reads every matching row; precompute counts shown on hub pages.
- Polling stops when the tab is hidden, and polled endpoints are edge-cached for signed-out visitors.
- Page-level stale-while-revalidate can cost more CPU than a plain miss (every stale hit renders in the background). Use it for upstream data, not whole pages.
- A loading boundary can add 300 ms or more before content appears. Use one only where data is really slow.
- Text in images (documents, screenshots): render from the vector source at about twice the displayed width, WebP quality 86 to 90 with `-define webp:use-sharp-yuv=true`; quality 80 scaled from an already lossy copy read as "low resolution" (`landing-pages`).
- After re-rendering source images, regenerate every size variant in the same step: hub pages kept showing the old small `-200w` variants with old names and no photos.
- Item icons: a 128px WebP was about 5 KB against 32 KB as PNG. Generate size variants by script and fail CI when one is missing or stale.
- Move page stylesheets to their routes (16 of 39 sheets once loaded on every route); compare computed styles before and after.

## Checklist for adding a heavy section

- [ ] Static preview in the server HTML; the heavy code is a separate chunk.
- [ ] Starts only when visible or engaged-and-near; latches.
- [ ] Pauses off screen and when the tab is hidden.
- [ ] No effect on LCP element and no layout shift when it swaps in.
- [ ] Accessible: canvas has a label or is `aria-hidden` with a text alternative; controls are buttons.
- [ ] PageSpeed mobile measured before and after.

## Traps

- An IntersectionObserver with a big `rootMargin` makes sections below the fold count as visible during first paint. Use margin 0 for "visible", a larger margin only after engagement.
- Waiting on `scroll` as the engagement signal starts everything at load in some browsers.
- `next/dynamic` with `ssr: false` still downloads the chunk early if it is rendered immediately; gate the render, not only the import.
- The PageSpeed API without a key has a small shared daily quota (it answered 429 after a few runs); an agent's own Lighthouse runs may be blocked by its permissions. Then ask the owner to run pagespeed.web.dev and send screenshots, and use the calculation above for images.
- Lighthouse in a busy dev machine lies; use PSI or a clean profile. Locally, a server that doesn't compress HTML reads heavier than production.
- The LCP element can be a decorative image or a tiled background instead of the title. Check which element it is, not only the time.
- Never claim a speed-up from reading code. Three runs, median and range, before and after.
- Preload every weight of the text font that shows above the fold, not just the heading weight: the 400 and 700 weights arriving late moved guide text by 26 px on phones (CLS 0.12). Three preloads cost about 100 ms LCP and took CLS to 0.

## Files

| File | Use |
| --- | --- |
| `references/use-warm.md` | A React hook that implements visible-or-engaged-and-near loading, with usage |
