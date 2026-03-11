import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import {
  createStartup,
  listStartups,
} from "@/lib/db/repositories/startups.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { createStartupSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    enforceRateLimit(`startups:read:${getClientIp(req)}`, RATE_LIMIT_PRESETS.readPerIp);
    const { searchParams } = new URL(req.url);

    const startups = await listStartups({
      searchQuery: searchParams.get("q")?.trim().slice(0, 120) || undefined,
      stage: searchParams.get("stage") || undefined,
    });

    return NextResponse.json(
      { startups, count: startups.length },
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
    enforceRateLimit(`startups:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const body = await req.json();
    const input = parseOrThrow(createStartupSchema, body);
    const startup = await createStartup(actor, input);

    await recordAuditLog({
      actorId: actor.userId,
      action: "startup.created",
      resourceType: "startup",
      resourceId: startup.id,
      metadata: { stage: startup.stage },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(startup, {
      status: 201,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
