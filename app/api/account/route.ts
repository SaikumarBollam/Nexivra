import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { deleteUserAccountData } from "@/lib/db/repositories/account.repository";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceDistributedRateLimit,
  getClientIp,
} from "@/lib/security/rate-limit";
import { deleteAccountSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    await enforceDistributedRateLimit(`account:delete:${actor.userId}`, {
      limit: 3,
      windowMs: 60 * 60 * 1000,
    });

    const body = await req.json();
    parseOrThrow(deleteAccountSchema, body);

    const deleted = await deleteUserAccountData(actor.userId);
    await recordAuditLog({
      actorId: actor.userId,
      action: "account.data_deleted",
      resourceType: "user",
      resourceId: actor.userId,
      metadata: { deleted },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      { deleted, message: "Your Nexivra application data has been deleted." },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
