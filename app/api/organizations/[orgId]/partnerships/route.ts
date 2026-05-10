import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import {
  assertOrgAccess,
  createPartnershipRequest,
  listOrganizationPartnerships,
} from "@/lib/db/repositories/organizations.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import {
  createPartnershipSchema,
  idParamSchema,
  parseOrThrow,
} from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ orgId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`orgs:read:${actor.userId}`, RATE_LIMIT_PRESETS.readPerIp);
    const { orgId: rawOrgId } = await params;
    const orgId = parseOrThrow(idParamSchema, rawOrgId);

    await assertOrgAccess(orgId, actor, ["owner", "admin", "recruiter", "member"]);
    const partnerships = await listOrganizationPartnerships(orgId);

    return NextResponse.json(
      { partnerships, count: partnerships.length },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ orgId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`orgs:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);
    const { orgId: rawOrgId } = await params;
    const orgId = parseOrThrow(idParamSchema, rawOrgId);
    const body = await req.json();
    const input = parseOrThrow(createPartnershipSchema, body);

    const result = await createPartnershipRequest(orgId, actor, input);

    await recordAuditLog({
      actorId: actor.userId,
      action: "organization.partnership_requested",
      resourceType: "organization_partnership",
      resourceId: result.id,
      metadata: { requesterOrgId: orgId, targetOrgId: input.targetOrgId, type: input.proposalType },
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
