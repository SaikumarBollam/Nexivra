import { NextRequest, NextResponse } from "next/server";
import { runResumeReview } from "@/lib/ai/service";
import { requireAuth } from "@/lib/auth/session";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceDistributedRateLimit,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { parseOrThrow, resumeReviewSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    await enforceDistributedRateLimit(
      `ai:resume:${actor.userId}`,
      RATE_LIMIT_PRESETS.aiPerUser
    );

    const body = await req.json();
    const input = parseOrThrow(resumeReviewSchema, body);
    const result = await runResumeReview(actor, input);

    return NextResponse.json(result, {
      status: 200,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
