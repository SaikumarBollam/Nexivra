import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import {
  createOrganization,
  listOrganizations,
} from "@/lib/db/repositories/organizations.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { createOrganizationSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    enforceRateLimit(`orgs:read:${getClientIp(req)}`, RATE_LIMIT_PRESETS.readPerIp);
    const viewer = await getAuthenticatedUser();
    const { searchParams } = new URL(req.url);

    const organizations = await listOrganizations({
      viewerId: viewer?.userId,
      searchQuery: searchParams.get("q")?.trim().slice(0, 120) || undefined,
      industry: searchParams.get("industry")?.trim().slice(0, 80) || undefined,
    });

    return NextResponse.json(
      { organizations, count: organizations.length },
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
    enforceRateLimit(`orgs:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const body = await req.json();
    const input = parseOrThrow(createOrganizationSchema, body);
    const org = await createOrganization(actor, {
      ...input,
      slug: input.slug || undefined,
      website: input.website || undefined,
      productsServices: input.productsServices ?? [],
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "organization.created",
      resourceType: "organization",
      resourceId: org.id,
      metadata: { slug: org.slug },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(org, {
      status: 201,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
