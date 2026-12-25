# SEO terms from courses and social media, sorted by worth

Owners pick up lists of SEO terms from short videos. This file says what each one means, whether it is worth doing for a small product site, and how to do it inside Google's spam policies. Do the first table, be careful with the second, skip the third.

## Worth doing

| Term | What it is | How to do it |
| --- | --- | --- |
| Search intent | What the searcher wants to do: learn, compare, make something, buy | One page per intent. A "CV template" search wants to make a CV now: the page shows templates and opens the editor, not a 2,000-word essay. |
| Keyword optimization | Using the words people search for | The main query once in the title, H1 and first paragraph, in natural language. Never repeat it in link lists or hidden text. |
| Meta tags | Title, description, canonical, robots, Open Graph | Unique per page and language; title under about 60 characters with the query first; description says what the page gives. |
| Schema markup | JSON-LD that describes the page | `Organization`, `WebSite`, `BreadcrumbList`, `Article` with a real `Person` author, `Product`/`Offer` for prices. Only what is visible on the page. No `FAQPage` (rich results are limited to government and health sites since 2023). |
| Schema optimization | Filling the markup completely and correctly | Validate with Google's Rich Results Test; dates match the visible dates; prices match the config. |
| Internal linking | Links between your own pages | Guides link the tool that does their job and back; hubs link every child; no orphans. Descriptive anchor text, not "click here". |
| Core Web Vitals | LCP, INP, CLS measured from real visitors | `web-performance`. A small ranking factor; it matters more for keeping visitors. |
| Broken links | Links that 404 | A crawl script in CI or before each release; deleted pages get a 308 to their parent. |
| Indexing | Whether Google keeps the page | Sitemap submitted on day one, Search Console "Pages" report, noindex for thin pages. "Crawled, not indexed" on a new domain is a trust wait. |
| No false dates | Showing an updated date that isn't real | Change "updated" only for real edits; Google treats date bumps as manipulation. |
| Passage optimization | Google and AI answers rank single passages | Headings as real questions, each with a self-contained answer paragraph. |
| Query fan-out | AI search splits a prompt into several searches | Answer the follow-up questions (cost, duration, exceptions, example) on the same page. |
| Semantic triples | Facts written as subject, verb, object | "The pass costs 9 euros for 30 days." Easy to extract and to cite. |
| Semantic content network | Topic clusters: a hub and its child pages, linked both ways | Hubs sorted by task (`SKILL.md`, content hubs). |
| OBLs (outbound links) | Links from your page to others | Link primary sources (laws, agencies). Fine and helps trust; no link exchanges. |
| Backlinks | Links from other sites to yours | Earned only: niche directories you vetted, associations, partners, people who use the product. The owner decides where the brand is listed. |
| Local SEO | Ranking for a place | Only if the business serves a place (a shop, a coach). An online-only product without an address gets nothing from it; never invent an address. |
| Non-branded mentions | Your name mentioned without a link | Counts as a trust signal for AI answers. Comes from being useful (forums where people ask, with the owner's OK and no spam), not from buying it. |

## Careful

| Term | Risk | If at all |
| --- | --- | --- |
| Citation seed sites | Sites AI answers cite often (Wikipedia, Reddit, big forums) | Only real, disclosed participation by the owner. Posting for links is spam and gets the account banned. |
| Third-party listicles ("Best CV builders 2027") | Most placements are paid | Paid placement needs `rel="sponsored"` and the owner's OK. Unpaid inclusion: offer the editor a test account, don't pay for a follow link. |
| Press syndication | Press-release links are nofollow and widely ignored | Only for real news; expect visitors, not ranking. |
| Directories in general | Many are link farms | Industry-specific ones with an editorial check only; the owner signs up themselves (account creation and terms are theirs). |

## Skip

| Term | Why |
| --- | --- |
| Entity stacking | Creating many Google properties (Sites, Docs, Drive, Maps) that link each other: a link scheme dressed as "entity" work. |
| PBNs, expired domains, link swaps, paid follow links | Named in Google's spam policies; one manual action costs more than the links ever bring. |
| Scaled pages (one template times hundreds of cities or jobs, without real content) | "Scaled content abuse" since March 2024. Programmatic pages only with content of their own. |

## Agents and tools people suggest building

Competitor reader, copy critic, lead signals, viral research, ad managers: decide per project and with the owner. Rules that hold for all of them: no scraping that breaks a site's terms, no cold contact (`privacy-legal`), and an ad manager never spends money on its own.
