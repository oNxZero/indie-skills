---
name: data-truth
description: Show data people can trust. Covers missing stays missing (never a plausible number), labelled manual values, keeping each observation's own source, place, variant and timestamp, one staleness rule, outlier guards that flag instead of hide, provenance stages, pinned and checksummed imports with dry-run plans, review-gated deletes, licences and media ledgers, stale-while-revalidate that never caches "no data", and analytics counts that do not invent uniques. Use when displaying prices, stats, counts or third-party data; writing importers or sync jobs; building calculators that consume live data; or when a number on screen looks wrong.
---

# Data truth

**Rule:** never fabricate. A wrong number shown with confidence is worse than a dash.

## Display

- **Missing stays missing:** an em dash plus "Unavailable". An observed 0 from a feed is "unavailable", never "free". A 0 typed by the user is allowed and labelled manual.
- Any missing input makes a computed result **incomplete**: totals become null and the UI names the missing input in plain words ("Set the tax"), never `NaN`, never a guessed fill.
- Clearing a field clears the value; never keep the previous input silently.
- Never derive facts from names (abilities from an item name, a category from a slug). Unknown stays unknown.

## Observations

- Each value keeps its own identity fields (place, item, variant, side, source) and its **source timestamp**. Use a value only when every identity field matches. Alternatives (other place, other variant) are shown separately with their own time, never substituted.
- Fetch time is never shown as observation time. A plan or total keeps the **oldest** timestamp that fed it.
- One staleness rule across the product. Pick the threshold from real data: at 1 h nearly every row was amber; 24 h worked. Fresh shows its age quietly; stale gets a mark in words, not only colour.
- Feeds behind load balancers lag unevenly: label live, delayed or snapshot, and show the newest item's age.

## Outliers

- Flag, don't hide: a value more than N× (8× worked) the median of at least two other sources is dimmed, labelled and excluded from totals, with a note saying so. Placeholder values (one repeated digit, absurd lengths) count as outliers when they beat no neighbour.
- Test both sides of the threshold.

## Imports and provenance

- Stages: imported → schema-valid → reviewed → verified → current-version verified. A passing parser or a newer download never promotes a record; each stage needs its own check.
- Pin every upstream dataset to a commit plus SHA-256. Refuse a checksum mismatch.
- `--dry-run` writes a read-only plan; `--apply` runs it and reads the counts back; apply is idempotent. Preparing and activating are separate steps; keep the previous revision until the new one is reviewed.
- Deletes need a reviewed plan: apply only when the planned count equals a typed expected number and the plan is pure deletion.
- Verify stored data against the official source with a field-by-field mismatch report; apply only mechanical corrections; never change identity fields automatically.

## Upstream failures

- Serve the last good copy with its saved time, labelled "paused". A failed or budget-refused call writes nothing, so it is never cached as "no data".
- Only the upstream's own 404 means "not found". Timeouts and errors are a short-lived 503, kept for seconds.
- Size caps that silently reject large answers hide failures: stream, raise the cap, and fail the run visibly when a source is unreadable.

## Licences and media

- Licence unknown: record it and use only minimal factual fields. A public URL is not permission; a 403 is a blocker to record, not a reason to scrape around.
- Every media file gets a ledger entry (source URL, hash, permission). Generated art is labelled decorative and never shown as real. Host third-party images yourself so visitors' browsers never contact the third party.
- Name versioned asset folders by a hash of their contents so changed files always get new URLs.

## Analytics without lies

- Counts add up; unique visitors do not. With daily salted hashes, a range shows visitor-days, never an estimated weekly or monthly unique. A day never stored reads "—", not 0.
- Results from consenting users only must say how many consented.

## Traps

- **Your own checks are not visitors.** A CDN dashboard can show thirty times more "unique visitors" than there are people; the rest are bots, crawlers and your own curl and CI checks. Live checks by an agent also count in the product funnel unless they carry a flag that skips counting. Report real visits from your own funnel table and browser requests, and say what is excluded.

- Defaults that come from a different context (a rate from another city, a fee from another sale method) produce absurd results. Defaults must match the item's own context, with a hand-worked test.
- Links that carry a plan must carry every assumption (sale method, place, variant), or the target page silently changes the answer.
- **Constants come from the official data files** at a pinned commit, recorded with the import, not from a wiki.
- **When part of a result can't be priced, say where it can:** "Sell the rest in <city>" instead of a bare "partly unavailable".
- **Counts that drive other totals:** when the count changes, scale the dependent totals (materials for 3 pieces to 5) instead of resetting them or blocking the edit.
- **Whole units:** `Math.ceil(x - 1e-9)` for values that must be whole (floating point makes 3.0000000001); integer division for capacity per trip (BigInt or floor on whole units); an impossible input (one item heavier than the vehicle carries) is a named error, never Infinity or 0.
