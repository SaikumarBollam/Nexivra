"use server";

import { revalidatePath } from "next/cache";
import { assertOwnerOrAdmin, requireAuth } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/config/env";
import { recordAuditLog } from "@/lib/db/repositories/audit.repository";
import {
  createComment,
  createPost,
  deletePost,
  fetchDatabaseMetrics,
  fetchSidebarStats,
  getPostById,
  listPosts,
  type SidebarStatsDTO,
} from "@/lib/db/repositories/posts.repository";
import { AppError } from "@/lib/http/errors";
import { logger } from "@/lib/observability/logger";
import { uploadValidatedImage } from "@/lib/security/media";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import {
  createCommentSchema,
  createPostSchema,
  idParamSchema,
  parseOrThrow,
} from "@/lib/validation/schemas";
import type {
  ActionResult,
  CommentDTO,
  DatabaseMetricsDTO,
  PaginatedResult,
  PostDTO,
} from "@/types/domain";

function toActionError<T>(error: unknown, fallbackMessage: string): ActionResult<T> {
  if (error instanceof AppError) {
    return {
      success: false,
      error: error.message,
      code: error.code,
    };
  }
  logger.error(fallbackMessage, { error });
  return {
    success: false,
    error: fallbackMessage,
    code: "INTERNAL_ERROR",
  };
}

export async function createPostAction(
  inputText: string,
  selectedFile?: string
): Promise<ActionResult<PostDTO>> {
  try {
    const actor = await requireAuth();
    enforceRateLimit(`posts:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const validated = parseOrThrow(createPostSchema, {
      description: inputText,
      imageDataUrl: selectedFile || "",
    });

    let imageUrl: string | undefined;
    if (validated.imageDataUrl) {
      imageUrl = await uploadValidatedImage(validated.imageDataUrl, actor.userId);
    }

    const post = await createPost({
      user: actor,
      description: validated.description,
      imageUrl,
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "post.created",
      resourceType: "post",
      resourceId: post._id,
      metadata: { hasImage: Boolean(imageUrl), via: "server_action" },
    });

    revalidatePath("/");
    return { success: true, data: post };
  } catch (error) {
    return toActionError(error, "Unable to create post right now.");
  }
}

export async function getFeedPage(
  searchQuery?: string,
  limit = 15
): Promise<PaginatedResult<PostDTO>> {
  if (!isDatabaseConfigured()) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  try {
    return await listPosts({ limit, searchQuery });
  } catch (error) {
    logger.error("Failed to fetch feed page", { error });
    return { items: [], nextCursor: null, hasMore: false };
  }
}

export async function getAllPosts(searchQuery?: string): Promise<PostDTO[]> {
  const page = await getFeedPage(searchQuery, 30);
  return page.items;
}

const EMPTY_SIDEBAR_STATS: SidebarStatsDTO = {
  userCount: 0,
  postCount: 0,
  commentCount: 0,
  likeCount: 0,
  userPostsCount: 0,
  totalLikesReceived: 0,
};

export async function getSidebarStats(userId?: string): Promise<SidebarStatsDTO> {
  if (!isDatabaseConfigured()) {
    return EMPTY_SIDEBAR_STATS;
  }

  try {
    return await fetchSidebarStats(userId);
  } catch (error) {
    logger.error("Failed to fetch sidebar stats", { error });
    return EMPTY_SIDEBAR_STATS;
  }
}

export async function deletePostAction(postId: string): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    enforceRateLimit(`posts:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const validatedPostId = parseOrThrow(idParamSchema, postId);
    const post = await getPostById(validatedPostId);
    if (!post) {
      return { success: false, error: "Post not found.", code: "NOT_FOUND" };
    }

    assertOwnerOrAdmin(post.user.userId, actor);
    await deletePost(validatedPostId);

    await recordAuditLog({
      actorId: actor.userId,
      action: "post.deleted",
      resourceType: "post",
      resourceId: validatedPostId,
      metadata: { via: "server_action" },
    });

    revalidatePath("/");
    return { success: true };
  } catch (error) {
    return toActionError(error, "Unable to delete post right now.");
  }
}

export async function createCommentAction(
  postId: string,
  formData: FormData
): Promise<ActionResult<CommentDTO>> {
  try {
    const actor = await requireAuth();
    enforceRateLimit(`comments:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const validatedPostId = parseOrThrow(idParamSchema, postId);
    const rawText = formData.get("inputText");
    const validated = parseOrThrow(createCommentSchema, {
      textMessage: typeof rawText === "string" ? rawText : "",
    });

    const comment = await createComment({
      postId: validatedPostId,
      user: actor,
      textMessage: validated.textMessage,
    });

    await recordAuditLog({
      actorId: actor.userId,
      action: "comment.created",
      resourceType: "comment",
      resourceId: comment._id,
      metadata: { postId: validatedPostId, via: "server_action" },
    });

    revalidatePath("/");
    return { success: true, data: comment };
  } catch (error) {
    return toActionError(error, "Unable to submit comment right now.");
  }
}

export async function getDatabaseMetrics(): Promise<DatabaseMetricsDTO> {
  const startTime = Date.now();
  if (!isDatabaseConfigured()) {
    return {
      success: false,
      configured: false,
      userCount: 0,
      postCount: 0,
      commentCount: 0,
      likeCount: 0,
      dbLatencyMs: 0,
      totalLatencyMs: Date.now() - startTime,
      timestamp: new Date().toISOString(),
      error: "DATABASE_URL is not configured.",
    };
  }

  try {
    return await fetchDatabaseMetrics();
  } catch (error) {
    logger.error("Failed to fetch database metrics", { error });
    return {
      success: false,
      configured: true,
      userCount: 0,
      postCount: 0,
      commentCount: 0,
      likeCount: 0,
      dbLatencyMs: 0,
      totalLatencyMs: Date.now() - startTime,
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : "Failed to query database.",
    };
  }
}
