import { NextRequest, NextResponse } from "next/server";
import { assertOwnerOrAdmin, requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import {
  applyToJob,
  getJobById,
  listApplicationsForJob,
} from "@/lib/db/repositories/jobs.repository";
import { getRequestId, handleApiError, NotFoundError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import {
  applyJobSchema,
  idParamSchema,
  parseOrThrow,
} from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`jobs:read:${actor.userId}`, RATE_LIMIT_PRESETS.readPerIp);

    const { jobId: rawJobId } = await params;
    const jobId = parseOrThrow(idParamSchema, rawJobId);
    const job = await getJobById(jobId);
    if (!job) {
      throw new NotFoundError("Job listing not found.");
    }

    assertOwnerOrAdmin(job.postedBy || "", actor);
    const applications = await listApplicationsForJob(jobId);

    return NextResponse.json(
      { applications, count: applications.length },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`jobs:apply:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const { jobId: rawJobId } = await params;
    const jobId = parseOrThrow(idParamSchema, rawJobId);
    const body = await req.json().catch(() => ({}));
    const input = parseOrThrow(applyJobSchema, body);

    const result = await applyToJob(jobId, actor, {
      resumeUrl: input.resumeUrl || undefined,
      coverNote: input.coverNote,
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "job.applied",
      resourceType: "job_application",
      resourceId: result.id,
      metadata: { jobId },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(result, {
      status: 201,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
