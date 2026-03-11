import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { createEvent, listEvents } from "@/lib/db/repositories/events.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { createEventSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    enforceRateLimit(`events:read:${getClientIp(req)}`, RATE_LIMIT_PRESETS.readPerIp);
    const viewer = await getAuthenticatedUser();
    const { searchParams } = new URL(req.url);

    const events = await listEvents({
      viewerId: viewer?.userId,
      searchQuery: searchParams.get("q")?.trim().slice(0, 120) || undefined,
      eventType: searchParams.get("type") || undefined,
    });

    return NextResponse.json(
      { events, count: events.length },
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
    enforceRateLimit(`events:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const body = await req.json();
    const input = parseOrThrow(createEventSchema, body);
    const event = await createEvent(actor, {
      ...input,
      meetingLink: input.meetingLink || undefined,
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "event.created",
      resourceType: "event",
      resourceId: event.id,
      metadata: { eventType: event.eventType },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(event, {
      status: 201,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
