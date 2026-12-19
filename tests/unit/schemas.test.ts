import { describe, expect, it } from "vitest";
import {
  coachPromptSchema,
  createCommentSchema,
  createPostSchema,
  idParamSchema,
  paginationSchema,
  parseOrThrow,
  startupReviewSchema,
} from "@/lib/validation/schemas";
import { ValidationError } from "@/lib/http/errors";

describe("validation schemas", () => {
  it("validates and trims post input", () => {
    const parsed = parseOrThrow(createPostSchema, {
      description: "  Hello Nexivra network!  ",
      imageDataUrl: "",
    });
    expect(parsed.description).toBe("Hello Nexivra network!");
  });

  it("rejects empty or oversized post descriptions", () => {
    expect(() => parseOrThrow(createPostSchema, { description: "   " })).toThrow(
      ValidationError
    );
    expect(() =>
      parseOrThrow(createPostSchema, { description: "a".repeat(3001) })
    ).toThrow(ValidationError);
  });

  it("validates comment length bounds", () => {
    expect(parseOrThrow(createCommentSchema, { textMessage: " Great post! " }).textMessage).toBe(
      "Great post!"
    );
    expect(() => parseOrThrow(createCommentSchema, { textMessage: "" })).toThrow(
      ValidationError
    );
    expect(() =>
      parseOrThrow(createCommentSchema, { textMessage: "x".repeat(1001) })
    ).toThrow(ValidationError);
  });

  it("rejects unsafe IDs with path traversal or special characters", () => {
    expect(parseOrThrow(idParamSchema, "post_123-abc")).toBe("post_123-abc");
    expect(() => parseOrThrow(idParamSchema, "../admin")).toThrow(ValidationError);
    expect(() => parseOrThrow(idParamSchema, "post;DROP TABLE")).toThrow(ValidationError);
    expect(() => parseOrThrow(idParamSchema, "")).toThrow(ValidationError);
  });

  it("validates pagination parameters and cursor timestamps", () => {
    const defaults = parseOrThrow(paginationSchema, {});
    expect(defaults.limit).toBe(20);
    expect(defaults.cursor).toBeUndefined();

    const valid = parseOrThrow(paginationSchema, {
      limit: "10",
      cursor: "2026-12-01T00:00:00.000Z",
      q: "stripe",
    });
    expect(valid.limit).toBe(10);
    expect(valid.q).toBe("stripe");

    expect(() => parseOrThrow(paginationSchema, { limit: 100 })).toThrow(ValidationError);
    expect(() => parseOrThrow(paginationSchema, { cursor: "not-a-date" })).toThrow(
      ValidationError
    );
  });

  it("validates AI coach and startup review inputs", () => {
    expect(parseOrThrow(coachPromptSchema, { prompt: "Review my resume" }).prompt).toBe(
      "Review my resume"
    );
    expect(() => parseOrThrow(coachPromptSchema, { prompt: "a" })).toThrow(ValidationError);

    const pitch = parseOrThrow(startupReviewSchema, {
      title: "AgriScan",
      elevator: "Handheld moisture diagnostics for small farms using low-cost sensors.",
      market: "Small-scale farmers",
    });
    expect(pitch.title).toBe("AgriScan");
    expect(() =>
      parseOrThrow(startupReviewSchema, { title: "A", elevator: "too short", market: "X" })
    ).toThrow(ValidationError);
  });
});
