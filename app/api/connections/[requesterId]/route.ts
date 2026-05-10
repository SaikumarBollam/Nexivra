import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { respondToConnection } from "@/lib/db/repositories/connections.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import {
  connectionRespondSchema,
  idParamSchema,
  parseOrThrow,
} from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ requesterId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`connections:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const { requesterId: rawRequesterId } = await params;
    const requesterId = parseOrThrow(idParamSchema, rawRequesterId);
    const body = await req.json();
    const input = parseOrThrow(connectionRespondSchema, body);

    const result = await respondToConnection(actor, requesterId, input.status);

    await recordAuditLog({
      actorId: actor.userId,
      action: `connection.${input.status}`,
      resourceType: "connection",
      resourceId: requesterId,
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
