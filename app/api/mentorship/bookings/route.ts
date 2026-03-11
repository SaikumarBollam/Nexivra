import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import {
  createBooking,
  listMyBookings,
} from "@/lib/db/repositories/mentorship.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { createBookingSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`bookings:read:${actor.userId}`, RATE_LIMIT_PRESETS.readPerIp);

    const bookings = await listMyBookings(actor.userId);
    return NextResponse.json(
      { bookings, count: bookings.length },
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
    enforceRateLimit(`bookings:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const body = await req.json();
    const input = parseOrThrow(createBookingSchema, body);
    const result = await createBooking(actor, input);

    await recordAuditLog({
      actorId: actor.userId,
      action: "mentorship.booking_requested",
      resourceType: "mentorship_booking",
      resourceId: result.id,
      metadata: { mentorId: input.mentorId, scheduledDate: input.scheduledDate },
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
