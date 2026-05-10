import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import {
  createComment,
  listCommentsByPost,
  postExists,
} from "@/lib/db/repositories/posts.repository";
import { getRequestId, handleApiError, NotFoundError } from "@/lib/http/errors";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import {
  createCommentSchema,
  idParamSchema,
  parseOrThrow,
} from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  const requestId = getRequestId(req);
  try {
    enforceRateLimit(`comments:read:${getClientIp(req)}`, RATE_LIMIT_PRESETS.readPerIp);
    const { postId: rawPostId } = await params;
    const postId = parseOrThrow(idParamSchema, rawPostId);

    const exists = await postExists(postId);
    if (!exists) {
      throw new NotFoundError("Post not found.");
    }

    const comments = await listCommentsByPost(postId);
    return NextResponse.json(
      { comments, count: comments.length },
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
    const actor = await requireAuth();
    enforceRateLimit(`comments:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const { postId: rawPostId } = await params;
    const postId = parseOrThrow(idParamSchema, rawPostId);
    const body = await req.json();
    const input = parseOrThrow(createCommentSchema, body);

    const comment = await createComment({
      postId,
      user: actor,
      textMessage: input.textMessage,
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "comment.created",
      resourceType: "comment",
      resourceId: comment._id,
      metadata: { postId },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(comment, {
      status: 201,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
