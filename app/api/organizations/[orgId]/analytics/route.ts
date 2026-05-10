import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import {
  assertOrgAccess,
  getOrganizationAnalytics,
} from "@/lib/db/repositories/organizations.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import { buildCsvDocument } from "@/lib/security/csv";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { idParamSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ orgId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`orgs:analytics:${actor.userId}`, RATE_LIMIT_PRESETS.readPerIp);
    const { orgId: rawOrgId } = await params;
    const orgId = parseOrThrow(idParamSchema, rawOrgId);

    await assertOrgAccess(orgId, actor, ["owner", "admin", "recruiter"]);
    const analytics = await getOrganizationAnalytics(orgId);

    const { searchParams } = new URL(req.url);
    if (searchParams.get("format") === "csv") {
      const rows: Array<Array<string | number>> = [
        ["Organization", analytics.organizationName],
        ["Generated At", analytics.generatedAt],
        ["Members", analytics.memberCount],
        ["Open Jobs", analytics.openJobsCount],
        ["Total Applications", analytics.totalApplications],
        ["Accepted Partnerships", analytics.partnershipsAccepted],
        ["Pending Partnerships", analytics.partnershipsPending],
        ...Object.entries(analytics.applicationsByStatus).map(([status, count]) => [
          `Applications (${status})`,
          count,
        ]),
      ];
      const csv = buildCsvDocument(["Metric", "Value"], rows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="nexivra-org-${orgId}-analytics.csv"`,
          "x-request-id": requestId,
        },
      });
    }

    return NextResponse.json(analytics, {
      status: 200,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
