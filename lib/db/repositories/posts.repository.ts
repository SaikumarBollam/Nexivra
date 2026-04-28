import { getSql } from "@/lib/db/client";
import { upsertUserFromAuth } from "@/lib/db/repositories/users.repository";
import { NotFoundError } from "@/lib/http/errors";
import type {
  AuthenticatedUser,
  CommentDTO,
  DatabaseMetricsDTO,
  PaginatedResult,
  PostDTO,
} from "@/types/domain";

interface PostRow {
  id: string;
  description: string;
  image_url: string | null;
  created_at: Date | string;
  updated_at: Date | string;
  user_id: string;
  first_name: string;
  last_name: string;
  profile_photo: string | null;
}

interface CommentRow {
  id: string;
  post_id: string;
  text_message: string;
  created_at: Date | string;
  updated_at: Date | string;
  user_id: string;
  first_name: string;
  last_name: string;
  profile_photo: string | null;
}

interface LikeRow {
  post_id: string;
  user_id: string;
}

interface CountRow {
  count: string | number;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapCommentRow(row: CommentRow): CommentDTO {
  return {
    _id: row.id,
    postId: row.post_id,
    textMessage: row.text_message,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
    user: {
      userId: row.user_id,
      firstName: row.first_name,
      lastName: row.last_name,
      profilePhoto: row.profile_photo || "/default-avator.png",
    },
  };
}

function mapPostRow(
  row: PostRow,
  likes: string[],
  comments: CommentDTO[]
): PostDTO {
  return {
    _id: row.id,
    description: row.description,
    imageUrl: row.image_url || undefined,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
    user: {
      userId: row.user_id,
      firstName: row.first_name,
      lastName: row.last_name,
      profilePhoto: row.profile_photo || "/default-avator.png",
    },
    likes,
    comments,
  };
}

export interface ListPostsOptions {
  limit?: number;
  cursor?: string;
  searchQuery?: string;
}

export async function listPosts(
  options: ListPostsOptions = {}
): Promise<PaginatedResult<PostDTO>> {
  const sql = getSql();
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 50);
  const fetchLimit = limit + 1;
  const cursorDate = options.cursor ? new Date(options.cursor) : null;
  const searchPattern = options.searchQuery?.trim()
    ? `%${options.searchQuery.trim()}%`
    : null;

  let postRows: PostRow[];

  if (cursorDate && searchPattern) {
    postRows = (await sql`
      SELECT p.id, p.description, p.image_url, p.created_at, p.updated_at,
             u.id AS user_id, u.first_name, u.last_name, u.profile_photo
      FROM posts p
      JOIN users u ON p.user_id = u.id
      WHERE p.created_at < ${cursorDate}
        AND (
          p.description ILIKE ${searchPattern}
          OR u.first_name ILIKE ${searchPattern}
          OR u.last_name ILIKE ${searchPattern}
        )
      ORDER BY p.created_at DESC
      LIMIT ${fetchLimit}
    `) as PostRow[];
  } else if (cursorDate) {
    postRows = (await sql`
      SELECT p.id, p.description, p.image_url, p.created_at, p.updated_at,
             u.id AS user_id, u.first_name, u.last_name, u.profile_photo
      FROM posts p
      JOIN users u ON p.user_id = u.id
      WHERE p.created_at < ${cursorDate}
      ORDER BY p.created_at DESC
      LIMIT ${fetchLimit}
    `) as PostRow[];
  } else if (searchPattern) {
    postRows = (await sql`
      SELECT p.id, p.description, p.image_url, p.created_at, p.updated_at,
             u.id AS user_id, u.first_name, u.last_name, u.profile_photo
      FROM posts p
      JOIN users u ON p.user_id = u.id
      WHERE p.description ILIKE ${searchPattern}
         OR u.first_name ILIKE ${searchPattern}
         OR u.last_name ILIKE ${searchPattern}
      ORDER BY p.created_at DESC
      LIMIT ${fetchLimit}
    `) as PostRow[];
  } else {
    postRows = (await sql`
      SELECT p.id, p.description, p.image_url, p.created_at, p.updated_at,
             u.id AS user_id, u.first_name, u.last_name, u.profile_photo
      FROM posts p
      JOIN users u ON p.user_id = u.id
      ORDER BY p.created_at DESC
      LIMIT ${fetchLimit}
    `) as PostRow[];
  }

  const hasMore = postRows.length > limit;
  const pageRows = hasMore ? postRows.slice(0, limit) : postRows;

  if (pageRows.length === 0) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  const postIds = pageRows.map((row) => row.id);

  // Batch-load likes and comments strictly for the visible page (avoids full-table scans)
  const [likeRowsRaw, commentRowsRaw] = await Promise.all([
    sql`
      SELECT post_id, user_id
      FROM likes
      WHERE post_id = ANY(${postIds})
    `,
    sql`
      SELECT c.id, c.post_id, c.text_message, c.created_at, c.updated_at,
             u.id AS user_id, u.first_name, u.last_name, u.profile_photo
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.post_id = ANY(${postIds})
      ORDER BY c.created_at DESC
    `,
  ]);
  const likeRows = likeRowsRaw as LikeRow[];
  const commentRows = commentRowsRaw as CommentRow[];

  const likesMap = new Map<string, string[]>();
  for (const like of likeRows) {
    const existing = likesMap.get(like.post_id);
    if (existing) {
      existing.push(like.user_id);
    } else {
      likesMap.set(like.post_id, [like.user_id]);
    }
  }

  const commentsMap = new Map<string, CommentDTO[]>();
  for (const comment of commentRows) {
    const mapped = mapCommentRow(comment);
    const existing = commentsMap.get(comment.post_id);
    if (existing) {
      existing.push(mapped);
    } else {
      commentsMap.set(comment.post_id, [mapped]);
    }
  }

  const items = pageRows.map((row) =>
    mapPostRow(row, likesMap.get(row.id) ?? [], commentsMap.get(row.id) ?? [])
  );

  const lastItem = items[items.length - 1];
  return {
    items,
    nextCursor: hasMore && lastItem ? lastItem.createdAt : null,
    hasMore,
  };
}

export async function getPostById(postId: string): Promise<PostDTO | null> {
  const sql = getSql();
  const rows = (await sql`
    SELECT p.id, p.description, p.image_url, p.created_at, p.updated_at,
           u.id AS user_id, u.first_name, u.last_name, u.profile_photo
    FROM posts p
    JOIN users u ON p.user_id = u.id
    WHERE p.id = ${postId}
    LIMIT 1
  `) as PostRow[];

  const row = rows[0];
  if (!row) return null;

  const [likes, comments] = await Promise.all([
    getPostLikes(postId),
    listCommentsByPost(postId),
  ]);

  return mapPostRow(row, likes, comments);
}

export async function createPost(params: {
  user: AuthenticatedUser;
  description: string;
  imageUrl?: string | null;
}): Promise<PostDTO> {
  const sql = getSql();
  await upsertUserFromAuth(params.user);

  const id = crypto.randomUUID();
  const rows = (await sql`
    INSERT INTO posts (id, description, user_id, image_url, created_at, updated_at)
    VALUES (
      ${id},
      ${params.description},
      ${params.user.userId},
      ${params.imageUrl ?? null},
      CURRENT_TIMESTAMP,
      CURRENT_TIMESTAMP
    )
    RETURNING id, description, image_url, created_at, updated_at
  `) as Array<{
    id: string;
    description: string;
    image_url: string | null;
    created_at: Date | string;
    updated_at: Date | string;
  }>;

  const created = rows[0];
  return {
    _id: created.id,
    description: created.description,
    imageUrl: created.image_url || undefined,
    createdAt: toIsoString(created.created_at),
    updatedAt: toIsoString(created.updated_at),
    user: {
      userId: params.user.userId,
      firstName: params.user.firstName,
      lastName: params.user.lastName,
      profilePhoto: params.user.profilePhoto,
    },
    likes: [],
    comments: [],
  };
}

export async function deletePost(postId: string): Promise<boolean> {
  const sql = getSql();
  const rows = (await sql`
    DELETE FROM posts
    WHERE id = ${postId}
    RETURNING id
  `) as Array<{ id: string }>;
  return rows.length > 0;
}

export async function postExists(postId: string): Promise<boolean> {
  const sql = getSql();
  const rows = (await sql`
    SELECT 1 AS exists
    FROM posts
    WHERE id = ${postId}
    LIMIT 1
  `) as Array<{ exists: number }>;
  return rows.length > 0;
}

export async function getPostLikes(postId: string): Promise<string[]> {
  const sql = getSql();
  const rows = (await sql`
    SELECT user_id
    FROM likes
    WHERE post_id = ${postId}
  `) as Array<{ user_id: string }>;
  return rows.map((row) => row.user_id);
}

export async function addLike(
  postId: string,
  user: AuthenticatedUser
): Promise<string[]> {
  const sql = getSql();
  const exists = await postExists(postId);
  if (!exists) {
    throw new NotFoundError("Post not found.");
  }

  await upsertUserFromAuth(user);
  await sql`
    INSERT INTO likes (post_id, user_id)
    VALUES (${postId}, ${user.userId})
    ON CONFLICT (post_id, user_id) DO NOTHING
  `;
  return getPostLikes(postId);
}

export async function removeLike(
  postId: string,
  userId: string
): Promise<string[]> {
  const sql = getSql();
  const exists = await postExists(postId);
  if (!exists) {
    throw new NotFoundError("Post not found.");
  }

  await sql`
    DELETE FROM likes
    WHERE post_id = ${postId} AND user_id = ${userId}
  `;
  return getPostLikes(postId);
}

export async function listCommentsByPost(postId: string): Promise<CommentDTO[]> {
  const sql = getSql();
  const rows = (await sql`
    SELECT c.id, c.post_id, c.text_message, c.created_at, c.updated_at,
           u.id AS user_id, u.first_name, u.last_name, u.profile_photo
    FROM comments c
    JOIN users u ON c.user_id = u.id
    WHERE c.post_id = ${postId}
    ORDER BY c.created_at DESC
  `) as CommentRow[];

  return rows.map(mapCommentRow);
}

export async function createComment(params: {
  postId: string;
  user: AuthenticatedUser;
  textMessage: string;
}): Promise<CommentDTO> {
  const sql = getSql();
  const exists = await postExists(params.postId);
  if (!exists) {
    throw new NotFoundError("Post not found.");
  }

  await upsertUserFromAuth(params.user);
  const id = crypto.randomUUID();
  const rows = (await sql`
    INSERT INTO comments (id, post_id, user_id, text_message, created_at, updated_at)
    VALUES (
      ${id},
      ${params.postId},
      ${params.user.userId},
      ${params.textMessage},
      CURRENT_TIMESTAMP,
      CURRENT_TIMESTAMP
    )
    RETURNING id, post_id, text_message, created_at, updated_at
  `) as Array<{
    id: string;
    post_id: string;
    text_message: string;
    created_at: Date | string;
    updated_at: Date | string;
  }>;

  const created = rows[0];
  return {
    _id: created.id,
    postId: created.post_id,
    textMessage: created.text_message,
    createdAt: toIsoString(created.created_at),
    updatedAt: toIsoString(created.updated_at),
    user: {
      userId: params.user.userId,
      firstName: params.user.firstName,
      lastName: params.user.lastName,
      profilePhoto: params.user.profilePhoto,
    },
  };
}

export async function fetchDatabaseMetrics(): Promise<DatabaseMetricsDTO> {
  const startTime = Date.now();
  const sql = getSql();
  const queryStart = Date.now();

  const [usersRaw, postsRaw, commentsRaw, likesRaw] = await Promise.all([
    sql`SELECT COUNT(*)::int AS count FROM users`,
    sql`SELECT COUNT(*)::int AS count FROM posts`,
    sql`SELECT COUNT(*)::int AS count FROM comments`,
    sql`SELECT COUNT(*)::int AS count FROM likes`,
  ]);
  const usersRes = usersRaw as CountRow[];
  const postsRes = postsRaw as CountRow[];
  const commentsRes = commentsRaw as CountRow[];
  const likesRes = likesRaw as CountRow[];

  const dbLatencyMs = Date.now() - queryStart;

  return {
    success: true,
    configured: true,
    userCount: Number(usersRes[0]?.count ?? 0),
    postCount: Number(postsRes[0]?.count ?? 0),
    commentCount: Number(commentsRes[0]?.count ?? 0),
    likeCount: Number(likesRes[0]?.count ?? 0),
    dbLatencyMs,
    totalLatencyMs: Date.now() - startTime,
    timestamp: new Date().toISOString(),
  };
}

export interface SidebarStatsDTO {
  userCount: number;
  postCount: number;
  commentCount: number;
  likeCount: number;
  userPostsCount: number;
  totalLikesReceived: number;
}

export async function fetchSidebarStats(
  userId?: string
): Promise<SidebarStatsDTO> {
  const sql = getSql();

  const [usersRaw, postsRaw, commentsRaw, likesRaw, userPostsRaw, userLikesRaw] =
    await Promise.all([
      sql`SELECT COUNT(*)::int AS count FROM users`,
      sql`SELECT COUNT(*)::int AS count FROM posts`,
      sql`SELECT COUNT(*)::int AS count FROM comments`,
      sql`SELECT COUNT(*)::int AS count FROM likes`,
      userId
        ? sql`SELECT COUNT(*)::int AS count FROM posts WHERE user_id = ${userId}`
        : Promise.resolve([]),
      userId
        ? sql`
            SELECT COUNT(*)::int AS count
            FROM likes l
            JOIN posts p ON l.post_id = p.id
            WHERE p.user_id = ${userId}
          `
        : Promise.resolve([]),
    ]);

  const usersRes = usersRaw as CountRow[];
  const postsRes = postsRaw as CountRow[];
  const commentsRes = commentsRaw as CountRow[];
  const likesRes = likesRaw as CountRow[];
  const userPostsRes = userPostsRaw as CountRow[];
  const userLikesRes = userLikesRaw as CountRow[];

  return {
    userCount: Number(usersRes[0]?.count ?? 0),
    postCount: Number(postsRes[0]?.count ?? 0),
    commentCount: Number(commentsRes[0]?.count ?? 0),
    likeCount: Number(likesRes[0]?.count ?? 0),
    userPostsCount: Number(userPostsRes[0]?.count ?? 0),
    totalLikesReceived: Number(userLikesRes[0]?.count ?? 0),
  };
}
