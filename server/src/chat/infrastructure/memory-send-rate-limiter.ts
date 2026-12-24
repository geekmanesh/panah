import { SEND_RATE_LIMIT } from "../application/chat-limits";
import { SendRateLimiter } from "../application/send-rate-limiter";

export class MemorySendRateLimiter extends SendRateLimiter {
  private readonly hits = new Map<number, number[]>();

  consume(userId: number, now = Date.now()): boolean {
    const recent = (this.hits.get(userId) ?? []).filter((stamp) => now - stamp < SEND_RATE_LIMIT.windowMs);
    if (recent.length >= SEND_RATE_LIMIT.limit) {
      this.hits.set(userId, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(userId, recent);
    return true;
  }
}
