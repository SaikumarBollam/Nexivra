import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { updateBookingStatus } from "@/lib/db/repositories/mentorship.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import {
  idParamSchema,
  parseOrThrow,
  updateBookingStatusSchema,
} from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`bookings:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const { bookingId: rawBookingId } = await params;
    const bookingId = parseOrThrow(idParamSchema, rawBookingId);
    const body = await req.json();
    const input = parseOrThrow(updateBookingStatusSchema, body);

    const result = await updateBookingStatus(bookingId, input.status, actor);

    await recordAuditLog({
      actorId: actor.userId,
      action: "mentorship.booking_status_updated",
      resourceType: "mentorship_booking",
      resourceId: bookingId,
      metadata: { status: input.status },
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
