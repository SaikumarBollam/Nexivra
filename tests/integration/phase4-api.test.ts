import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as orgsGET, POST as orgsPOST } from "@/app/api/organizations/route";
import { GET as membersGET, POST as membersPOST } from "@/app/api/organizations/[orgId]/members/route";
import { GET as partnershipsGET, POST as partnershipsPOST } from "@/app/api/organizations/[orgId]/partnerships/route";
import { GET as analyticsGET } from "@/app/api/organizations/[orgId]/analytics/route";
import { GET as startupsGET, POST as startupsPOST } from "@/app/api/startups/route";
import { GET as reviewsGET } from "@/app/api/startups/reviews/route";
import { globalRateLimiter } from "@/lib/security/rate-limit";

describe("Phase 4 API routes fail-closed checks (no live secrets)", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    delete process.env.CLERK_SECRET_KEY;
    globalRateLimiter.reset();
  });

  it("returns 401 for unauthenticated organization mutations, workspaces, analytics, and startup reviews", async () => {
    const req = (url: string, method = "GET") => new NextRequest(url, { method });

    expect((await orgsPOST(req("http://localhost:3000/api/organizations", "POST"))).status).toBe(401);
    expect(
      (await membersGET(req("http://localhost:3000/api/organizations/org_1/members"), {
        params: Promise.resolve({ orgId: "org_1" }),
      })).status
    ).toBe(401);
    expect(
      (await membersPOST(req("http://localhost:3000/api/organizations/org_1/members", "POST"), {
        params: Promise.resolve({ orgId: "org_1" }),
      })).status
    ).toBe(401);
    expect(
      (await partnershipsGET(req("http://localhost:3000/api/organizations/org_1/partnerships"), {
        params: Promise.resolve({ orgId: "org_1" }),
      })).status
    ).toBe(401);
    expect(
      (await partnershipsPOST(req("http://localhost:3000/api/organizations/org_1/partnerships", "POST"), {
        params: Promise.resolve({ orgId: "org_1" }),
      })).status
    ).toBe(401);
    expect(
      (await analyticsGET(req("http://localhost:3000/api/organizations/org_1/analytics?format=csv"), {
        params: Promise.resolve({ orgId: "org_1" }),
      })).status
    ).toBe(401);
    expect((await startupsPOST(req("http://localhost:3000/api/startups", "POST"))).status).toBe(401);
    expect((await reviewsGET(req("http://localhost:3000/api/startups/reviews"))).status).toBe(401);
  });

  it("returns 503 DATABASE_NOT_CONFIGURED on public read endpoints without DATABASE_URL", async () => {
    const orgs = await orgsGET(new NextRequest("http://localhost:3000/api/organizations"));
    expect(orgs.status).toBe(503);
    expect((await orgs.json()).error.code).toBe("DATABASE_NOT_CONFIGURED");

    const startups = await startupsGET(new NextRequest("http://localhost:3000/api/startups"));
    expect(startups.status).toBe(503);
    expect((await startups.json()).error.code).toBe("DATABASE_NOT_CONFIGURED");
  });
});
