import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { isBillingConfigured } from "@/lib/config/env";
import { countUserAIUsageToday } from "@/lib/db/repositories/audit.repository";
import { getUserSubscription } from "@/lib/db/repositories/subscriptions.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`billing:read:${actor.userId}`, RATE_LIMIT_PRESETS.readPerIp);

    const [subscription, usageToday] = await Promise.all([
      getUserSubscription(actor.userId),
      countUserAIUsageToday(actor.userId),
    ]);

    return NextResponse.json(
      {
        subscription,
        usageToday,
        billingConfigured: isBillingConfigured(),
      },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
