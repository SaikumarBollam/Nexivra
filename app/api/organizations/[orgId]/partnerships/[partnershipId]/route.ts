import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { respondToPartnership } from "@/lib/db/repositories/organizations.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import {
  idParamSchema,
  parseOrThrow,
  respondPartnershipSchema,
} from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ orgId: string; partnershipId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`orgs:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const { orgId: rawOrgId, partnershipId: rawPartnershipId } = await params;
    const orgId = parseOrThrow(idParamSchema, rawOrgId);
    const partnershipId = parseOrThrow(idParamSchema, rawPartnershipId);
    const body = await req.json();
    const input = parseOrThrow(respondPartnershipSchema, body);

    const result = await respondToPartnership(orgId, partnershipId, input.status, actor);

    await recordAuditLog({
      actorId: actor.userId,
      action: `organization.partnership_${input.status}`,
      resourceType: "organization_partnership",
      resourceId: partnershipId,
      metadata: { orgId },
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
