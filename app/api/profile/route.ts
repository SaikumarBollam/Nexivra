import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import {
  getUserById,
  updateUserProfile,
  upsertUserFromAuth,
} from "@/lib/db/repositories/users.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { parseOrThrow, updateProfileSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`profile:read:${actor.userId}`, RATE_LIMIT_PRESETS.readPerIp);

    let profile = await getUserById(actor.userId);
    if (!profile) {
      await upsertUserFromAuth(actor);
      profile = await getUserById(actor.userId);
    }

    return NextResponse.json(profile, {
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
    enforceRateLimit(`profile:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const body = await req.json();
    const input = parseOrThrow(updateProfileSchema, body);
    const updated = await updateUserProfile(actor, input);

    await recordAuditLog({
      actorId: actor.userId,
      action: "profile.updated",
      resourceType: "user",
      resourceId: actor.userId,
      metadata: { visibility: updated.visibility },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(updated, {
      status: 200,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
