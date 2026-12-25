---
name: ui-quality
description: Make every screen look intentional on desktop and phone. Covers one token-based design system, tools on one site that work alike and each finish the job, a 12px text floor, one form field component, a house style to start from (no side stripes, grow-only hover, no nested cards, no SaaS gradients or glass), designing phones instead of stacking, the widths to check (1440, 390, 320), every data view's empty, loading, error, stale and unavailable states, a single API response helper, keyboard and heading rules, copy voice, CSS traps that only show in production, and visual QA by looking rather than by passing tests, plus what looks AI-made and the UX laws and micro-interactions worth using. Use for any page, component, layout, style or copy change, a design review, or before calling a UI change done.
---

# UI quality

**Rule:** looking beats passing tests. Passing specs, zero overflow and a good Lighthouse score do not prove the design is good. Open it, compare it with the reference, at every width.

## One design system

- Colours, radii, spacing, type sizes and shadows come from tokens. No new hex literals, no one-off pixel sizes; spacing on a 4/8 scale.
- **12px floor** for all text, badges and key caps. A badge that doesn't fit at 12px gets a bigger box.
- Every form field from one component: fixed height (42px worked), label above, hint, one error line. 16px input font on phones so iOS doesn't zoom.
- Fix the owning rule; never add another global stylesheet "pass" on top.
- Record rejected directions in DESIGN.md "Don't" and never bring them back (`agent-workflow`).

## House style (defaults; the project's DESIGN.md wins)

- No coloured stripe on the side of anything. Status is an icon plus a titled notice, or a full tinted border; a selected row is a wash.
- Hover grows and holds. No tilt, no lift. Respect reduced motion everywhere.
- Never nest padded cards in padded cards, double a border on an input, or nest scroll regions.
- No generic SaaS gradients or glass. Use real imagery or masthead art; flat panels alone read as lifeless.
- Pills only for tabs, chips and small links.

- Every clickable thing (button, chip, card, tile, slider handle, menu item) has a hover and a pressed state in the project's one style. A control without them reads as broken next to its siblings: before shipping a control, hover and press it next to its neighbours.

## Editor controls

- Before designing a control, look at how the best competitor in the niche solves it, and copy the pattern before inventing one.
- Sliders say their value in units (10.7 pt, 130 %, 1.40), not "normal"; reset is a small icon button beside the slider. Generic `input` styles (padding, border, background) also hit `type=range` and draw a box around it: reset them for range inputs.
- A text box with formatting shows the formatting (bold as bold, lists as lists). Store the marks if the renderer needs them, but never make people read `**` or `- `. Text boxes grow with their text instead of scrolling.
- Short lists (hobbies, tags) get one input per entry with a "+", not one comma-separated field.
- Language pickers write each language in its own language and use SVG flags: emoji flags show as two letters on Windows.
- Colour pickers with parts (name, headings, bars, symbols, text): every part must reach every place it names in every template. Audit by rendering each part in its own pure test colour and looking at the result; without that audit, parts that nothing listens to go unnoticed. A part colour that lands on light paper and on dark panels needs a contrast guard per background.

## Phones are designed, not stacked

- Long groups fold behind a 44px disclosure that shows its count.
  - Fold only on phones without JS: a closed `<details>` in the HTML, and on wide screens `@supports selector(::details-content) { @media (min-width: …) { summary { display: none } ::details-content { content-visibility: visible; height: auto } } }`. Browsers without the pseudo-element keep the disclosure, so nothing is ever hidden for good, and crawlers get the full list.
  - List rows on phones use a short name, not the page's long H1: hub rows went from 92 px (three-line titles) to 53 px.
- Comparison tables become two-line rows under about 700px. Toolbars drop their box.
- Tap targets 44×44. Don't pin bars to the screen foot: one covered controls at 320px.
- Check at 1440, 390 and 320 (overflow). Add 1920, 768 and 375 for layout-heavy pages.
- A panel that changes what the page looks like (colours, fonts) must not cover the page on a phone: make it a bottom drawer with a compact height (one scrollable row of choices) and an expanded one, a grab handle, drag down to close, and scroll the changed part into view above it.
- Hover effects on touch: a tap synthesises `mouseenter`/`mouseleave`, so a hover-only highlight vanishes right after the tap. Use `onPointerEnter`/`onPointerLeave` and act only when `pointerType === "mouse"`; set the state on tap separately.

## States

- Every data view designs empty, loading, error, stale and unavailable. Skeletons where something loads; never a 0 standing in for a loading value.
- An empty feature says what it will hold and how to take part, instead of showing empty controls.
- **One helper reads every API response:** check status and content type before parsing JSON, show the server's own sentence when it has one, map 429, 502 to 504 and network failures to plain text. Otherwise users read `Unexpected token '<'` after an edge 429 with an HTML body.
- First HTML carries real text. A page that streams only a skeleton shows crawlers nothing; legal pages once lost their text that way.
- "Since 12 Mar" needs the year once the range starts in an earlier year.
- Keep typed input while a slow first load runs. Return focus to the element just edited after an action.

## Keyboard and semantics

- Menus close on Escape and return focus to their button; drawers trap focus; dialogs return focus. One shared dialog component.
- One `h1`, no skipped levels; a section without a visible title gets a screen-reader-only heading. A link's or button's accessible name contains its visible text: a "1W" button labelled "1 week" fails axe (`label-content-name-mismatch`). Put the long form in `title`, or start the label with the visible text.
- Never convey meaning by colour alone (profit, loss, stale, outlier get words too).

## Tools that belong together

A site's tools are one product, not a drawer of gadgets.

- **Each tool finishes the job.** A "cover letter from a job ad" tool gives a finished cover letter in the editor, not snippets to paste in yourself. If the result is a document, the tool's last step is that document, ready to edit and download.
- **One way to work across tools:** the same input pattern, the same buttons in the same places, the same result view and the same next step ("open in the editor"). A person who used one tool knows the next.
- **Tools hand data on.** What someone typed in one tool (a job ad, their CV) is there in the next without pasting it again.
- Before building a new tool, list the existing ones side by side (input, output, next step) and match them; when they disagree, fix the old ones in the same plan.
- **One result component.** Every tool ends in the same panel: a heading that says what is done, the questions only the person can answer, then the next step (primary first). Toasts are not results; a download that ends in a toast leaves people wondering what to do with the file.
- **One offer at a time.** Two stacked "do this now?" panels pushed a phone's real controls off the screen.
- **Ask, never leave gaps.** A generated document has no `[placeholders]`. What only the person knows (salary, start date, why this job) is a short question in the result panel and goes in as a finished sentence when answered.
- **Land on the result.** After a tool runs, open the step that shows the result (URL `?tab=…&step=…`), not the input form the person just filled.
- **Hand-offs between pages:** one `sessionStorage` entry; the receiver asks before it replaces anything already there (a photo, a letter). List the keys in the privacy page in the same PR.
  - Peek, don't take: delete the entry only once it is applied or declined. Apply it only when the page has settled (account copy loaded, start screen and upload closed, no sync question). Reading and deleting on mount lost the letter: a first-time visitor picked an option on the start screen, the editor reset its data, and the hand-off was already gone.
  - If the target step isn't on screen after the start screen, go there; a waiting hand-off nobody sees is lost too.
  - Don't write into a document server-side from another page while the editor may hold a local copy of it: that raised the "which copy" question and could overwrite the change. Hand it to the editor instead.
- **Tools inside the account run there.** Linking a signed-in person out to the public tool page and back feels like two products; mount the same component in the account view.

## Looks AI-made

The stock landing template reads as machine-made at once:

- A huge headline with one accent-coloured word, a row of green-check feature bullets, fake chat bubbles or cards floating around a mascot, a centred sign-up card, small print under every button.
- Filler hints that explain what nobody asked ("Your name stays on this device", "Only for you"). Say it once in the legal or help page.
- Every surface the same rounded card with the same shadow: no hierarchy. Let real content lead (game covers, live open tables, real numbers) and vary sizes (one big feature, the rest smaller).
- Made-up badges ("Popular right now") not backed by data, and counts that disagree with what is shown ("20 games" above four tiles).
- Fix: fewer, bolder elements; copy in the site's own voice; every claim backed by live data; the site's own art kept.

More tells, remove on sight:

- Arrows on every button, little dots (`·`) between words, label pills or "eyebrows" above headings, pills above the headline.
- One italic or serif word in the headline, Instrument Serif and its look-alikes, sparkle icons, a pulsing green "live" dot.
- Blurry glows or gradient blobs behind the hero, dithering and noise textures, cream used as a default rather than a brand choice.
- Three icon cards in a row, everything in one card, coloured left borders, numbered sections (01, 02, 03).
- Every section fading or sliding in on scroll; it delays reading and looks like a template.
- Copy: the words "quiet", "real", "seamless", "effortless"; two-word sentences for drama; made-up stats ("10,000 users", "3x more interviews"); headings that end in a full stop; "Label. sentence" feature lists.

The counter-lesson matters as much: an "anti-AI" pass that removed the mascot, the playful cards and the step row makes a site blander. Judge a change by "is this clearly better than what is there?", not "does it remove a tell?". Keep the brand's playful parts; replace generic parts with real proof (the real product, real renders, real numbers).

Pattern names and laws people quote (Fitts, Hick, Doherty, peak-end, goal gradient, and the micro-interactions list): `references/ux-laws.md` and `references/micro-interactions.md`.


## Sibling features must match

- When one feature has a picker, panel or flow, its siblings get the same component, not a look-alike. A picker with its own backgrounds, hints and width next to the shared one looks like a mistake.
- Before adding anything to a shared component's variant, put the two side by side in screenshots at the same size.
- The default option is first and named "Standard"; option labels are names only, no "goes well with ..." annotations.

- **Hover must not change text height.** A hint line that switches between one and two lines on hover moves everything below it. Give such lines a fixed height (`height: 2.6em; line-clamp: 2`).
- **Never ellipsis a number.** "134.5..." for a balance read as a bug. Show the meaningful amount ("+2,000") or let the box grow.
- **Fixed bars over a canvas or map** are measured, not eyeballed: print each box's right edge at 360 and 390 px in the fullest state (most counters, most lives). A timer was cut off only in levels with a fourth counter.
- **A label from code is not a label.** A leaderboard that says "World 1" for what the game calls by a name confuses people. Use the name people see in the product.
- **Panels and chats start closed** unless the page is about them; people open them.
- **Chip and preset rows with `nowrap`** overflow phones on both sides when centred; let them wrap.
- **Bottom sheets** need a z-index above every in-page panel they can open over; test each sheet over each panel on a phone.

## Copy

- Plain, confident, no slogans inside tools. Headings name the task. One number format across the product.
- Results before accounting detail. Notifications: the headline is the message; the body doesn't repeat it.
- Sign-in returns the user to the page they came from.
- Say a thing once, where it is the topic. The same price line in every guide reads as filler; prices belong on the price page, the terms and paid tool pages, and one short closing box is enough elsewhere. Before shipping copy, scan the built pages for sentences that repeat across many pages.
- A whole sentence of explanation under a button is almost always filler: cut it to the one word a player needs ("Practice chips", not a paragraph about free chips and limits).
- Scan copy for machine patterns before the owner sees it: "not X, but Y" contrasts, triples ("no saving, no reloading, no guessing"), stock headlines ("More than a CV", "the heart of it"), catchy bold labels with a colon at the start of every list item, and filler words. Term labels ("Subject:", "Closing:") are fine.

## CSS traps that only show in production

- Production minifiers can rewrite `@property` initial values (`0%` to `0`) and break them. Check the production build.
- Route-scoped stylesheets load after global ones: a rule that worked only by losing to a later global rule changes when moved. Delete dead declarations; compare computed styles before and after a CSS move.
- A decorative `filter` on an image enlarged its painted area and a tiled page background counted as one big paint; both stole LCP from the title. Check which element is LCP, not only the time.
- `backdrop-filter` in a sticky header flickered during theme transitions.
- Draw framed panels with `border-image` on the panel; extra positioned pseudo-element layers broke sticky panels.
- A class list holding the string `undefined` means a missing style; lint for it.

## Details that look broken

Several of these are about German text and number formats; the same traps exist in other languages with long words or a decimal comma.


- **Prices break between amount and currency** ("12,90 / €"). Use a non-breaking space in every price, in copy and in config labels (`\u00a0`).
- **Automatic hyphenation in headings** splits words badly ("Eigen-bemühungen: Vor-lage"). Headings use `hyphens: manual` with `overflow-wrap: break-word`; body text may hyphenate. `overflow-wrap: anywhere` on links splits words mid-syllable ("Initiativbewerbun-g").
- **Copy that names the layout** ("Type on the left, done on the right") is wrong on phones where things stack. Give it a phone version (two spans shown by breakpoint) or neutral wording.
- **Dates typed the local way.** Native date inputs show `mm/dd/yyyy` in English browsers. A text field that inserts the dots while typing (`27062003` to `27.06.2003`, `1.1.2000` to `01.01.2000`), keeps free text ("since 2020", "today") untouched, plus a calendar button that calls `showPicker()` on a hidden native date input. Month fields add the slash only after a real month (a bare year stays). Store ISO, show local.
- **Decorative images show their alt text while loading** (a "weird placeholder" on refresh). Decorative images get `alt=""`, a paper-coloured background and `color: transparent`.
- **Dialogs inside an element with a CSS transform** (slide-in animations) are trapped in it: cut off, only that card dimmed, no way to scroll. Render dialogs into `body`.
- **A dialog that focuses its first link** lights a focus ring on open. Focus the dialog itself (`tabindex="-1"`) unless a control asks with `autofocus`.
- **Class names starting with `ad-`** get hidden by ad blockers (EasyList); a whole admin page rendered blank. Use another prefix.
- **Boxes that are the page wrapper** touch the screen edges on phones when the wrapper is full width. Give such cards their own width (`min(content, 100% - 32px)`).
- **Toolbars with `white-space: nowrap`** grow past their pane; use container queries to tighten them and short labels ("Arimo", not "Arimo (like Arial)").
- **Grid tabs with equal columns** clip the longest label at 320 px; size columns by label length.
- **Consent and legal links** inherit default blue inside custom components; style them with the brand link colour.
- **Tabular figures that spread apart.** Some brand fonts' tabular figures turn "4,90 €" into "4 , 9 0 €" and "17,2 MB" into "17 , 2 MB". Check rendered numbers; use proportional figures for amounts and decimals and right-align instead.
- **A grid column of `1fr` is `minmax(auto, 1fr)`:** a long email address or table pushed a phone page 23 px wide. Use `minmax(0, 1fr)` for every track that holds text or tables.
- **A later rule silently beats an earlier media query.** A phone layout written in a `@media` block above a desktop rule of the same selector never applied. Keep media queries after the base rules, and re-run the layout audit after reordering CSS.
- **A view name used as a class** (`<main class="ops-users">` next to the `.ops-users` grid) gave the page the grid's layout. Prefix state and view classes (`view-users`).
- **Raw machine values in admin tools:** English status words (`paid`, `revoked`), internal ids (`pass-30`), user-agent strings, and a "verified" tag on every row so the exceptions disappear. Translate statuses, name plans, turn user agents into "Firefox on Linux", tag only exceptions, mark test-mode rows.
- **"Coming soon" cards** for features that don't exist look unfinished once money is taken; remove them before launch.

- Long German compounds overflow small phones: `white-space: nowrap` on title parts, a grid column of `1fr` (its minimum is the longest word; use `minmax(0, 1fr)`), and text that overflows without moving any box. Find them by checking every page at 320 and 390 for `scrollWidth > clientWidth` on elements, then allow wrapping with `hyphens: auto` on `lang="de"` pages.
- A rating widget in brand green reads as "we have 5 stars". With no reviews yet, show it grey with the platform name and colour it on hover. Animate the way back too: give each item its delay through a CSS variable that is set in reverse order for the resting state.
- A free plan card with three lines makes the paid cards look like the only option, and a long free card makes the middle plan look poor. List what is really free (from the config), and start each paid card with "everything from the plan before".
- Disabled buttons made with `opacity` let labels behind them show through on small screens. Give the disabled state a solid muted background and text colour with `opacity: 1`.

## Generated documents (PDF)

- German letters (DIN 5008 Form B) for window envelopes: return line and address 20 mm from the left, inside 45 to 90 mm from the top, 85 mm wide. Measure with `pdftotext -bbox-layout` and keep a test that renders every template's letter and asserts the box. A tall header gets a compact letter version in the same style; a template whose look is a full-height sidebar keeps its layout, so the letter still matches the CV.
- react-pdf draws a `\n` inside a Text in its default Helvetica, so a PDF that wraps long e-mails or addresses with newlines embeds a font you did not choose. Render each part as its own Text and check `pdffonts` on every template.
- A server that renders documents runs in UTC: a letter made at 00:30 German time carried yesterday's date. Format "today" with `timeZone: "Europe/Berlin"` on the server and the person's own zone in the browser.
- Every sample letter in every template on one page: render all of them in one script after any template change (thousands take a few minutes) and count pages; a single tall header can push dozens of them to page two.

## Layout audit script

`scripts/layout-audit.mjs` loads every page at 320, 375, 768 and 1280 px (signed out and, with a session cookie, signed in) and reports: sideways scroll, elements off-screen, text wider than its box, text outside its card, ellipsis, text under 11.5 px, broken images, images without reserved size, tap targets under 24 px on phones, console errors and failed requests. It writes `report.json` and full-page screenshots for a chosen list. Run it against a local build, then against the live site before launch. It finds what eyes miss, but it doesn't judge design: still look at the screenshots, cropped into phone-sized tiles.

## Visual QA loop

1. Capture the page at each width with a script that writes to a git-ignored folder and reports horizontal overflow and console errors.
2. Compare each capture side by side with its reference. Promote a new reference only after the owner accepts it.
3. Check every state, keyboard paths and reduced motion.
4. Fix, recapture, then report what you saw.
