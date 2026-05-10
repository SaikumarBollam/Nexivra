import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import {
  assertOrgAccess,
  listOrganizationMembers,
  upsertOrganizationMember,
} from "@/lib/db/repositories/organizations.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import {
  idParamSchema,
  parseOrThrow,
  upsertOrgMemberSchema,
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
    const members = await listOrganizationMembers(orgId);

    return NextResponse.json(
      { members, count: members.length },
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
    const input = parseOrThrow(upsertOrgMemberSchema, body);

    const result = await upsertOrganizationMember(orgId, actor, input.userId, input.role);

    await recordAuditLog({
      actorId: actor.userId,
      action: "organization.member_upserted",
      resourceType: "organization",
      resourceId: orgId,
      metadata: { targetUserId: input.userId, role: input.role },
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
