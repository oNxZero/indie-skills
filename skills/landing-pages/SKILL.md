---
name: landing-pages
description: Build or redesign a product's home or landing page so it looks crafted and makes people start. Covers working locally until the owner says ship, showing the real product (real renders, the visitor's own input on it) instead of drawn mockups, sharp images on every screen, a full first screen, one authored scene per section instead of motion everywhere, what Duolingo-style animation really is, price and FAQ sections, copying a famous site's structure without its art, and when a landing page is not the problem. Use for any home page, landing page, hero, pricing section or "make it look like X" request.
---

# Landing pages

**Goal:** a visitor understands in five seconds what they get, sees it working with their own input, and starts. The page proves; it doesn't claim.

## Work locally, ship on "ship"

- Design work stays on a local branch and a local preview until the owner explicitly says ship, live or merge. "Finish it", "do the rest" and "go" mean finish locally.
- Give the owner a URL they can open (local dev server) and say exactly which version it is. Keep earlier versions reachable (a branch, a commit, or a drafts folder marked `noindex` that never ships).
- After two or three rejected versions, stop inventing: show earlier versions side by side and let the owner pick (`agent-workflow`).

## Show the real product

- **Real renders, never drawn mockups.** HTML boxes pretending to be a document, an editor or a dashboard look low effort at first sight. Render the real thing with the real engine (the same code that makes the PDF) and use the picture.
- **Put the visitor's input on it.** A name field in the hero whose text appears live on a real rendered document, in the template's font, at the exact spot, then carries into the editor (`references/live-text-overlay.md`).
- **Sample data stays fictional:** invented names and companies, no real institutions (`privacy-legal`). A screenshot that shows a real university or a real person's name is a bug, even on the live site.
- **Proof over adjectives.** A real screenshot, the real PDF to open, the real price. No made-up user counts, ratings or "3x more interviews".

## Sharp on every screen

- Measure before blaming the screen: in the browser, read each image's displayed width, `naturalWidth`, `currentSrc` and `devicePixelRatio`. One "low resolution" complaint had two causes: documents shown 420 to 450 px wide (text 3 to 4 px tall), and pictures saved at WebP quality 80 after being scaled down from an already lossy copy.
- Render at about twice the largest displayed width (a page shown at 620 CSS px: 1,800 px for 2x screens and 900 px for 1x), straight from the vector source (PDF at 240 to 300 dpi), never re-encoded from a lossy copy.
- WebP for text and thin lines: quality 86 to 90, `-define webp:use-sharp-yuv=true` (chroma subsampling smears coloured text), Lanczos resize. Serve with `srcset` and a `sizes` that matches the real layout.
- Make the important picture big. Text that is legible reads as sharp; a document shown at 450 px wide never will. Crop to the top of a page rather than shrink the whole page.

## Layout

- **The first screen is the hero, all of it.** A hero that ends at 724 px on a 900 px screen, with the next section peeking in, reads as half a page. Use `min-height: calc(100svh - header)` with the content centred, and test at 1440x900, 1920x1080, 390x844 and 320x568.
- One message, one field or button, one picture. The owner's own headline beats any agent-written one.
- Brand parts stay (the mascot, the playful cards). Removing them to look "cleaner" makes the page generic.
- Centre a section's heading and content when the section has no side picture (an FAQ list left-aligned under a centred page looks off).

## Motion: one authored scene per section

- **What Duolingo actually does:** each section has one illustrated scene made by an animator (Lottie or Rive vector files, rigged characters), that plays a short story beat once when scrolled into view, then a tiny idle loop (head about 1 degree, a few keys over about 4 s). Text never animates. Nothing else moves.
- **Swapping still pictures is not animation.** A mascot switching between two poses, cards popping in, floating props and section fade-ins read as decoration or as a glitch. Procedural bends of raster mascot art look broken.
- **The agent does not draw or generate the art.** Build the plumbing: page slots, a player that starts on view and pauses off screen, a manifest, and a written brief with formats and storyboards for the animator. Ship when real files arrive.
- What an agent can animate well: real product pictures and UI (pages flying into a stack, a field typing into a real render, a score counting up because something was fixed). Scrub it with scroll when it tells a sequence, so it feels like a video the visitor controls; play it once otherwise; always a still end state for reduced motion.
- Check every animation frame by frame (pause the Web Animations at set times and screenshot) for clipping, uneven pages and ghosts before showing it. A browser pane that is hidden reports a 0 px viewport and unfinished animations: verify with script, not a screenshot.

## Copying a famous site

- Copy the structure, rhythm and patterns (hero layout, section order, button style, amount of text), never the art, mascot, wording, logo or exact colours: that is a copyright and trademark problem, and the owner's brand disappears.
- Duolingo's page works because of its authored animation. A copy of its structure with still pictures looks like neither brand.

## Prices and FAQ on a landing page

- Prices come from the config, with the sale stated once in one line and the tax note your country asks for. Plans framed by situation (try it, while you apply, pay once) beat three near-identical cards.
- FAQ as `<details>` rows with a plus that turns into a cross, answering the real objections (cancelling, where the data lives, who pays, a human to ask). No `FAQPage` markup (`small-site-seo`).

## When the landing page isn't the problem

Measure before redesigning. A few dozen real visits a day and a place on page five of the search results mean almost nobody sees the page, and then a perfect page converts nobody. Say so, and put the work where the visitors are missing (`small-site-seo`). Change the landing page when the funnel shows people arrive and leave.

## Checklist before showing the owner

- [ ] Local URL given; nothing pushed.
- [ ] Opened at 1440, 390 and 320 px: no sideways scroll, hero fills the first screen, pictures sharp at DPR 1 and 2.
- [ ] Every animation checked frame by frame and with reduced motion.
- [ ] Copy scanned for AI-slop tells (`ui-quality`) and said once.
- [ ] Prices and claims checked against the config and the product.
- [ ] What is weak or unverified, said plainly.

## Files

| File | Use |
| --- | --- |
| `references/live-text-overlay.md` | Typing the visitor's text onto a real rendered document at the exact spot, in the template's font |
