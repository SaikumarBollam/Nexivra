import { NextRequest, NextResponse } from "next/server";
import { assertOwnerOrAdmin, requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { deletePost, getPostById } from "@/lib/db/repositories/posts.repository";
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
    enforceRateLimit(`posts:read:${getClientIp(req)}`, RATE_LIMIT_PRESETS.readPerIp);
    const { postId: rawPostId } = await params;
    const postId = parseOrThrow(idParamSchema, rawPostId);

    const post = await getPostById(postId);
    if (!post) {
      throw new NotFoundError("Post not found.");
    }

    return NextResponse.json(post, {
      status: 200,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`posts:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const { postId: rawPostId } = await params;
    const postId = parseOrThrow(idParamSchema, rawPostId);
    const post = await getPostById(postId);
    if (!post) {
      throw new NotFoundError("Post not found.");
    }

    assertOwnerOrAdmin(post.user.userId, actor);
    await deletePost(postId);

    await recordAuditLog({
      actorId: actor.userId,
      action: "post.deleted",
      resourceType: "post",
      resourceId: postId,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      { message: "Post deleted successfully.", postId },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
