import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as profileGET, PATCH as profilePATCH } from "@/app/api/profile/route";
import { GET as directoryGET } from "@/app/api/directory/route";
import { GET as connectionsGET, POST as connectionsPOST } from "@/app/api/connections/route";
import { GET as jobsGET, POST as jobsPOST } from "@/app/api/jobs/route";
import { GET as mentorsGET, POST as mentorsPOST } from "@/app/api/mentors/route";
import { GET as bookingsGET, POST as bookingsPOST } from "@/app/api/mentorship/bookings/route";
import { GET as eventsGET, POST as eventsPOST } from "@/app/api/events/route";
import { POST as rsvpPOST } from "@/app/api/events/[eventId]/rsvp/route";
import { GET as messagesGET, POST as messagesPOST } from "@/app/api/messages/route";
import { GET as notificationsGET, PATCH as notificationsPATCH } from "@/app/api/notifications/route";
import { globalRateLimiter } from "@/lib/security/rate-limit";

describe("Phase 3 API routes fail-closed checks (no live secrets)", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    delete process.env.CLERK_SECRET_KEY;
    globalRateLimiter.reset();
  });

  it("returns 401 for unauthenticated profile, connections, bookings, messages, notifications", async () => {
    const req = (url: string, method = "GET") => new NextRequest(url, { method });

    expect((await profileGET(req("http://localhost:3000/api/profile"))).status).toBe(401);
    expect((await profilePATCH(req("http://localhost:3000/api/profile", "PATCH"))).status).toBe(401);
    expect((await connectionsGET(req("http://localhost:3000/api/connections"))).status).toBe(401);
    expect((await connectionsPOST(req("http://localhost:3000/api/connections", "POST"))).status).toBe(401);
    expect((await jobsPOST(req("http://localhost:3000/api/jobs", "POST"))).status).toBe(401);
    expect((await mentorsPOST(req("http://localhost:3000/api/mentors", "POST"))).status).toBe(401);
    expect((await bookingsGET(req("http://localhost:3000/api/mentorship/bookings"))).status).toBe(401);
    expect((await bookingsPOST(req("http://localhost:3000/api/mentorship/bookings", "POST"))).status).toBe(401);
    expect((await eventsPOST(req("http://localhost:3000/api/events", "POST"))).status).toBe(401);
    expect(
      (await rsvpPOST(req("http://localhost:3000/api/events/ev_1/rsvp", "POST"), {
        params: Promise.resolve({ eventId: "ev_1" }),
      })).status
    ).toBe(401);
    expect((await messagesGET(req("http://localhost:3000/api/messages"))).status).toBe(401);
    expect((await messagesPOST(req("http://localhost:3000/api/messages", "POST"))).status).toBe(401);
    expect((await notificationsGET(req("http://localhost:3000/api/notifications"))).status).toBe(401);
    expect((await notificationsPATCH(req("http://localhost:3000/api/notifications", "PATCH"))).status).toBe(401);
  });

  it("returns 503 DATABASE_NOT_CONFIGURED on public read endpoints without DATABASE_URL", async () => {
    const dir = await directoryGET(new NextRequest("http://localhost:3000/api/directory"));
    expect(dir.status).toBe(503);
    expect((await dir.json()).error.code).toBe("DATABASE_NOT_CONFIGURED");

    const jobs = await jobsGET(new NextRequest("http://localhost:3000/api/jobs"));
    expect(jobs.status).toBe(503);

    const mentors = await mentorsGET(new NextRequest("http://localhost:3000/api/mentors"));
    expect(mentors.status).toBe(503);

    const events = await eventsGET(new NextRequest("http://localhost:3000/api/events"));
    expect(events.status).toBe(503);
  });
});
