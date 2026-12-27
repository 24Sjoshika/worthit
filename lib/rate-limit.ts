const buckets = new Map<string, number[]>();

/**
 * Lightweight in-memory sliding-window rate limiter per key (e.g., IP + route).
 * Automatically prunes stale entries to prevent unbounded memory growth.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = (buckets.get(key) || []).filter((ts) => ts > cutoff);

  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, existing);
    return { allowed: false, retryAfterSec };
  }

  existing.push(now);
  buckets.set(key, existing);

  // Opportunistic cleanup if map grows large
  if (buckets.size > 1000) {
    for (const [k, arr] of buckets.entries()) {
      const fresh = arr.filter((ts) => ts > cutoff);
      if (fresh.length === 0) buckets.delete(k);
      else buckets.set(k, fresh);
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}
