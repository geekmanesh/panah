export class AuthRateLimiter {
  private readonly hits = new Map<string, number[]>();

  consume(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
    const recent = (this.hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
    if (recent.length >= limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }

  reset(): void {
    this.hits.clear();
  }
}

export const AUTH_RATE_LIMITER = Symbol("AUTH_RATE_LIMITER");

export const LOGIN_RATE_LIMIT = { limit: 20, windowMs: 15 * 60 * 1000 };
export const REGISTER_RATE_LIMIT = { limit: 10, windowMs: 60 * 60 * 1000 };
