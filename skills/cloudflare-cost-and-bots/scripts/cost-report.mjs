#!/usr/bin/env node
// Hourly Workers usage for one Cloudflare account, against the Workers Paid allowance.
//
//   CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node cost-report.mjs [--hours 24] [--script name] [--json]
//
// The token needs "Account Analytics: Read". Needs Node 18+ (global fetch); no dependencies.
// Prints one row per hour and Worker (requests, CPU ms, CPU per request), then totals and a
// 30-day projection against the plan's included CPU and requests. Durable Object, D1 and KV
// usage are not counted here: check them in the dashboard's billing page.

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? fallback : args[at + 1];
};
const hours = Math.min(Math.max(Number(flag("hours", 24)) || 24, 1), 72);
const only = flag("script", "");
const asJson = args.includes("--json");
const token = process.env.CLOUDFLARE_API_TOKEN;
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!token || !account) {
  console.error("Set CLOUDFLARE_API_TOKEN (Account Analytics: Read) and CLOUDFLARE_ACCOUNT_ID.");
  process.exit(2);
}

// Workers Paid, per month (check https://developers.cloudflare.com/workers/platform/pricing/).
const PLAN = { cpuMs: 30_000_000, requests: 10_000_000, cpuPerM: 0.02, requestsPerM: 0.3 };

const query = `query ($account: String!, $since: Time!, $until: Time!) {
  viewer { accounts(filter: { accountTag: $account }) {
    workersInvocationsAdaptive(limit: 10000, filter: { datetime_geq: $since, datetime_leq: $until },
      orderBy: [datetimeHour_ASC]) {
      sum { requests cpuTimeUs errors }
      dimensions { datetimeHour scriptName }
    }
  } }
}`;
const until = new Date();
const since = new Date(until.getTime() - hours * 3600e3);
const response = await fetch("https://api.cloudflare.com/client/v4/graphql", {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    query,
    variables: { account, since: since.toISOString(), until: until.toISOString() },
  }),
});
const body = await response.json().catch(() => null);
if (!response.ok || !body || body.errors?.length) {
  const reason = body?.errors?.map((e) => e.message).join("; ") || `HTTP ${response.status}`;
  console.error(`GraphQL failed: ${reason}`);
  if (/971|rate/i.test(reason)) console.error("Rate limited: wait a minute and try again.");
  process.exit(1);
}
const rows = (body.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive ?? [])
  .filter((r) => !only || r.dimensions.scriptName === only)
  .map((r) => ({
    hour: r.dimensions.datetimeHour,
    script: r.dimensions.scriptName,
    requests: r.sum.requests,
    cpuMs: Math.round(r.sum.cpuTimeUs / 1000),
    errors: r.sum.errors,
  }));

const total = rows.reduce(
  (t, r) => ({ requests: t.requests + r.requests, cpuMs: t.cpuMs + r.cpuMs }),
  { requests: 0, cpuMs: 0 },
);
// The current hour is partial: project from whole hours only when there are some.
const whole = rows.filter((r) => new Date(r.hour).getTime() + 3600e3 <= until.getTime());
const wholeHours = new Set(whole.map((r) => r.hour)).size || 1;
const perHour = {
  requests: whole.reduce((s, r) => s + r.requests, 0) / wholeHours,
  cpuMs: whole.reduce((s, r) => s + r.cpuMs, 0) / wholeHours,
};
const month = { requests: perHour.requests * 720, cpuMs: perHour.cpuMs * 720 };
const over = {
  cpu: Math.max(0, (month.cpuMs - PLAN.cpuMs) / 1e6) * PLAN.cpuPerM,
  requests: Math.max(0, (month.requests - PLAN.requests) / 1e6) * PLAN.requestsPerM,
};
const summary = {
  window: { since: since.toISOString(), until: until.toISOString(), wholeHours },
  total,
  perHour: { requests: Math.round(perHour.requests), cpuMs: Math.round(perHour.cpuMs) },
  budgetPerHour: { requests: Math.round(PLAN.requests / 720), cpuMs: Math.round(PLAN.cpuMs / 720) },
  projected30Days: { requests: Math.round(month.requests), cpuMs: Math.round(month.cpuMs) },
  estimatedOverageUsd: Number((over.cpu + over.requests).toFixed(2)),
};

if (asJson) {
  console.log(JSON.stringify({ rows, summary }, null, 2));
} else {
  const pad = (v, n) => String(v).padStart(n);
  console.log(`${"hour (UTC)".padEnd(17)} ${"worker".padEnd(28)} ${pad("requests", 9)} ${pad("CPU ms", 10)} ${pad("ms/req", 7)}`);
  for (const r of rows)
    console.log(
      `${r.hour.slice(0, 13).replace("T", " ")}:00 ${r.script.slice(0, 28).padEnd(28)} ${pad(r.requests, 9)} ${pad(r.cpuMs, 10)} ${pad(r.requests ? Math.round(r.cpuMs / r.requests) : 0, 7)}`,
    );
  console.log("");
  console.log(`Per whole hour: ${summary.perHour.cpuMs} ms CPU, ${summary.perHour.requests} requests`);
  console.log(`Plan allows:    ${summary.budgetPerHour.cpuMs} ms CPU, ${summary.budgetPerHour.requests} requests an hour`);
  console.log(
    `30 days at this rate: ${(month.cpuMs / 1e6).toFixed(1)} M ms CPU, ${(month.requests / 1e6).toFixed(2)} M requests → about $${summary.estimatedOverageUsd} over the plan (Workers CPU and requests only)`,
  );
}
