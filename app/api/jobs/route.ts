import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { createJob, listJobs } from "@/lib/db/repositories/jobs.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { createJobSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    enforceRateLimit(`jobs:read:${getClientIp(req)}`, RATE_LIMIT_PRESETS.readPerIp);
    const viewer = await getAuthenticatedUser();
    const { searchParams } = new URL(req.url);

    const jobs = await listJobs({
      viewerId: viewer?.userId,
      searchQuery: searchParams.get("q")?.trim().slice(0, 120) || undefined,
      employmentType: searchParams.get("type") || undefined,
    });

    return NextResponse.json(
      { jobs, count: jobs.length },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`jobs:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const body = await req.json();
    const input = parseOrThrow(createJobSchema, body);
    const job = await createJob(actor, {
      ...input,
      requirements: input.requirements ?? [],
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "job.created",
      resourceType: "job",
      resourceId: job.id,
      metadata: { company: job.company, employmentType: job.employmentType },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(job, {
      status: 201,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
