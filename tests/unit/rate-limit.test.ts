import { describe, expect, it } from "vitest";
import { RateLimiter } from "@/lib/security/rate-limit";

describe("RateLimiter", () => {
  it("allows requests within the window and blocks overflow", () => {
    const limiter = new RateLimiter();
    const config = { limit: 3, windowMs: 10_000 };
    const t0 = 1_000_000;

    expect(limiter.check("user-1", config, t0).allowed).toBe(true);
    expect(limiter.check("user-1", config, t0 + 100).allowed).toBe(true);
    const third = limiter.check("user-1", config, t0 + 200);
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);

    const blocked = limiter.check("user-1", config, t0 + 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    // Different key is unaffected
    expect(limiter.check("user-2", config, t0 + 300).allowed).toBe(true);

    // After window slides past oldest entry, request is allowed again
    expect(limiter.check("user-1", config, t0 + 10_001).allowed).toBe(true);
  });

  it("evicts oldest keys when max capacity is exceeded", () => {
    const limiter = new RateLimiter(2);
    const config = { limit: 1, windowMs: 60_000 };

    limiter.check("k1", config, 1000);
    limiter.check("k2", config, 2000);
    limiter.check("k3", config, 3000); // evicts k1

    expect(limiter.check("k1", config, 3500).allowed).toBe(true);
    expect(limiter.check("k3", config, 3500).allowed).toBe(false);
  });
});
