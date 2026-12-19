import { NextRequest, NextResponse } from "next/server";
import { runCareerCoach } from "@/lib/ai/service";
import { requireAuth } from "@/lib/auth/session";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { coachPromptSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`ai:coach:${actor.userId}`, RATE_LIMIT_PRESETS.aiPerUser);

    const body = await req.json();
    const input = parseOrThrow(coachPromptSchema, body);

    const result = await runCareerCoach(actor, {
      prompt: input.prompt,
      context: input.context,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
