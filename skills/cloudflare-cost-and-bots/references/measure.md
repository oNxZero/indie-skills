# Measuring cost, renders and bots

Every query here runs against the Cloudflare API (`https://api.cloudflare.com/client/v4`) with a token that can read account analytics and Workers observability. Zone firewall events also need zone analytics. Through the Cloudflare MCP server's `execute` tool, call `cloudflare.request({ method, path, body })` with the same paths and bodies.

## 1. CPU and requests per hour (GraphQL)

`POST /graphql`

```graphql
query ($account: String!, $since: Time!, $until: Time!) {
  viewer {
    accounts(filter: { accountTag: $account }) {
      workersInvocationsAdaptive(
        limit: 10000
        filter: { datetime_geq: $since, datetime_leq: $until }
        orderBy: [datetimeHour_ASC]
      ) {
        sum { requests cpuTimeUs errors }
        quantiles { cpuTimeP50 cpuTimeP99 }
        dimensions { datetimeHour scriptName }
      }
    }
  }
}
```

- Add `scriptName: "my-worker"` to `filter` for one Worker.
- `cpuTimeUs` is in microseconds. Divide by 1,000 for ms.
- The bundled `scripts/cost-report.mjs` runs this query and prints the projection against the plan.
- **Error code 971** means you are rate limited: wait a minute. Don't retry in a tight loop.

## 2. Cost per request and per path (Workers Logs)

`POST /accounts/{account_id}/workers/observability/telemetry/query`

```json
{
  "queryId": "adhoc",
  "timeframe": { "from": 1733270400000, "to": 1733274000000 },
  "view": "events",
  "limit": 1000,
  "parameters": {
    "datasets": ["cloudflare-workers"],
    "filters": [
      { "key": "$workers.scriptName", "operation": "eq", "type": "string", "value": "my-worker" },
      { "key": "$workers.eventType", "operation": "eq", "type": "string", "value": "fetch" }
    ]
  }
}
```

- **Read from each event:**
  - `$workers.cpuTimeMs` and `$workers.wallTimeMs`
  - `$workers.scriptVersion.id`, to compare before and after a deploy
  - `$workers.event.request.url`
  - `$workers.event.request.headers` (user agent, accept-language, sec-fetch-*)
  - `$workers.event.request.cf` (`colo`, `country`, `asn`, `asOrganization`)
- **Compute yourself:** p50/p90 of `cpuTimeMs`; the share of CPU from requests over 200 ms (high means cold isolates); CPU grouped by path prefix and by "has a session cookie".
- **Counts in one aggregate:** use `"view": "calculations"` with `"calculations": [{ "operator": "count", "alias": "n" }]` and `"groupBys": [{ "type": "string", "value": "<field>" }]`. It returns about 10 groups at most, so use `events` when you need more.
- Filter on `$workers.scriptName`; `$metadata.service` can come back empty.
- **Aggregates:** the operators are `count`, `sum`, `avg`, `min`, `max`, `median`, `p90`, `p99` (no `p50`), each with `"key": "$workers.cpuTimeMs", "keyType": "number"`. Filters take one value each; there is no `in` with a list.
- **Errors without exceptions:** a call that catches its error and returns a failure shows as outcome `ok`. Log failures as errors and filter on `$metadata.level` = `error`.
- **Sampling:** with `observability.head_sampling_rate` below 1, events are a sample. Multiply counts back, or compare only ratios.
- **Hidden queries:** with `observability.redact_query_string: true`, the URL has no query string. Log the normalized query yourself (section 4).

## 3. What the firewall stops (GraphQL, zone)

```graphql
query ($zone: String!, $since: Time!) {
  viewer {
    zones(filter: { zoneTag: $zone }) {
      firewallEventsAdaptive(limit: 1000, filter: { datetime_geq: $since, ruleId: "<rule id>" }) {
        action clientRequestPath clientRequestQuery clientCountryName clientAsn userAgent datetime
      }
    }
  }
}
```

- Group in code by `action` and path, with or without a query.
- `firewallEventsAdaptiveGroups` may be refused on a Free zone ("does not have access to the path"); use the plain events and count. `limit` caps the events, so a count of exactly the limit means more; narrow the time or filter on `action_neq: "managed_challenge"` to see who passed.
- `httpRequestsAdaptiveGroups` on a Free zone refuses some dimensions (`clientAsn`, `clientRequestQuery`); `userAgent`, `clientCountryName`, `edgeResponseStatus` and the path work.
- **A challenge that bots never solve is free.** To see whether humans pass, filter to `action` = `managed_challenge` and look for a later `challenge_solved`-style outcome, or check the rule's analytics in the dashboard (Security → Events).

## 4. A render log you can trust

Have the front Worker log one JSON line per request it had to send to the app:

```js
console.log(JSON.stringify({ miss: url.pathname, query: keptQuery, entry, global, stored }));
```

| Field | Values |
| --- | --- |
| `query` | the cache key's query: only the parameters the page reads |
| `entry` | "page", or "no entry" (a session, an odd cookie, a router fetch) |
| `global` | "hit", "none" or "error …" |
| `stored` | "kept everywhere", "kept", or why not ("set-cookie", "status 503", "too big") |

Hits are never logged, so `global: "none"` on every line is expected. Judge by **renders per page per deploy**: a page rendered dozens of times an hour with an empty query is a broken cache, and one rendered once per distinct query is a crawl.

## 5. Seeing what a Worker sees

A cloud agent or CI machine is on a hosting network: your own rules challenge it, and `*.workers.dev` may be blocked. To check what the binding returns (a D1 replica, a cache key), use a throwaway Worker on a cron:

1. Deploy a tiny Worker with the same binding and a `scheduled` handler that runs the exact query and writes the result to a scratch table.
2. Set its schedule to `* * * * *`, read the table through the D1 query API a minute later, then remove the schedule, delete the Worker and drop the table.

## 6. Reading the numbers

- **The deploy hour is always high** when cache keys include the version id: every page is rendered once again.
- **Compare whole hours,** the same hours of day when you can. Traffic has a daily shape.
- **Healthy:** renders per hour stay low and flat, p50 CPU per render is near the warm local render, and the requests over 200 ms are a small share of the CPU.
