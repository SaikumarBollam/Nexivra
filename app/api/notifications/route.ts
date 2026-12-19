import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import {
  listNotifications,
  markNotificationsRead,
} from "@/lib/db/repositories/notifications.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import {
  markNotificationReadSchema,
  parseOrThrow,
} from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`notifications:read:${actor.userId}`, RATE_LIMIT_PRESETS.readPerIp);

    const result = await listNotifications(actor.userId);
    return NextResponse.json(result, {
      status: 200,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function PATCH(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`notifications:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const body = await req.json().catch(() => ({}));
    const input = parseOrThrow(markNotificationReadSchema, body);
    await markNotificationsRead(actor.userId, input.notificationId);

    return NextResponse.json(
      { ok: true },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
