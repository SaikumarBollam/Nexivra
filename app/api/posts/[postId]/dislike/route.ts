import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { removeLike } from "@/lib/db/repositories/posts.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { idParamSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    // Always derive actor identity from verified server session (prevents IDOR)
    const actor = await requireAuth();
    enforceRateLimit(`likes:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const { postId: rawPostId } = await params;
    const postId = parseOrThrow(idParamSchema, rawPostId);
    const likes = await removeLike(postId, actor.userId);

    return NextResponse.json(
      { message: "Post unliked successfully.", likes, count: likes.length },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
