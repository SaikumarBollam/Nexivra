import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import {
  listIncomingConnectionRequests,
  requestConnection,
} from "@/lib/db/repositories/connections.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { connectionRequestSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`connections:read:${actor.userId}`, RATE_LIMIT_PRESETS.readPerIp);

    const requests = await listIncomingConnectionRequests(actor.userId);
    return NextResponse.json(
      { requests, count: requests.length },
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
    enforceRateLimit(`connections:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const body = await req.json();
    const input = parseOrThrow(connectionRequestSchema, body);
    const result = await requestConnection(actor, input.recipientId);

    await recordAuditLog({
      actorId: actor.userId,
      action: "connection.requested",
      resourceType: "connection",
      resourceId: input.recipientId,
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
