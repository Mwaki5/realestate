/**
 * Small in-process throttle for sign-in and registration attempts.
 *
 * This protects a single server instance from password guessing. For a
 * multi-instance deployment, back it with a shared store (Redis, Upstash, ...).
 */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function prune(now: number) {
  if (buckets.size < 500) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/** Returns milliseconds until the caller may retry, or 0 when not limited. */
export function retryAfterMs(key: string): number {
  const now = Date.now();
  prune(now);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) return 0;
  if (bucket.count < MAX_ATTEMPTS) return 0;
  return bucket.resetAt - now;
}

export function registerFailure(key: string): void {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  bucket.count += 1;
}

export function clearFailures(key: string): void {
  buckets.delete(key);
}

export const RATE_LIMIT_MAX_ATTEMPTS = MAX_ATTEMPTS;
