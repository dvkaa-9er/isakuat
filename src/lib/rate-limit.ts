import "server-only";
import { headers } from "next/headers";

type Bucket = { count: number; resetAt: number; blockedHits: number };

const buckets = new Map<string, Bucket>();

const MAX_BUCKETS = 10_000;

function sweepExpired(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/**
 * Fixed-window rate limiter, in-memory and per-process - fine for a single
 * app server. Swap for a Redis-backed store before running multiple
 * instances, since each instance would otherwise track its own counts.
 *
 * `scope` is a short label (e.g. "login-account") used only for the console
 * warning emitted when a request is blocked - it has no effect on the
 * limiting itself, which is keyed entirely by `key`. Logging here is a
 * stopgap until real error tracking/alerting (see production checklist
 * item 8) picks these warnings up.
 */
export function checkRateLimit(
  scope: string,
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) sweepExpired(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs, blockedHits: 0 });
    return { allowed: true, retryAfterMs: 0 };
  }

  if (bucket.count >= limit) {
    bucket.blockedHits += 1;
    const retryAfterMs = bucket.resetAt - now;
    console.warn(
      `[rate-limit] blocked scope=${scope} key=${key} limit=${limit} blockedHits=${bucket.blockedHits} retryAfterMs=${retryAfterMs}`,
    );
    return { allowed: false, retryAfterMs };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterMs: 0 };
}

export async function getClientIp(): Promise<string> {
  const headersList = await headers();
  const forwardedFor = headersList.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  const realIp = headersList.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

export function formatRetryAfter(retryAfterMs: number): string {
  const minutes = Math.ceil(retryAfterMs / 60_000);
  return minutes <= 1 ? "a minute" : `${minutes} minutes`;
}
