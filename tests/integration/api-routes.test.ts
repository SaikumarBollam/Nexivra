import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as healthGET } from "@/app/api/health/route";
import { POST as likePOST, GET as likeGET } from "@/app/api/posts/[postId]/like/route";
import { POST as dislikePOST } from "@/app/api/posts/[postId]/dislike/route";
import { GET as commentsGET, POST as commentsPOST } from "@/app/api/posts/[postId]/comments/route";
import { POST as coachPOST } from "@/app/api/gemini/coach/route";
import { POST as startupPOST } from "@/app/api/gemini/startup-review/route";
import { globalRateLimiter } from "@/lib/security/rate-limit";

describe("API route security & fail-closed behavior (no secrets configured)", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    delete process.env.CLERK_SECRET_KEY;
    delete process.env.GEMINI_API_KEY;
    globalRateLimiter.reset();
  });

  it("GET /api/health reports degraded readiness accurately when env vars are unset", async () => {
    const res = await healthGET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("degraded");
    expect(body.services).toEqual({
      auth: false,
      database: false,
      ai: false,
      media: false,
      billing: false,
    });
    expect(body.database.configured).toBe(false);
  });

  it("POST /api/posts/:id/like fails closed with 401 and ignores spoofed userId body", async () => {
    const req = new NextRequest("http://localhost:3000/api/posts/post_1/like", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify("attacker_spoofed_id"),
    });
    const res = await likePOST(req, { params: Promise.resolve({ postId: "post_1" }) });
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("POST /api/posts/:id/dislike fails closed with 401", async () => {
    const req = new NextRequest("http://localhost:3000/api/posts/post_1/dislike", {
      method: "POST",
    });
    const res = await dislikePOST(req, { params: Promise.resolve({ postId: "post_1" }) });
    expect(res.status).toBe(401);
  });

  it("GET /api/posts/:id/like rejects invalid post IDs with 400", async () => {
    const req = new NextRequest("http://localhost:3000/api/posts/bad$id/like");
    const res = await likeGET(req, { params: Promise.resolve({ postId: "bad$id" }) });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("GET /api/posts/:id/comments returns 503 when database is not configured", async () => {
    const req = new NextRequest("http://localhost:3000/api/posts/post_1/comments");
    const res = await commentsGET(req, { params: Promise.resolve({ postId: "post_1" }) });
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe("DATABASE_NOT_CONFIGURED");
  });

  it("POST /api/posts/:id/comments fails closed with 401 when unauthenticated", async () => {
    const req = new NextRequest("http://localhost:3000/api/posts/post_1/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ textMessage: "hello" }),
    });
    const res = await commentsPOST(req, { params: Promise.resolve({ postId: "post_1" }) });
    expect(res.status).toBe(401);
  });

  it("POST /api/gemini/coach fails closed with 401 when unauthenticated (never simulates 200)", async () => {
    const req = new NextRequest("http://localhost:3000/api/gemini/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "Help me prepare for an interview" }),
    });
    const res = await coachPOST(req);
    expect(res.status).toBe(401);
  });

  it("POST /api/gemini/startup-review fails closed with 401 when unauthenticated", async () => {
    const req = new NextRequest("http://localhost:3000/api/gemini/startup-review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Nexivra Test",
        elevator: "A test pitch longer than ten characters.",
        market: "Developers",
      }),
    });
    const res = await startupPOST(req);
    expect(res.status).toBe(401);
  });
});
