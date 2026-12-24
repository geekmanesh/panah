import { AuthRateLimiter } from "./auth-rate-limiter";

describe("AuthRateLimiter", () => {
  it("allows requests up to the limit and then rejects", () => {
    const limiter = new AuthRateLimiter();
    expect(limiter.consume("login:1", 2, 1000, 0)).toBe(true);
    expect(limiter.consume("login:1", 2, 1000, 10)).toBe(true);
    expect(limiter.consume("login:1", 2, 1000, 20)).toBe(false);
  });

  it("forgets hits outside the window", () => {
    const limiter = new AuthRateLimiter();
    expect(limiter.consume("login:1", 1, 1000, 0)).toBe(true);
    expect(limiter.consume("login:1", 1, 1000, 1000)).toBe(true);
  });
});
