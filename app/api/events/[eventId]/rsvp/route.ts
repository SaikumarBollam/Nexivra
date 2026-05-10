import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { toggleEventRsvp } from "@/lib/db/repositories/events.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { idParamSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`events:rsvp:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const { eventId: rawEventId } = await params;
    const eventId = parseOrThrow(idParamSchema, rawEventId);
    const result = await toggleEventRsvp(eventId, actor);

    await recordAuditLog({
      actorId: actor.userId,
      action: result.registered ? "event.rsvp_added" : "event.rsvp_removed",
      resourceType: "event",
      resourceId: eventId,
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
