import { getSql } from "@/lib/db/client";
import { upsertUserFromAuth } from "@/lib/db/repositories/users.repository";
import { logger } from "@/lib/observability/logger";
import type {
  AuthenticatedUser,
  StartupDTO,
  StartupPitchReviewDTO,
} from "@/types/domain";

interface StartupRow {
  id: string;
  founder_id: string | null;
  first_name: string | null;
  last_name: string | null;
  name: string;
  category: string;
  stage: string;
  funding_summary: string | null;
  summary: string;
  created_at: Date | string;
}

interface PitchReviewRow {
  id: string;
  title: string;
  elevator_pitch: string;
  target_market: string;
  business_model: string | null;
  ai_review: string;
  model: string;
  prompt_version: string;
  created_at: Date | string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export async function listStartups(options: {
  searchQuery?: string;
  stage?: string;
  limit?: number;
}): Promise<StartupDTO[]> {
  const sql = getSql();
  const limit = Math.min(Math.max(options.limit ?? 30, 1), 100);
  const searchPattern = options.searchQuery?.trim()
    ? `%${options.searchQuery.trim()}%`
    : null;
  const stage = options.stage && options.stage !== "all" ? options.stage : null;

  let raw: unknown;
  if (searchPattern && stage) {
    raw = await sql`
      SELECT s.id, s.founder_id, s.name, s.category, s.stage,
             s.funding_summary, s.summary, s.created_at,
             u.first_name, u.last_name
      FROM startups s
      LEFT JOIN users u ON s.founder_id = u.id
      WHERE s.stage = ${stage}
        AND (s.name ILIKE ${searchPattern} OR s.category ILIKE ${searchPattern} OR s.summary ILIKE ${searchPattern})
      ORDER BY s.created_at DESC
      LIMIT ${limit}
    `;
  } else if (searchPattern) {
    raw = await sql`
      SELECT s.id, s.founder_id, s.name, s.category, s.stage,
             s.funding_summary, s.summary, s.created_at,
             u.first_name, u.last_name
      FROM startups s
      LEFT JOIN users u ON s.founder_id = u.id
      WHERE s.name ILIKE ${searchPattern}
         OR s.category ILIKE ${searchPattern}
         OR s.summary ILIKE ${searchPattern}
      ORDER BY s.created_at DESC
      LIMIT ${limit}
    `;
  } else if (stage) {
    raw = await sql`
      SELECT s.id, s.founder_id, s.name, s.category, s.stage,
             s.funding_summary, s.summary, s.created_at,
             u.first_name, u.last_name
      FROM startups s
      LEFT JOIN users u ON s.founder_id = u.id
      WHERE s.stage = ${stage}
      ORDER BY s.created_at DESC
      LIMIT ${limit}
    `;
  } else {
    raw = await sql`
      SELECT s.id, s.founder_id, s.name, s.category, s.stage,
             s.funding_summary, s.summary, s.created_at,
             u.first_name, u.last_name
      FROM startups s
      LEFT JOIN users u ON s.founder_id = u.id
      ORDER BY s.created_at DESC
      LIMIT ${limit}
    `;
  }

  return (raw as StartupRow[]).map((row) => ({
    id: row.id,
    founderId: row.founder_id ?? undefined,
    founderName: row.first_name
      ? `${row.first_name} ${row.last_name || ""}`.trim()
      : "Founder",
    name: row.name,
    category: row.category,
    stage: row.stage,
    fundingSummary: row.funding_summary ?? undefined,
    summary: row.summary,
    createdAt: toIso(row.created_at),
  }));
}

export async function createStartup(
  actor: AuthenticatedUser,
  input: {
    name: string;
    category: string;
    stage: string;
    fundingSummary?: string;
    summary: string;
  }
): Promise<StartupDTO> {
  const sql = getSql();
  await upsertUserFromAuth(actor);
  const id = crypto.randomUUID();

  const raw = await sql`
    INSERT INTO startups (id, founder_id, name, category, stage, funding_summary, summary)
    VALUES (
      ${id},
      ${actor.userId},
      ${input.name},
      ${input.category},
      ${input.stage},
      ${input.fundingSummary || null},
      ${input.summary}
    )
    RETURNING id, created_at
  `;
  const created = (raw as Array<{ id: string; created_at: Date | string }>)[0];

  return {
    id: created.id,
    founderId: actor.userId,
    founderName: `${actor.firstName} ${actor.lastName}`.trim(),
    name: input.name,
    category: input.category,
    stage: input.stage,
    fundingSummary: input.fundingSummary || undefined,
    summary: input.summary,
    createdAt: toIso(created.created_at),
  };
}

export async function savePitchReview(
  actor: AuthenticatedUser,
  input: {
    title: string;
    elevatorPitch: string;
    targetMarket: string;
    businessModel?: string;
    aiReview: string;
    model: string;
    promptVersion: string;
  }
): Promise<void> {
  try {
    const sql = getSql();
    await upsertUserFromAuth(actor);
    await sql`
      INSERT INTO startup_pitch_reviews (
        id, user_id, title, elevator_pitch, target_market, business_model,
        ai_review, model, prompt_version
      )
      VALUES (
        ${crypto.randomUUID()},
        ${actor.userId},
        ${input.title},
        ${input.elevatorPitch},
        ${input.targetMarket},
        ${input.businessModel || null},
        ${input.aiReview},
        ${input.model},
        ${input.promptVersion}
      )
    `;
  } catch (error) {
    logger.warn("Failed to persist startup pitch review", {
      userId: actor.userId,
      title: input.title,
      error,
    });
  }
}

export async function listUserPitchReviews(
  userId: string,
  limit = 15
): Promise<StartupPitchReviewDTO[]> {
  const sql = getSql();
  const safeLimit = Math.min(Math.max(limit, 1), 50);
  const raw = await sql`
    SELECT id, title, elevator_pitch, target_market, business_model,
           ai_review, model, prompt_version, created_at
    FROM startup_pitch_reviews
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
    LIMIT ${safeLimit}
  `;
  return (raw as PitchReviewRow[]).map((row) => ({
    id: row.id,
    title: row.title,
    elevatorPitch: row.elevator_pitch,
    targetMarket: row.target_market,
    businessModel: row.business_model ?? undefined,
    aiReview: row.ai_review,
    model: row.model,
    promptVersion: row.prompt_version,
    createdAt: toIso(row.created_at),
  }));
}
