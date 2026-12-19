import { RateLimitError } from "@/lib/http/errors";

export interface RateLimitConfig {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

const DEFAULT_MAX_KEYS = 10_000;

/**
 * Bounded in-memory sliding-window rate limiter.
 * Note: For multi-instance horizontal scaling on Vercel/Kubernetes,
 * back this interface with Upstash Redis / distributed KV.
 */
export class RateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly maxKeys: number;

  constructor(maxKeys = DEFAULT_MAX_KEYS) {
    this.maxKeys = maxKeys;
  }

  check(key: string, config: RateLimitConfig, now = Date.now()): RateLimitResult {
    const windowStart = now - config.windowMs;
    const existing = this.buckets.get(key) ?? [];
    const active = existing.filter((timestamp) => timestamp > windowStart);

    if (active.length >= config.limit) {
      const oldestInWindow = active[0] ?? now;
      const resetAt = oldestInWindow + config.windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
      this.buckets.set(key, active);
      return {
        allowed: false,
        limit: config.limit,
        remaining: 0,
        resetAt,
        retryAfterSeconds,
      };
    }

    active.push(now);
    // Refresh insertion order for simple LRU-like eviction when map fills
    this.buckets.delete(key);
    this.buckets.set(key, active);

    if (this.buckets.size > this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) {
        this.buckets.delete(oldestKey);
      }
    }

    const oldestInWindow = active[0] ?? now;
    return {
      allowed: true,
      limit: config.limit,
      remaining: Math.max(0, config.limit - active.length),
      resetAt: oldestInWindow + config.windowMs,
      retryAfterSeconds: 0,
    };
  }

  reset(): void {
    this.buckets.clear();
  }
}

export const globalRateLimiter = new RateLimiter();

export const RATE_LIMIT_PRESETS = {
  aiPerUser: { limit: 20, windowMs: 60 * 60 * 1000 } satisfies RateLimitConfig,
  writePerUser: { limit: 60, windowMs: 15 * 60 * 1000 } satisfies RateLimitConfig,
  readPerIp: { limit: 120, windowMs: 60 * 1000 } satisfies RateLimitConfig,
} as const;

export function enforceRateLimit(key: string, config: RateLimitConfig): RateLimitResult {
  const result = globalRateLimiter.check(key, config);
  if (!result.allowed) {
    throw new RateLimitError(result.retryAfterSeconds);
  }
  return result;
}

export function getClientIp(req?: Request): string {
  if (!req) return "unknown";
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

/**
 * Distributed rate limiter backed by Upstash Redis REST API when
 * UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are configured.
 * Gracefully falls back to the bounded in-memory sliding-window limiter.
 */
export async function enforceDistributedRateLimit(
  key: string,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!redisUrl || !redisToken) {
    return enforceRateLimit(key, config);
  }

  const bucketId = `nexivra:rl:${key}:${Math.floor(Date.now() / config.windowMs)}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const response = await fetch(`${redisUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", bucketId],
        ["PEXPIRE", bucketId, config.windowMs],
      ]),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!response.ok) {
      return enforceRateLimit(key, config);
    }

    const payload = (await response.json()) as Array<{ result?: number }>;
    const count = Number(payload?.[0]?.result ?? 1);
    const resetAt = (Math.floor(Date.now() / config.windowMs) + 1) * config.windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));

    if (count > config.limit) {
      throw new RateLimitError(retryAfterSeconds);
    }

    return {
      allowed: true,
      limit: config.limit,
      remaining: Math.max(0, config.limit - count),
      resetAt,
      retryAfterSeconds: 0,
    };
  } catch (error) {
    if (error instanceof RateLimitError) throw error;
    return enforceRateLimit(key, config);
  }
}
