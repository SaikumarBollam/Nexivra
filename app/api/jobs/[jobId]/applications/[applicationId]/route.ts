import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { updateApplicationStatus } from "@/lib/db/repositories/jobs.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import {
  idParamSchema,
  parseOrThrow,
  updateApplicationStatusSchema,
} from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string; applicationId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`jobs:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const { jobId: rawJobId, applicationId: rawApplicationId } = await params;
    const jobId = parseOrThrow(idParamSchema, rawJobId);
    const applicationId = parseOrThrow(idParamSchema, rawApplicationId);
    const body = await req.json();
    const input = parseOrThrow(updateApplicationStatusSchema, body);

    const result = await updateApplicationStatus(
      jobId,
      applicationId,
      input.status,
      actor
    );

    await recordAuditLog({
      actorId: actor.userId,
      action: "job_application.status_updated",
      resourceType: "job_application",
      resourceId: applicationId,
      metadata: { jobId, status: input.status },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
