import { describe, expect, it } from "vitest";
import {
  applyJobSchema,
  createBookingSchema,
  createEventSchema,
  createJobSchema,
  parseOrThrow,
  sendMessageSchema,
  updateProfileSchema,
  upsertMentorSchema,
} from "@/lib/validation/schemas";
import { computeProfileCompleteness } from "@/lib/db/repositories/users.repository";
import { ValidationError } from "@/lib/http/errors";

describe("Phase 3 validation schemas & helpers", () => {
  it("computes profile completeness accurately", () => {
    expect(computeProfileCompleteness({ firstName: "Jane", lastName: "Doe" })).toBe(13);
    expect(
      computeProfileCompleteness({
        firstName: "Jane",
        lastName: "Doe",
        profilePhoto: "https://res.cloudinary.com/demo/avatar.png",
        headline: "Staff Engineer",
        bio: "Building distributed systems",
        company: "Acme",
        location: "Bengaluru",
        degree: "B.Tech CS",
        skills: ["TypeScript"],
      })
    ).toBe(100);
  });

  it("validates profile updates and rejects out-of-range graduation years", () => {
    const ok = parseOrThrow(updateProfileSchema, {
      headline: "Senior Engineer",
      graduationYear: 2020,
      skills: ["Go", "Postgres"],
      visibility: "network",
    });
    expect(ok.graduationYear).toBe(2020);
    expect(() =>
      parseOrThrow(updateProfileSchema, { graduationYear: 1800 })
    ).toThrow(ValidationError);
  });

  it("validates job creation and rejects javascript: URLs in applications", () => {
    const job = parseOrThrow(createJobSchema, {
      title: "Backend Engineer",
      company: "Acme Corp",
      location: "Remote",
      employmentType: "Full-time",
      description: "Build reliable APIs and PostgreSQL data pipelines.",
      requirements: ["TypeScript", "SQL"],
    });
    expect(job.employmentType).toBe("Full-time");

    expect(() =>
      parseOrThrow(applyJobSchema, { resumeUrl: "javascript:alert(1)" })
    ).toThrow(ValidationError);
    expect(
      parseOrThrow(applyJobSchema, { resumeUrl: "https://example.com/resume.pdf" }).resumeUrl
    ).toBe("https://example.com/resume.pdf");
  });

  it("validates mentor profile and booking inputs", () => {
    const mentor = parseOrThrow(upsertMentorSchema, {
      title: "Principal Architect",
      company: "Acme",
      bio: "Ten years designing resilient cloud platforms.",
      skills: ["System Design"],
      sessionFeeCents: 150000,
      currency: "INR",
    });
    expect(mentor.currency).toBe("INR");

    expect(() =>
      parseOrThrow(createBookingSchema, {
        mentorId: "mentor_1",
        topic: "Career review",
        scheduledDate: "20-12-2026",
        timeSlot: "10:00 AM",
      })
    ).toThrow(ValidationError);

    expect(
      parseOrThrow(createBookingSchema, {
        mentorId: "mentor_1",
        topic: "Career review",
        scheduledDate: "2026-12-20",
        timeSlot: "10:00 AM - 10:45 AM",
      }).scheduledDate
    ).toBe("2026-12-20");
  });

  it("validates event creation and direct messages", () => {
    const event = parseOrThrow(createEventSchema, {
      title: "Architecture Workshop",
      description: "Hands-on walkthrough of modular monolith design patterns.",
      eventType: "Hybrid",
      displayDate: "Jan 15, 2027",
      displayTime: "6:00 PM IST",
      location: "Bengaluru + Zoom",
      meetingLink: "https://zoom.us/j/12345",
    });
    expect(event.eventType).toBe("Hybrid");

    expect(() =>
      parseOrThrow(sendMessageSchema, { recipientId: "u_1", body: "   " })
    ).toThrow(ValidationError);
    expect(
      parseOrThrow(sendMessageSchema, { recipientId: "u_1", body: " Hi there! " }).body
    ).toBe("Hi there!");
  });
});
