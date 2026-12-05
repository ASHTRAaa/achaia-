interface WindowBucket {
  timestamps: number[];
  blockedUntil?: number;
}

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  burstWindowMs: number;
  maxBurstRequests: number;
  maxEntries?: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const DEFAULT_MAX_ENTRIES = 2000;

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, WindowBucket>();
  private readonly config: RateLimitConfig;

  constructor(config: RateLimitConfig) {
    this.config = config;
  }

  check(key: string, nowMs = Date.now()): RateLimitDecision {
    this.pruneIfNeeded(nowMs);

    const existing = this.buckets.get(key) ?? { timestamps: [] };

    if (existing.blockedUntil && existing.blockedUntil > nowMs) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil((existing.blockedUntil - nowMs) / 1000),
      };
    }

    const windowStart = nowMs - this.config.windowMs;
    const recent = existing.timestamps.filter((ts) => ts > windowStart);

    const burstStart = nowMs - this.config.burstWindowMs;
    const burstCount = recent.filter((ts) => ts > burstStart).length;

    if (
      recent.length >= this.config.maxRequests ||
      burstCount >= this.config.maxBurstRequests
    ) {
      const oldestRelevant = recent[0] ?? nowMs;
      const retryMs = Math.max(
        1000,
        oldestRelevant + this.config.windowMs - nowMs
      );
      existing.timestamps = recent;
      this.buckets.set(key, existing);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryMs / 1000),
      };
    }

    recent.push(nowMs);
    existing.timestamps = recent;
    existing.blockedUntil = undefined;
    this.buckets.set(key, existing);

    return {
      allowed: true,
      remaining: Math.max(0, this.config.maxRequests - recent.length),
      retryAfterSeconds: 0,
    };
  }

  private pruneIfNeeded(nowMs: number): void {
    const maxEntries = this.config.maxEntries ?? DEFAULT_MAX_ENTRIES;
    if (this.buckets.size < maxEntries) return;

    const cutoff = nowMs - this.config.windowMs;
    for (const [k, bucket] of this.buckets.entries()) {
      const latest = bucket.timestamps[bucket.timestamps.length - 1] ?? 0;
      if (latest < cutoff && (!bucket.blockedUntil || bucket.blockedUntil < nowMs)) {
        this.buckets.delete(k);
      }
    }

    // Hard cap eviction if still over limit
    if (this.buckets.size >= maxEntries) {
      const firstKey = this.buckets.keys().next().value;
      if (firstKey) this.buckets.delete(firstKey);
    }
  }
}

export function getClientIp(headers: Headers): string {
  const cfIp = headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "local-dev";
}

