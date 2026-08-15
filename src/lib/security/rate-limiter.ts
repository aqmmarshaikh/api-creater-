export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetMs: number;
}

interface BucketEntry {
  tokens: number;
  lastRefill: number;
}

/**
 * In-memory Token Bucket rate limiter with sliding window replenishment.
 * Configured default: 10 requests / minute per API key.
 */
class TokenBucketRateLimiter {
  private buckets: Map<string, BucketEntry> = new Map();
  private maxTokens: number;
  private refillRatePerMs: number;
  private windowMs: number;

  constructor(maxRequests: number = 10, windowMs: number = 60000) {
    this.maxTokens = maxRequests;
    this.windowMs = windowMs;
    this.refillRatePerMs = maxRequests / windowMs;

    // Periodic cleanup of stale buckets every 5 minutes
    if (typeof setInterval !== "undefined") {
      setInterval(() => this.cleanup(), 300000);
    }
  }

  public check(key: string): RateLimitResult {
    const now = Date.now();
    let bucket = this.buckets.get(key);

    if (!bucket) {
      bucket = { tokens: this.maxTokens, lastRefill: now };
      this.buckets.set(key, bucket);
    } else {
      // Calculate token replenishment since last check
      const elapsed = now - bucket.lastRefill;
      const tokensToAdd = elapsed * this.refillRatePerMs;
      bucket.tokens = Math.min(this.maxTokens, bucket.tokens + tokensToAdd);
      bucket.lastRefill = now;
    }

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      const resetMs = Math.ceil((1 - (bucket.tokens % 1)) / this.refillRatePerMs);
      return {
        allowed: true,
        limit: this.maxTokens,
        remaining: Math.floor(bucket.tokens),
        resetMs: Math.max(0, resetMs),
      };
    } else {
      const resetMs = Math.ceil((1 - bucket.tokens) / this.refillRatePerMs);
      return {
        allowed: false,
        limit: this.maxTokens,
        remaining: 0,
        resetMs: Math.max(1000, resetMs),
      };
    }
  }

  private cleanup() {
    const now = Date.now();
    for (const [key, bucket] of this.buckets.entries()) {
      if (now - bucket.lastRefill > this.windowMs * 2) {
        this.buckets.delete(key);
      }
    }
  }
}

const defaultRateLimiter = new TokenBucketRateLimiter(10, 60000);

export function checkRateLimit(keyIdentifier: string): RateLimitResult {
  return defaultRateLimiter.check(keyIdentifier);
}
