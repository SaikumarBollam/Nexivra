import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { runGlobalSearch } from "@/lib/db/repositories/search.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceDistributedRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { globalSearchSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    await enforceDistributedRateLimit(
      `search:${getClientIp(req)}`,
      RATE_LIMIT_PRESETS.readPerIp
    );

    const { searchParams } = new URL(req.url);
    const { q } = parseOrThrow(globalSearchSchema, {
      q: searchParams.get("q") ?? "",
    });
    const viewer = await getAuthenticatedUser();

    const results = await runGlobalSearch({
      query: q,
      viewerId: viewer?.userId,
    });

    return NextResponse.json(results, {
      status: 200,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
