export abstract class SendRateLimiter {
  abstract consume(userId: number, now?: number): boolean;
}
