---
name: small-site-seo
description: Grow search traffic for a small product site honestly. Covers the content bar (answer first, sourced facts, no shared AI skeleton), Google's spam policies (no date bumps, no bulk pages, no FAQ markup, no link deals), headings as real questions, passages and query fan-out for AI search, short URLs, internal and earned links, programmatic pages only where there is real content, noindex for thin or duplicate pages, hreflang and x-default for multi-language sites, a sitemap that matches what is indexable, robots.txt for action and duplicate URLs, comparison and alternatives pages that make only verifiable claims, structured data, and keeping user-generated content with crude names out of search. Use when adding pages for SEO, building a sitemap, adding languages, writing comparison or "switching from X" pages, indexing user content, or when pages are not ranking or show as duplicates in Search Console.
---

# SEO for small sites

**Goal:** every indexed page answers a real search with real content. Fewer good pages beat many thin ones; thin pages drag the whole site down.

## Programmatic pages

- One page per real thing (each feature, mod, product, public user item) **only if** it has content of its own: a written description, settings, screenshots, specifics. A name and a template sentence is thin.
- Pages without enough content: keep them reachable, mark `noindex, follow`, leave them out of the sitemap. Promote them when content is written.
- One source of truth (a data file) drives the page, the index page that lists them, and the sitemap, so they never disagree.
- Each page gets a unique title, description, canonical URL, OG image, breadcrumbs (JSON-LD `BreadcrumbList`), and internal links to its siblings and its index.

- Before calling a page type done, open page one for three of its queries and measure the top results: words in the main text, sections, examples, and what they know that you don't. Length is a symptom, not the target. Longer pages with neat structured fields still sit on page five when they say what everybody says; what ranks is knowledge the reader can't get elsewhere.
- Check duplication by measuring, not by feel: shared 6-word phrases between two pages of the same type. 10 to 15 % is a normal template; worry above 30 %.

## Content that earns trust (the bar for every guide and sample page)

- **Answer first.** The first paragraph answers the question in the title; context comes after.
- **At least one thing of your own per page:** a sourced fact, a decision table, a worked before/after, or something measured with your own tool. Every rule or number has an inline source or is labelled as a rule of thumb. No invented data, quotes, studies or stats.
- **Fetch every source before citing it.** Writers (human and agent) made legal errors from memory, such as claiming a parliament vote that was only a committee referral. Keep the sources per article in the repo (`docs/research/<slug>.md`).
- **No shared skeleton.** Intro, bold bullet list, long sample text, checklist, promo box, one-question FAQ on every page is what reads as AI-written. Vary the shape by what the page needs.
- **A real author.** Byline with the owner's real name (from the Impressum, with their OK), `Person` markup and an about section. Never invent a biography or a photo.
- **Show a batch to the owner before shipping a rewrite.** A pilot page first, then the rest.

## Stay inside Google's spam policies

Google's March 2024 update targets scaled low-value content, whoever or whatever wrote it, plus site reputation abuse and expired-domain abuse. Rankings won with tricks disappear in the next update.

- **No date bumps.** Change "updated on" only for a real edit of the content.
- **No pages in bulk on a new domain.** A few hundred pages in the first weeks of a fresh domain mostly sit at "crawled, not indexed". Improve existing pages until Search Console shows which types earn impressions.
- **No hidden text, no keyword-prefixed link lists.** Put the keyword once in the heading; the links show plain names. Search data for a hub's filter lives in a JSON script, not in hidden blocks.
- **No `FAQPage` markup.** Google shows FAQ rich results only for government and health sites since 2023; on other sites it only adds risk when the Q&As aren't visible. Use FAQs only where they add facts the page lacks, visibly.
- **No links for value.** No link swaps, paid links, guest posts written for links, or "we list you if you link us" deals. Paid placements carry `rel="sponsored"`.
- **Translations are written, not mass-generated.** A second language goes only to pages with demand (Search Console), written properly.

## Headings, URLs and passages

- **Headings are the questions people actually type or ask an AI** ("How long can a CV be?"), each followed by a self-contained answer paragraph that makes sense when quoted alone. AI answers and Google's passage ranking pull single passages, not whole pages.
- **Cover the sub-questions.** AI search splits one prompt into several searches (query fan-out); a page that answers the follow-ups (cost, duration, exceptions, an example) gets pulled for more of them.
- **Long questions in Search Console:** filter queries with the regex `^(\S+\s+){7,}\S+$` to see AI-mode-style prompts, and answer them in the page that fits, not in a new page.
- **Short, descriptive URLs** in the site's language: `/cv-templates/`, not `/blog/2026/12/10-tips-for-the-perfect-cv-2027`. No dates or years in the slug; a changed URL needs a 301.
- **Plain statements beat vague ones.** "<Product> exports the CV and the cover letter as one PDF" (subject, verb, object) is easy for search engines and AI to extract; "everything you need, in one place" is not.

## Links

- **Internal links both ways.** Each guide links the tool or page that does its job, and that page links back to its guides. Fix orphans (pages with no internal links in).
- **Outbound links to the real sources** (laws, agencies, studies) are fine and support trust; link the primary source, not a blog that quotes it.
- **Earned links only.** Niche directories in the industry, associations, local partners, people who already use the product. Vet each directory (real visitors, editorial check, not a link farm) and ask the owner first; some owners don't want to be listed.
- **Cold e-mail for links or outreach is illegal in Germany**, B2B included (§ 7 Abs. 2 UWG). Contact only people who asked or wrote first (`privacy-legal`).
- More on each term people use (entity stacking, citation seeds, listicles, press releases): `references/seo-terms.md`.

## Content hubs (guides, articles)

- Sort the hub by what the reader is doing (writing, preparing, after), each section with a heading and a one-line lead, jump links at the top, and a short numbered "start here" path for first-timers. A flat list sorted by publish order stops working at about twenty articles.
- The category is a required, build-checked field in each article's front matter, defined once with the hub's sections, so no article can end up outside a section. Show it in the visible breadcrumbs and the `BreadcrumbList`.
- Related links fill up from the same category first; filled by publish order, an interview article suggested a Word template.
- Each article links the tool that does its job, right after the answer paragraph, not only in the closing box.
- Keep a written plan of the next article batches with the legal-weight topics marked, so they wait for the owner.

## Comparison and "alternatives" pages

- They work: people search "X alternative", "switching from X", "best client for Y".
- **Only verifiable claims.** Say what your product does; describe competitors only with facts a reader can check, or not at all. No invented benchmarks, no "they spy on you", no logos or trademarks used as if endorsed.
- Frame it as "what changes when you switch": how to move settings, what is the same, what is different.
- If the brand rules say not to name competitors on the main pages, keep names to the dedicated page and its title.

## Multi-language

- Every indexable page emits `<link rel="alternate" hreflang="xx">` for every language plus `x-default`, using the page's **real** path in each language. Emit them once (in the page head component, not also in the document).
- Leave hreflang out on noindex pages.
- The sitemap lists each URL with its `xhtml:link` alternates and `x-default`.
- Detect the language from `Accept-Language` and redirect with `Vary: Accept-Language` and `Cache-Control: private, no-store` on the redirect, so a CDN never serves one visitor's language to another.

## robots.txt

- Disallow sign-in, account, admin, API, crash and auth paths.
- Disallow **action and duplicate URLs**: share, preview, download triggers, sort and filter switches, tracking params (`Disallow: /*?share=` and `/*&share=`).
- Never `Disallow` a page in robots.txt that you mark `noindex`: crawlers must be able to fetch it to see the noindex. A disallowed URL can still be indexed from links, without a snippet.
- Point to the sitemap.
- **A crawler obeys only the most specific group.** A `User-agent: Applebot` group with just `Disallow: /items/` dropped every general rule for Applebot. Repeat all general rules in each named group, and test the file with a parser per crawler.
- **Disallow filtered and sorted list URLs** that canonicalise to the plain list: crawlers walked every filter combination, each a costly render that never ranks. Keep lists that rank on their own (one per activity) crawlable.
- **SEO-tool crawlers send no visitors.** Backlink and keyword crawlers (DataForSeoBot, SERankingBacklinksBot, AhrefsBot, SemrushBot) can make up to a third of a small site's page CPU. Disallow them with the owner's OK; they stop once they have reread the file, usually within a day.
- **AI vendors run separate agents** for training, search and a user's own fetch. Decide each on its own; a user's fetch (ChatGPT-User, Claude-User) is a person asking about you, so leave it in.
- **Know who serves the file.** robots.txt came from the front Worker's static files, so a deploy of only the app Worker left the old one live. Fetch it after every change.
- A crawler that ignores robots.txt for a day gets a firewall rule by user agent (`cloudflare-cost-and-bots`).

## User-generated content

- Index only the types that make good landing pages.
- Keep crude, sexual or abusive names out of search: match whole words after splitting camelCase, so a harmless word that contains a crude one (`Cockpit`, `Scunthorpe`) passes, then `noindex` and drop from the sitemap. The page stays up for its owner.
- Moderation status matters: only approved, public items are indexable.

## Checklist for a new page type

- [ ] Real content per page, or noindex until there is.
- [ ] In the sitemap only when indexable; with hreflang alternates.
- [ ] Unique title and description per language.
- [ ] Linked from the nav or an index page and from related pages.
- [ ] Rendered at build time or edge-cached (see `cloudflare-vps-site`).
- [ ] CDN purge on deploy covers the new pages.
- [ ] After launch: Search Console coverage, then rankings after a few weeks.

## Traps

- **Submit the sitemap on day one.** Without it, Google knew only a handful of a new domain's pages a week after launch.
- **"Crawled, currently not indexed" on a new domain is a trust wait, not an error.** Before changing anything, check what the edge answered the real crawler (analytics grouped by user agent and status: all 200) and that the page has no noindex. Then improve the pages and start a new validation.
- **An agent's web search tool is not Google.** A brand search there can return nothing while Search Console already lists impressions; check rankings in Search Console or a browser in the target country.
- **A new domain sits at position 40 to 50 for months.** Thousands of impressions with hardly a click are a trust and links problem, not a landing-page one. Say so plainly, and don't promise traffic from a redesign.
- **Cloudflare "unique visitors" are mostly bots and your own checks.** Count real visits from your own funnel table, and exclude your own live checks with a flag (`data-truth`).
- **Speed is a small ranking signal.** A 100 PageSpeed score helps visitors stay; content and links decide the ranking, and Google uses field data the site only gets with traffic.
- hreflang in two places doubles every tag.
- A redirect without `Vary` can get cached by the CDN for everyone.
- Sitemap entries that are noindex or redirect waste crawl budget and trigger warnings.
- `?preview=` style URLs that render the same page become duplicates unless disallowed or canonicalized.
- **Deleted pages:** redirect them to their parent with a 308 instead of letting them 404. Dead URLs stay in search results for months.
- **Retired pages that are still embedded:** when an old page now lives on only as an iframe inside another page, a server redirect would break the iframe too. Redirect top-level visits in JS (`if (window.top === window) location.replace(target)`), point canonical and `og:url` at the new home, add `noindex`, and remove the page from the sitemap and `llms.txt`.
- **Every indexable page names its canonical,** and query variants are `noindex` or canonicalized, or Search Console reports duplicates.
- **Real text in the first HTML.** A page that streams only a skeleton (a route loading boundary) shows crawlers nothing; legal and contact pages once lost their text this way.
- **Bot settings can block search engines.** A "block AI training" setting answered 403 to verified Googlebot and Bingbot and the sitemap read failed. After any bot or firewall change, check the security events for verified crawlers.
- **Thin pages:** state the quality bar in code (for example minimum written content) and noindex below it.
- **Serve robots.txt as a static file** so crawler checks cost nothing.
