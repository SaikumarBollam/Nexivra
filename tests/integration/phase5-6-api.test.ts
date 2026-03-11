import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as resumePOST } from "@/app/api/gemini/resume-review/route";
import { GET as recsGET } from "@/app/api/recommendations/jobs/route";
import { GET as searchGET } from "@/app/api/search/route";
import { GET as subGET } from "@/app/api/billing/subscription/route";
import { POST as webhookPOST } from "@/app/api/billing/webhook/route";
import { GET as exportGET } from "@/app/api/account/export/route";
import { DELETE as accountDELETE } from "@/app/api/account/route";
import { globalRateLimiter } from "@/lib/security/rate-limit";

describe("Phase 5 & 6 API route security checks", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    delete process.env.CLERK_SECRET_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;
    globalRateLimiter.reset();
  });

  afterEach(() => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
  });

  it("fails closed with 401 on protected AI, recommendation, billing, and GDPR endpoints", async () => {
    expect(
      (await resumePOST(new NextRequest("http://localhost:3000/api/gemini/resume-review", { method: "POST" }))).status
    ).toBe(401);
    expect(
      (await recsGET(new NextRequest("http://localhost:3000/api/recommendations/jobs"))).status
    ).toBe(401);
    expect(
      (await subGET(new NextRequest("http://localhost:3000/api/billing/subscription"))).status
    ).toBe(401);
    expect(
      (await exportGET(new NextRequest("http://localhost:3000/api/account/export"))).status
    ).toBe(401);
    expect(
      (await accountDELETE(new NextRequest("http://localhost:3000/api/account", { method: "DELETE" }))).status
    ).toBe(401);
  });

  it("validates global search query and fails cleanly without DATABASE_URL", async () => {
    const empty = await searchGET(new NextRequest("http://localhost:3000/api/search?q="));
    expect(empty.status).toBe(400);

    const noDb = await searchGET(new NextRequest("http://localhost:3000/api/search?q=engineer"));
    expect(noDb.status).toBe(503);
    expect((await noDb.json()).error.code).toBe("DATABASE_NOT_CONFIGURED");
  });

  it("returns 503 when Stripe webhook secret is unset and 400 on invalid signature", async () => {
    const unconfigured = await webhookPOST(
      new NextRequest("http://localhost:3000/api/billing/webhook", {
        method: "POST",
        body: JSON.stringify({ type: "customer.subscription.updated" }),
      })
    );
    expect(unconfigured.status).toBe(503);
    expect((await unconfigured.json()).error.code).toBe("BILLING_NOT_CONFIGURED");

    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_123";
    const badSig = await webhookPOST(
      new NextRequest("http://localhost:3000/api/billing/webhook", {
        method: "POST",
        headers: { "stripe-signature": "t=1,v1=deadbeef" },
        body: JSON.stringify({ type: "customer.subscription.updated" }),
      })
    );
    expect(badSig.status).toBe(400);
    expect((await badSig.json()).error.code).toBe("VALIDATION_ERROR");
  });
});
