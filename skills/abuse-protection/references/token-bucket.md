# Token bucket and anomaly monitor

## Token bucket (Java)

```java
final class Buckets<K> {
    private static final class B { double tokens; long last; B(double t) { tokens = t; last = System.nanoTime(); } }
    private final ConcurrentHashMap<K, B> map = new ConcurrentHashMap<>();
    private final double cap, ratePerSec;

    Buckets(double cap, double ratePerSec) { this.cap = cap; this.ratePerSec = ratePerSec; }

    boolean take(K key) {
        B b = map.computeIfAbsent(key, k -> new B(cap));
        synchronized (b) {
            long now = System.nanoTime();
            b.tokens = Math.min(cap, b.tokens + (now - b.last) / 1e9 * ratePerSec);
            b.last = now;
            if (b.tokens >= 1) { b.tokens -= 1; return true; }
            return false;
        }
    }

    /** Call from a scheduled sweep: drop full, idle buckets so memory stays bounded. */
    void sweep(long idleNanos) {
        long now = System.nanoTime();
        map.entrySet().removeIf(e -> now - e.getValue().last > idleNanos);
    }
}
```

Same idea in TypeScript:

```ts
const buckets = new Map<string, { t: number; at: number }>();
export function take(key: string, cap: number, perSec: number): boolean {
  const now = performance.now() / 1000;
  const b = buckets.get(key) ?? { t: cap, at: now };
  b.t = Math.min(cap, b.t + (now - b.at) * perSec);
  b.at = now;
  buckets.set(key, b);
  if (b.t < 1) return false;
  b.t -= 1;
  return true;
}
```

## Example budget (a game websocket server)

| Bucket | Key | Cap | Rate | Why |
| --- | --- | --- | --- | --- |
| general events | connection | 200 | 100/s | ceiling against floods, invisible in normal play |
| profile lookup | connection | 30 | 10/s | each lookup triggers an internal fetch; a lobby loading in fits, a catalog scrape does not |
| account sign-in | IP | 20 | 1 per 5 s | each attempt calls a third-party API; 20 covers a full LAN signing in at once |

## Anomaly monitor shape

Per IP, per window (reset at each sweep). `A` to `E` are your numbers, taken from logged traffic:

- `successes` (signed in), `rejects` (failed authentication), `drops` (rate-limited events), `accounts` (distinct, kept across windows until idle eviction).

At each sweep:

```
flags: accounts >= A -> "multi-account" (log only)
       drops >= B    -> "flood" (log)
       rejects >= C  -> "rejects" (log)
block: rejects >= D and successes == 0 -> "never-genuine"
       drops >= E                      -> "flood"
if block and enforcing: blockedUntil[ip] = now + 15 min; disconnect ip's sockets
else if block:          log "would-block"
log line uses hash(salt || ip), never ip
```

`isBlocked(ip)` lazily clears expired entries. Evict IPs idle for an hour.

## Tests worth writing

Inject the clock and the log sink:

- a household with one good sign-in and many rejects is never blocked;
- `D` rejects and no success blocks, and the block expires on time;
- with enforcement off, the same input only logs `would-block`;
- multi-account never blocks;
- log lines never contain the raw IP.
