export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  /** Upper bound on tracked keys so a flood of unique keys cannot exhaust memory (QC fix). */
  maxKeys?: number;
}

export class SlidingWindowRateLimiter {
  private requests: Map<string, number[]> = new Map();
  private windowMs: number;
  private maxRequests: number;
  private maxKeys: number;

  constructor(options: RateLimiterOptions) {
    this.windowMs = options.windowMs;
    this.maxRequests = options.maxRequests;
    this.maxKeys = options.maxKeys ?? 50_000;
  }

  public check(key: string, now: number = Date.now()): { allowed: boolean; remaining: number; resetMs: number } {
    const windowStart = now - this.windowMs;
    const timestamps = this.requests.get(key) || [];
    
    // Evict timestamps outside current window
    const validTimestamps = timestamps.filter(t => t > windowStart);

    if (validTimestamps.length >= this.maxRequests) {
      const oldest = validTimestamps[0];
      const resetMs = oldest ? oldest + this.windowMs - now : this.windowMs;
      return { allowed: false, remaining: 0, resetMs: Math.max(0, resetMs) };
    }

    validTimestamps.push(now);
    if (!this.requests.has(key) && this.requests.size >= this.maxKeys) {
      this.cleanup(now);
      if (this.requests.size >= this.maxKeys) {
        const oldest = this.requests.keys().next().value;
        if (oldest !== undefined) this.requests.delete(oldest);
      }
    }
    this.requests.set(key, validTimestamps);

    return {
      allowed: true,
      remaining: this.maxRequests - validTimestamps.length,
      resetMs: this.windowMs
    };
  }

  public reset(key: string): void {
    this.requests.delete(key);
  }

  public cleanup(now: number = Date.now()): void {
    const windowStart = now - this.windowMs;
    for (const [key, timestamps] of this.requests.entries()) {
      const valid = timestamps.filter(t => t > windowStart);
      if (valid.length === 0) {
        this.requests.delete(key);
      } else {
        this.requests.set(key, valid);
      }
    }
  }
}

const defaultLimiter = new SlidingWindowRateLimiter({ windowMs: 60000, maxRequests: 100 });

export function checkRateLimit(
  keyOrReq: string | { headers: { get: (name: string) => string | null } },
  options?: { limit?: number; windowMs?: number }
): { allowed: boolean; remaining: number; resetInSeconds: number; limit: number } {
  const ip = typeof keyOrReq === 'string'
    ? keyOrReq
    : keyOrReq.headers.get('x-forwarded-for')?.split(',')[0].trim() || '127.0.0.1';

  const limiter = options
    ? new SlidingWindowRateLimiter({ windowMs: options.windowMs || 60000, maxRequests: options.limit || 100 })
    : defaultLimiter;

  const res = limiter.check(ip);
  return {
    allowed: res.allowed,
    remaining: res.remaining,
    resetInSeconds: Math.ceil(res.resetMs / 1000),
    limit: options?.limit || 100
  };
}
