import { getSql } from "@/lib/db/client";
import { createNotification } from "@/lib/db/repositories/notifications.repository";
import { upsertUserFromAuth } from "@/lib/db/repositories/users.repository";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/http/errors";
import type {
  ApplicationStatus,
  AuthenticatedUser,
  JobApplicationDTO,
  JobDTO,
} from "@/types/domain";

interface JobRow {
  id: string;
  title: string;
  company: string;
  location: string;
  employment_type: string;
  salary_range: string | null;
  description: string;
  requirements: string[] | null;
  status: string;
  posted_by: string | null;
  poster_first_name: string | null;
  poster_last_name: string | null;
  applicant_count: number | string;
  created_at: Date | string;
}

interface ApplicationRow {
  id: string;
  job_id: string;
  applicant_id: string;
  first_name: string;
  last_name: string;
  profile_photo: string | null;
  headline: string | null;
  resume_url: string | null;
  cover_note: string | null;
  status: string;
  created_at: Date | string;
  updated_at: Date | string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export async function listJobs(options: {
  viewerId?: string;
  searchQuery?: string;
  employmentType?: string;
  limit?: number;
}): Promise<JobDTO[]> {
  const sql = getSql();
  const limit = Math.min(Math.max(options.limit ?? 30, 1), 100);
  const searchPattern = options.searchQuery?.trim()
    ? `%${options.searchQuery.trim()}%`
    : null;
  const employmentType =
    options.employmentType && options.employmentType !== "all"
      ? options.employmentType
      : null;

  let raw: unknown;
  if (searchPattern && employmentType) {
    raw = await sql`
      SELECT j.id, j.title, j.company, j.location, j.employment_type,
             j.salary_range, j.description, j.requirements, j.status,
             j.posted_by, j.created_at,
             u.first_name AS poster_first_name, u.last_name AS poster_last_name,
             COUNT(a.id)::int AS applicant_count
      FROM jobs j
      LEFT JOIN users u ON j.posted_by = u.id
      LEFT JOIN job_applications a ON a.job_id = j.id
      WHERE j.status = 'open'
        AND j.employment_type = ${employmentType}
        AND (
          j.title ILIKE ${searchPattern}
          OR j.company ILIKE ${searchPattern}
          OR j.description ILIKE ${searchPattern}
          OR j.location ILIKE ${searchPattern}
        )
      GROUP BY j.id, u.first_name, u.last_name
      ORDER BY j.created_at DESC
      LIMIT ${limit}
    `;
  } else if (searchPattern) {
    raw = await sql`
      SELECT j.id, j.title, j.company, j.location, j.employment_type,
             j.salary_range, j.description, j.requirements, j.status,
             j.posted_by, j.created_at,
             u.first_name AS poster_first_name, u.last_name AS poster_last_name,
             COUNT(a.id)::int AS applicant_count
      FROM jobs j
      LEFT JOIN users u ON j.posted_by = u.id
      LEFT JOIN job_applications a ON a.job_id = j.id
      WHERE j.status = 'open'
        AND (
          j.title ILIKE ${searchPattern}
          OR j.company ILIKE ${searchPattern}
          OR j.description ILIKE ${searchPattern}
          OR j.location ILIKE ${searchPattern}
        )
      GROUP BY j.id, u.first_name, u.last_name
      ORDER BY j.created_at DESC
      LIMIT ${limit}
    `;
  } else if (employmentType) {
    raw = await sql`
      SELECT j.id, j.title, j.company, j.location, j.employment_type,
             j.salary_range, j.description, j.requirements, j.status,
             j.posted_by, j.created_at,
             u.first_name AS poster_first_name, u.last_name AS poster_last_name,
             COUNT(a.id)::int AS applicant_count
      FROM jobs j
      LEFT JOIN users u ON j.posted_by = u.id
      LEFT JOIN job_applications a ON a.job_id = j.id
      WHERE j.status = 'open' AND j.employment_type = ${employmentType}
      GROUP BY j.id, u.first_name, u.last_name
      ORDER BY j.created_at DESC
      LIMIT ${limit}
    `;
  } else {
    raw = await sql`
      SELECT j.id, j.title, j.company, j.location, j.employment_type,
             j.salary_range, j.description, j.requirements, j.status,
             j.posted_by, j.created_at,
             u.first_name AS poster_first_name, u.last_name AS poster_last_name,
             COUNT(a.id)::int AS applicant_count
      FROM jobs j
      LEFT JOIN users u ON j.posted_by = u.id
      LEFT JOIN job_applications a ON a.job_id = j.id
      WHERE j.status = 'open'
      GROUP BY j.id, u.first_name, u.last_name
      ORDER BY j.created_at DESC
      LIMIT ${limit}
    `;
  }

  const rows = raw as JobRow[];
  const appliedIds = new Set<string>();

  if (options.viewerId && rows.length > 0) {
    const jobIds = rows.map((row) => row.id);
    const appliedRaw = await sql`
      SELECT job_id
      FROM job_applications
      WHERE applicant_id = ${options.viewerId}
        AND job_id = ANY(${jobIds})
    `;
    for (const row of appliedRaw as Array<{ job_id: string }>) {
      appliedIds.add(row.job_id);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location,
    employmentType: row.employment_type,
    salaryRange: row.salary_range ?? undefined,
    description: row.description,
    requirements: row.requirements ?? [],
    status: (row.status as JobDTO["status"]) || "open",
    postedById: row.posted_by ?? undefined,
    posterName: row.poster_first_name
      ? `${row.poster_first_name} ${row.poster_last_name || ""}`.trim()
      : undefined,
    applicantCount: Number(row.applicant_count ?? 0),
    hasApplied: appliedIds.has(row.id),
    isOwner: Boolean(options.viewerId && row.posted_by === options.viewerId),
    createdAt: toIso(row.created_at),
  }));
}

export async function getJobById(jobId: string): Promise<{
  id: string;
  title: string;
  company: string;
  postedBy: string | null;
  status: string;
} | null> {
  const sql = getSql();
  const raw = await sql`
    SELECT id, title, company, posted_by, status
    FROM jobs
    WHERE id = ${jobId}
    LIMIT 1
  `;
  const row = (raw as Array<{
    id: string;
    title: string;
    company: string;
    posted_by: string | null;
    status: string;
  }>)[0];
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    postedBy: row.posted_by,
    status: row.status,
  };
}

export async function createJob(
  actor: AuthenticatedUser,
  input: {
    title: string;
    company: string;
    location: string;
    employmentType: string;
    salaryRange?: string;
    description: string;
    requirements: string[];
  }
): Promise<JobDTO> {
  const sql = getSql();
  await upsertUserFromAuth(actor);

  const id = crypto.randomUUID();
  const raw = await sql`
    INSERT INTO jobs (
      id, posted_by, title, company, location, employment_type,
      salary_range, description, requirements, status
    )
    VALUES (
      ${id},
      ${actor.userId},
      ${input.title},
      ${input.company},
      ${input.location},
      ${input.employmentType},
      ${input.salaryRange || null},
      ${input.description},
      ${input.requirements},
      'open'
    )
    RETURNING id, created_at
  `;
  const created = (raw as Array<{ id: string; created_at: Date | string }>)[0];

  return {
    id: created.id,
    title: input.title,
    company: input.company,
    location: input.location,
    employmentType: input.employmentType,
    salaryRange: input.salaryRange || undefined,
    description: input.description,
    requirements: input.requirements,
    status: "open",
    postedById: actor.userId,
    posterName: `${actor.firstName} ${actor.lastName}`.trim(),
    applicantCount: 0,
    hasApplied: false,
    isOwner: true,
    createdAt: toIso(created.created_at),
  };
}

export async function applyToJob(
  jobId: string,
  actor: AuthenticatedUser,
  input: { resumeUrl?: string; coverNote?: string }
): Promise<{ id: string; status: ApplicationStatus }> {
  const job = await getJobById(jobId);
  if (!job || job.status !== "open") {
    throw new NotFoundError("Open job listing not found.");
  }

  const sql = getSql();
  await upsertUserFromAuth(actor);

  const dupRaw = await sql`
    SELECT id FROM job_applications
    WHERE job_id = ${jobId} AND applicant_id = ${actor.userId}
    LIMIT 1
  `;
  if ((dupRaw as Array<{ id: string }>).length > 0) {
    throw new ConflictError("You have already applied to this position.");
  }

  const id = crypto.randomUUID();
  await sql`
    INSERT INTO job_applications (id, job_id, applicant_id, resume_url, cover_note, status)
    VALUES (
      ${id},
      ${jobId},
      ${actor.userId},
      ${input.resumeUrl || null},
      ${input.coverNote || null},
      'submitted'
    )
  `;

  if (job.postedBy && job.postedBy !== actor.userId) {
    await createNotification({
      userId: job.postedBy,
      kind: "job_application",
      title: `${actor.firstName} ${actor.lastName} applied to ${job.title}`,
      link: "/?tab=jobs",
    });
  }

  return { id, status: "submitted" };
}

export async function listApplicationsForJob(jobId: string): Promise<JobApplicationDTO[]> {
  const sql = getSql();
  const raw = await sql`
    SELECT a.id, a.job_id, a.applicant_id, a.resume_url, a.cover_note,
           a.status, a.created_at, a.updated_at,
           u.first_name, u.last_name, u.profile_photo, u.headline
    FROM job_applications a
    JOIN users u ON a.applicant_id = u.id
    WHERE a.job_id = ${jobId}
    ORDER BY a.created_at DESC
  `;
  return (raw as ApplicationRow[]).map((row) => ({
    id: row.id,
    jobId: row.job_id,
    applicantId: row.applicant_id,
    applicantName: `${row.first_name} ${row.last_name}`.trim(),
    applicantPhoto: row.profile_photo || "/default-avator.png",
    applicantHeadline: row.headline ?? undefined,
    resumeUrl: row.resume_url ?? undefined,
    coverNote: row.cover_note ?? undefined,
    status: row.status as ApplicationStatus,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  }));
}

export async function updateApplicationStatus(
  jobId: string,
  applicationId: string,
  status: ApplicationStatus,
  actor: AuthenticatedUser
): Promise<{ id: string; status: ApplicationStatus }> {
  const job = await getJobById(jobId);
  if (!job) {
    throw new NotFoundError("Job listing not found.");
  }

  const sql = getSql();
  const appRaw = await sql`
    SELECT id, applicant_id, status
    FROM job_applications
    WHERE id = ${applicationId} AND job_id = ${jobId}
    LIMIT 1
  `;
  const app = (appRaw as Array<{ id: string; applicant_id: string; status: string }>)[0];
  if (!app) {
    throw new NotFoundError("Application not found.");
  }

  const isJobOwner = job.postedBy === actor.userId;
  const isApplicant = app.applicant_id === actor.userId;
  const isPrivileged = actor.role === "admin" || actor.role === "moderator";

  if (status === "withdrawn") {
    if (!isApplicant && !isPrivileged) {
      throw new ForbiddenError("Only the applicant may withdraw their application.");
    }
  } else if (!isJobOwner && !isPrivileged) {
    throw new ForbiddenError("Only the job poster or an administrator may update candidate status.");
  }

  await sql`
    UPDATE job_applications
    SET status = ${status}, updated_at = CURRENT_TIMESTAMP
    WHERE id = ${applicationId}
  `;

  if (isJobOwner && app.applicant_id !== actor.userId) {
    await createNotification({
      userId: app.applicant_id,
      kind: "application_status",
      title: `Your application for ${job.title} moved to ${status}`,
      link: "/?tab=jobs",
    });
  }

  return { id: applicationId, status };
}
