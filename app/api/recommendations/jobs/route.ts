import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { getRecommendedJobsForUser } from "@/lib/db/repositories/search.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceDistributedRateLimit,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    await enforceDistributedRateLimit(
      `recs:jobs:${actor.userId}`,
      RATE_LIMIT_PRESETS.readPerIp
    );

    const matches = await getRecommendedJobsForUser(actor.userId, 10);
    return NextResponse.json(
      { matches, count: matches.length },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
