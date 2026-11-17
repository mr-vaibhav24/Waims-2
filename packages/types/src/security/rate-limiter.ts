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

/**
 * Client IP for rate limiting (QC fix, P1-T08).
 * The left-most X-Forwarded-For entry is set by the client and can be spoofed to dodge
 * limits. Behind our reverse proxy (Caddy/Traefik) we trust `x-real-ip`, else the
 * right-most X-Forwarded-For hop (added by the proxy itself).
 */
export function clientIp(req: { headers: { get: (name: string) => string | null } }): string {
  const real = req.headers.get('x-real-ip')?.trim();
  if (real) return real;
  const hops = (req.headers.get('x-forwarded-for') || '').split(',').map((h) => h.trim()).filter(Boolean);
  return hops[hops.length - 1] || 'unknown';
}

/** One limiter per (bucket, limit, window), kept for the life of the process. */
const limiters = new Map<string, SlidingWindowRateLimiter>();

function limiterFor(limit: number, windowMs: number): SlidingWindowRateLimiter {
  const id = `${limit}:${windowMs}`;
  let l = limiters.get(id);
  if (!l) {
    l = new SlidingWindowRateLimiter({ windowMs, maxRequests: limit });
    limiters.set(id, l);
  }
  return l;
}

/**
 * Rate-limit a request. QC fix: the previous version created a NEW limiter on every call
 * when options were passed, so no route was ever limited (login, 2FA, register included).
 * Keys are scoped per route path so one endpoint cannot exhaust another's budget.
 * Note: in-memory and per-process; move to Postgres/Redis before running >1 web instance.
 */
export function checkRateLimit(
  keyOrReq: string | { url?: string; headers: { get: (name: string) => string | null } },
  options?: { limit?: number; windowMs?: number; bucket?: string }
): { allowed: boolean; remaining: number; resetInSeconds: number; limit: number } {
  const limit = options?.limit ?? 100;
  const windowMs = options?.windowMs ?? 60000;
  let key: string;
  if (typeof keyOrReq === 'string') {
    key = keyOrReq;
  } else {
    let path = options?.bucket ?? '';
    if (!path && keyOrReq.url) {
      try { path = new URL(keyOrReq.url).pathname; } catch { path = ''; }
    }
    key = `${path}|${clientIp(keyOrReq)}`;
  }

  const res = limiterFor(limit, windowMs).check(key);
  return {
    allowed: res.allowed,
    remaining: res.remaining,
    resetInSeconds: Math.ceil(res.resetMs / 1000),
    limit
  };
}
