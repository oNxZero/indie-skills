---
name: webgl-scenes
description: Build and ship a site whose main experience is a WebGL or three.js scene (a scroll journey, 3D product shots, animated forms) without losing speed, accessibility or honesty about what was checked. Covers a static site where the scene is the only heavy part, fallbacks for no WebGL and reduced motion that open on the asked page, DOM and 3D handoffs that match pixel for pixel, QA hooks to slow, hold and fake every moment, frame sheets labelled in milliseconds, what a machine without a GPU can and cannot judge, and the design-iteration rules that stopped endless rejected versions. Use when adding or changing a 3D scene, an animated transition, a canvas-to-DOM handoff, or when the owner says an animation looks wrong.
---

# WebGL scenes

**Rule:** the scene is decoration around content that works without it. Every page is real HTML first; the scene is layered on and can be skipped.

## Architecture

- Prebuilt static pages (Astro or similar) served as static assets: no server render, no per-visit cost. A Worker runs only for the API and a few special paths (`cloudflare-cost-and-bots`).
- One scene engine, one clock. Each place in the journey is a module with `init`, `update(progress)`, `dispose`. Scroll and keys drive one progress value; everything else reads it.
- Build a place's geometry only when it would be on screen (margin 0) until the visitor's first input, then with a look-ahead margin; free GPU memory when the engine switches itself off.
- Measure frame time for the first second and pick a quality tier (strong, phone, weak). The software renderer gets its own reduced path, never the full scene at a crawl.
- Bundle the heavy parts (three.js, models) behind a dynamic import that starts on engagement or visibility (`web-performance`).

## Fallbacks are designed pages

- **No WebGL, no JS or reduced motion:** a plain page with real stills of the scene. A direct link to a view (`/contact`, `/projects/x`) must open on that view, not the hero with the view 3,000 px down.
- Render the stills with the same scene at full quality; a still rendered in the weak software mode looked like grey noise.
- Any key or pointer press skips an intro or transition to its end state. A safety timeout ends it too.
- Pages a visitor sees during a transition (heading, form) stay hidden until the scene hands over, then arrive in a short stagger. A heading that shows the whole time over a moving scene looked broken.

## DOM and 3D handoffs

- To turn a DOM card into 3D paper: draw the card into a canvas texture from what is on screen, place the mesh over the card's exact rectangle, light it relative to that spot and undo the frame's colour grade so the first 3D frame matches. Only then hide the DOM card. The reverse for landing.
- Re-measure the rectangle every frame while the camera settles; it was 3 px off on phones otherwise.
- Read the canvas back as raw RGBA bytes and upload those. Uploading the canvas element directly once showed orange as blue for a frame on a real GPU (channel order). A check samples the colour across the swap and fails if it turns blue.
- Let the cause make sense: a sent letter folds, flies into the envelope and is accepted or burns and re-forms because of the real server answer. Animations that only decorate don't make sense to people.

## QA hooks (QA build only)

- Query switches for every moment: fake success and fake failure with a reason code, slow motion (`speed=8`), hold a frame, force full quality.
- `window.__state` style read-outs the checks wait on, never fixed sleeps.
- Frame sheets: step the clock by hand, capture a grid of stills labelled with milliseconds and the beat name, desktop and phone. Stills, not videos.
- Checks assert the order of beats, the end state, that a key skips, focus lands where it should, and that the 404, plain and reduced-motion paths work.

## What a machine without a GPU can't judge

Software WebGL is slow, low resolution and has no bloom. Judge layout, order, timing and handoff positions there. It is still a good worst case for speed: compare old and new on the same quiet machine and fix what is slow there (`browser-games`, `scripts/frame-audit.mjs`). Do not judge feel, final smoothness, glow, colour or "does it look good"; say so in the report and ask the owner to look on a real screen. Real-visitor numbers (LCP, INP) come from field data, not this machine.

## Deploys and docs

- The build writes the commit SHA into every page (`<meta name="version">`) or `/version.txt`; after a deploy, poll the live site until it matches, then check the main pages and a 404 (`ship-discipline`). The deploy tool's success message is not proof.
- When a feature is removed (a video route, a media Worker), remove it from README and runbook in the same commit. An audit found three docs still describing removed code.

## Design iteration with an owner

- Show stills of every state before shipping a new direction. Write down what was rejected and why (`agent-workflow`).
- After two or three rejected versions in a row, stop inventing: render the past versions side by side from git history and let the owner pick one, then improve that.
- Look at every still a subagent made before sending it. Pixelated, empty or broken frames sent as "done" cost more trust than a delay.
- "Flat", "AI-looking" and "boring" usually mean: no real light, no depth, generic boxes, motion without a reason. Fix the reason, not the polish.

## Cost and crawlers

- Static assets cost nothing per visit. Keep it that way: anything new that would run the Worker for every visitor needs a cache plan first.
- `robots.txt` disallows `/api/` and `/*?` when the site has no pages of its own that use query strings (QA switches and tracking tags only make copies).
