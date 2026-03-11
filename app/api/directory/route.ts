import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { listDirectoryMembers } from "@/lib/db/repositories/users.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    enforceRateLimit(`directory:read:${getClientIp(req)}`, RATE_LIMIT_PRESETS.readPerIp);
    const viewer = await getAuthenticatedUser();
    const { searchParams } = new URL(req.url);

    const q = searchParams.get("q")?.trim().slice(0, 120) || undefined;
    const yearRaw = searchParams.get("year");
    const parsedYear = yearRaw && yearRaw !== "all" ? Number(yearRaw) : undefined;
    const graduationYear =
      parsedYear && Number.isInteger(parsedYear) && parsedYear >= 1950 && parsedYear <= 2035
        ? parsedYear
        : undefined;

    const members = await listDirectoryMembers({
      viewerId: viewer?.userId,
      searchQuery: q,
      graduationYear,
    });

    return NextResponse.json(
      { members, count: members.length },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
