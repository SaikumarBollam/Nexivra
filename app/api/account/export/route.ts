import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { exportUserAccountData } from "@/lib/db/repositories/account.repository";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceDistributedRateLimit,
  getClientIp,
} from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    await enforceDistributedRateLimit(`account:export:${actor.userId}`, {
      limit: 5,
      windowMs: 60 * 60 * 1000,
    });

    const data = await exportUserAccountData(actor.userId);
    await recordAuditLog({
      actorId: actor.userId,
      action: "account.data_exported",
      resourceType: "user",
      resourceId: actor.userId,
      ipAddress: getClientIp(req),
    });

    return new NextResponse(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="nexivra-data-export.json"',
        "Cache-Control": "no-store",
        "x-request-id": requestId,
      },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
