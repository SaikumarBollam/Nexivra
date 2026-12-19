import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import {
  listMentors,
  upsertMentorProfile,
} from "@/lib/db/repositories/mentorship.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { parseOrThrow, upsertMentorSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    enforceRateLimit(`mentors:read:${getClientIp(req)}`, RATE_LIMIT_PRESETS.readPerIp);
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim().slice(0, 120) || undefined;

    const mentors = await listMentors({ searchQuery: q });
    return NextResponse.json(
      { mentors, count: mentors.length },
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
    enforceRateLimit(`mentors:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const body = await req.json();
    const input = parseOrThrow(upsertMentorSchema, body);
    const mentor = await upsertMentorProfile(actor, {
      ...input,
      currency: input.currency ?? "INR",
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "mentor.profile_upserted",
      resourceType: "mentor",
      resourceId: actor.userId,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(mentor, {
      status: 200,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
