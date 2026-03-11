import { z } from "zod";
import { ValidationError } from "@/lib/http/errors";

export const idParamSchema = z
  .string()
  .trim()
  .min(1, "ID is required.")
  .max(128, "ID is too long.")
  .regex(/^[a-zA-Z0-9_-]+$/, "ID contains invalid characters.");

export const createPostSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Post content cannot be empty.")
    .max(3000, "Post content must be 3,000 characters or fewer."),
  imageDataUrl: z.string().trim().optional().or(z.literal("")),
});

export const createCommentSchema = z.object({
  textMessage: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(1000, "Comment must be 1,000 characters or fewer."),
});

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid cursor timestamp.")
    .optional(),
  q: z.string().trim().max(120, "Search query is too long.").optional(),
});

export const coachPromptSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(2, "Please enter a question or prompt.")
    .max(4000, "Prompt must be 4,000 characters or fewer."),
  context: z.string().trim().max(1000, "Context must be 1,000 characters or fewer.").optional(),
});

export const startupReviewSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Startup name must be at least 2 characters.")
    .max(120, "Startup name must be 120 characters or fewer."),
  elevator: z
    .string()
    .trim()
    .min(10, "Elevator pitch must be at least 10 characters.")
    .max(2000, "Elevator pitch must be 2,000 characters or fewer."),
  market: z
    .string()
    .trim()
    .min(2, "Target market is required.")
    .max(500, "Target market must be 500 characters or fewer."),
  model: z.string().trim().max(500, "Business model must be 500 characters or fewer.").optional(),
});

export function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fieldErrors = result.error.flatten().fieldErrors;
    const firstIssue = result.error.issues[0]?.message || "Invalid input.";
    throw new ValidationError(firstIssue, { fieldErrors });
  }
  return result.data;
}

const optionalHttpUrl = z
  .string()
  .trim()
  .max(500, "URL must be 500 characters or fewer.")
  .refine(
    (value) => {
      if (!value) return true;
      try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    "URL must start with http:// or https://."
  )
  .optional()
  .or(z.literal(""));

export const updateProfileSchema = z.object({
  headline: z.string().trim().max(200, "Headline must be 200 characters or fewer.").optional(),
  bio: z.string().trim().max(2000, "Bio must be 2,000 characters or fewer.").optional(),
  company: z.string().trim().max(160, "Company must be 160 characters or fewer.").optional(),
  location: z.string().trim().max(160, "Location must be 160 characters or fewer.").optional(),
  degree: z.string().trim().max(160, "Degree must be 160 characters or fewer.").optional(),
  graduationYear: z
    .union([
      z.number().int().min(1950).max(2035),
      z.null(),
    ])
    .optional(),
  skills: z
    .array(z.string().trim().min(1).max(40))
    .max(20, "You can list up to 20 skills.")
    .optional(),
  visibility: z.enum(["public", "network", "private"]).optional(),
});

export const connectionRequestSchema = z.object({
  recipientId: idParamSchema,
});

export const connectionRespondSchema = z.object({
  status: z.enum(["accepted", "rejected"]),
});

export const createJobSchema = z.object({
  title: z.string().trim().min(2, "Job title is required.").max(120),
  company: z.string().trim().min(2, "Company name is required.").max(120),
  location: z.string().trim().min(2, "Location is required.").max(120),
  employmentType: z.enum([
    "Full-time",
    "Part-time",
    "Contract",
    "Internship",
    "Remote",
  ]),
  salaryRange: z.string().trim().max(120).optional(),
  description: z
    .string()
    .trim()
    .min(10, "Job description must be at least 10 characters.")
    .max(5000),
  requirements: z
    .array(z.string().trim().min(1).max(160))
    .max(20)
    .optional()
    .default([]),
});

export const applyJobSchema = z.object({
  resumeUrl: optionalHttpUrl,
  coverNote: z.string().trim().max(2000).optional(),
});

export const updateApplicationStatusSchema = z.object({
  status: z.enum([
    "submitted",
    "reviewing",
    "interview",
    "offered",
    "rejected",
    "withdrawn",
  ]),
});

export const upsertMentorSchema = z.object({
  title: z.string().trim().min(2, "Mentor title is required.").max(120),
  company: z.string().trim().min(2, "Company is required.").max(120),
  bio: z
    .string()
    .trim()
    .min(10, "Mentor bio must be at least 10 characters.")
    .max(2000),
  skills: z
    .array(z.string().trim().min(1).max(40))
    .min(1, "Add at least one mentoring skill.")
    .max(15),
  sessionFeeCents: z.number().int().min(0).max(10_000_000),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).default("INR"),
});

export const createBookingSchema = z.object({
  mentorId: idParamSchema,
  topic: z.string().trim().min(2, "Session topic is required.").max(160),
  scheduledDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format."),
  timeSlot: z.string().trim().min(3, "Time slot is required.").max(64),
  notes: z.string().trim().max(1000).optional(),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(["confirmed", "completed", "cancelled"]),
});

export const createEventSchema = z.object({
  title: z.string().trim().min(3, "Event title is required.").max(160),
  description: z
    .string()
    .trim()
    .min(10, "Event description must be at least 10 characters.")
    .max(3000),
  eventType: z.enum(["Virtual", "In-Person", "Hybrid"]),
  displayDate: z.string().trim().min(2, "Event date is required.").max(80),
  displayTime: z.string().trim().min(2, "Event time is required.").max(80),
  location: z.string().trim().min(2, "Location or meeting platform is required.").max(200),
  meetingLink: optionalHttpUrl,
});

export const sendMessageSchema = z.object({
  recipientId: idParamSchema,
  body: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(2000, "Message must be 2,000 characters or fewer."),
});

export const markNotificationReadSchema = z.object({
  notificationId: idParamSchema.optional(),
});

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, "Organization name is required.").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may only contain lowercase letters, numbers, and hyphens.")
    .min(2)
    .max(80)
    .optional()
    .or(z.literal("")),
  industry: z.string().trim().max(80).optional(),
  website: optionalHttpUrl,
  location: z.string().trim().max(120).optional(),
  sizeBand: z
    .enum(["1-10", "11-50", "51-200", "201-1000", "1000+"])
    .optional(),
  description: z
    .string()
    .trim()
    .min(10, "Organization description must be at least 10 characters.")
    .max(2000),
  productsServices: z
    .array(z.string().trim().min(1).max(60))
    .max(15, "List up to 15 products or services.")
    .optional()
    .default([]),
});

export const upsertOrgMemberSchema = z.object({
  userId: idParamSchema,
  role: z.enum(["admin", "recruiter", "member"]),
});

export const createPartnershipSchema = z.object({
  targetOrgId: idParamSchema,
  proposalType: z.enum(["partnership", "vendor", "referral", "joint_venture"]),
  message: z
    .string()
    .trim()
    .min(10, "Proposal message must be at least 10 characters.")
    .max(2000),
});

export const respondPartnershipSchema = z.object({
  status: z.enum(["accepted", "rejected"]),
});

export const createStartupSchema = z.object({
  name: z.string().trim().min(2, "Startup name is required.").max(120),
  category: z.string().trim().min(2, "Category is required.").max(80),
  stage: z.enum([
    "Idea",
    "Pre-seed",
    "Seed",
    "Series A",
    "Series B+",
    "Bootstrapped",
  ]),
  fundingSummary: z.string().trim().max(80).optional(),
  summary: z
    .string()
    .trim()
    .min(10, "Summary must be at least 10 characters.")
    .max(2000),
});

export const resumeReviewSchema = z.object({
  targetRole: z
    .string()
    .trim()
    .min(2, "Target role is required.")
    .max(120, "Target role must be 120 characters or fewer."),
  resumeText: z
    .string()
    .trim()
    .min(50, "Please paste at least 50 characters of resume text.")
    .max(12_000, "Resume text must be 12,000 characters or fewer."),
  jobDescription: z
    .string()
    .trim()
    .max(4_000, "Job description must be 4,000 characters or fewer.")
    .optional(),
});

export const deleteAccountSchema = z.object({
  confirmation: z.literal("DELETE MY ACCOUNT", {
    errorMap: () => ({ message: 'Type "DELETE MY ACCOUNT" to confirm deletion.' }),
  }),
});

export const globalSearchSchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, "Search query is required.")
    .max(120, "Search query must be 120 characters or fewer."),
});
