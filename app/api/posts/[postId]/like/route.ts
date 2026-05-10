import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import {
  addLike,
  getPostLikes,
  postExists,
} from "@/lib/db/repositories/posts.repository";
import { getRequestId, handleApiError, NotFoundError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import { idParamSchema, parseOrThrow } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    enforceRateLimit(`likes:read:${getClientIp(req)}`, RATE_LIMIT_PRESETS.readPerIp);
    const { postId: rawPostId } = await params;
    const postId = parseOrThrow(idParamSchema, rawPostId);

    const exists = await postExists(postId);
    if (!exists) {
      throw new NotFoundError("Post not found.");
    }

    const likes = await getPostLikes(postId);
    return NextResponse.json(
      { likes, count: likes.length },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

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
    const likes = await addLike(postId, actor);

    return NextResponse.json(
      { message: "Post liked successfully.", likes, count: likes.length },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
