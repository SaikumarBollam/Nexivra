import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import { createPost, listPosts } from "@/lib/db/repositories/posts.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import { uploadValidatedImage } from "@/lib/security/media";
import {
  enforceRateLimit,
  getClientIp,
  RATE_LIMIT_PRESETS,
} from "@/lib/security/rate-limit";
import {
  createPostSchema,
  paginationSchema,
  parseOrThrow,
} from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    enforceRateLimit(`posts:read:${getClientIp(req)}`, RATE_LIMIT_PRESETS.readPerIp);

    const { searchParams } = new URL(req.url);
    const params = parseOrThrow(paginationSchema, {
      limit: searchParams.get("limit") ?? undefined,
      cursor: searchParams.get("cursor") ?? undefined,
      q: searchParams.get("q") ?? undefined,
    });

    const result = await listPosts({
      limit: params.limit,
      cursor: params.cursor,
      searchQuery: params.q,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`posts:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const body = await req.json();
    const input = parseOrThrow(createPostSchema, body);

    let imageUrl: string | undefined;
    if (input.imageDataUrl) {
      imageUrl = await uploadValidatedImage(input.imageDataUrl, actor.userId);
    }

    const post = await createPost({
      user: actor,
      description: input.description,
      imageUrl,
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "post.created",
      resourceType: "post",
      resourceId: post._id,
      metadata: { hasImage: Boolean(imageUrl) },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(post, {
      status: 201,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
