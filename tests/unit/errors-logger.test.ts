import { describe, expect, it } from "vitest";
import { redactSensitiveData } from "@/lib/observability/logger";
import {
  ForbiddenError,
  handleApiError,
  RateLimitError,
  UnauthorizedError,
} from "@/lib/http/errors";

describe("logger redaction & error handling", () => {
  it("redacts nested secrets and credentials", () => {
    const sanitized = redactSensitiveData({
      userId: "u1",
      apiKey: "secret-123",
      nested: {
        authorization: "Bearer abc",
        databaseUrl: "postgres://user:pass@host/db",
        ok: "visible",
      },
    }) as Record<string, unknown>;

    expect(sanitized.userId).toBe("u1");
    expect(sanitized.apiKey).toBe("[REDACTED]");
    const nested = sanitized.nested as Record<string, unknown>;
    expect(nested.authorization).toBe("[REDACTED]");
    expect(nested.databaseUrl).toBe("[REDACTED]");
    expect(nested.ok).toBe("visible");
  });

  it("maps AppError subclasses to exact HTTP status codes and headers", async () => {
    const unauth = handleApiError(new UnauthorizedError("No session"), "req-1");
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get("x-request-id")).toBe("req-1");
    expect((await unauth.json()).error.code).toBe("UNAUTHORIZED");

    const forbidden = handleApiError(new ForbiddenError(), "req-2");
    expect(forbidden.status).toBe(403);

    const limited = handleApiError(new RateLimitError(42), "req-3");
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("42");
  });

  it("never leaks unexpected error details or stack traces", async () => {
    const res = handleApiError(new Error("password=supersecret sql syntax error"), "req-4");
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).not.toContain("supersecret");
    expect(body.error.stack).toBeUndefined();
  });
});
