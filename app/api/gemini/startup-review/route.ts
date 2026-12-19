import { NextRequest, NextResponse } from "next/server";
import { runStartupReview } from "@/lib/ai/service";
import { requireAuth } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/config/env";
import { savePitchReview } from "@/lib/db/repositories/startups.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { parseOrThrow, startupReviewSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`ai:startup:${actor.userId}`, RATE_LIMIT_PRESETS.aiPerUser);

    const body = await req.json();
    const input = parseOrThrow(startupReviewSchema, body);

    const result = await runStartupReview(actor, {
      title: input.title,
      elevator: input.elevator,
      market: input.market,
      model: input.model,
    });

    if (isDatabaseConfigured()) {
      await savePitchReview(actor, {
        title: input.title,
        elevatorPitch: input.elevator,
        targetMarket: input.market,
        businessModel: input.model,
        aiReview: result.text,
        model: result.model,
        promptVersion: result.promptVersion,
      });
    }

    return NextResponse.json(
      {
        review: result.text,
        model: result.model,
        promptVersion: result.promptVersion,
        usage: result.usage,
        disclaimer: result.disclaimer,
      },
      {
        status: 200,
        headers: { "x-request-id": requestId },
      }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
