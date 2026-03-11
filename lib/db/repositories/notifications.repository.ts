import { getSql } from "@/lib/db/client";
import { logger } from "@/lib/observability/logger";
import type { NotificationDTO } from "@/types/domain";

interface NotificationRow {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: Date | string | null;
  created_at: Date | string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export async function createNotification(input: {
  userId: string;
  kind: string;
  title: string;
  body?: string;
  link?: string;
}): Promise<void> {
  try {
    const sql = getSql();
    await sql`
      INSERT INTO notifications (id, user_id, kind, title, body, link)
      VALUES (
        ${crypto.randomUUID()},
        ${input.userId},
        ${input.kind},
        ${input.title},
        ${input.body ?? null},
        ${input.link ?? null}
      )
    `;
  } catch (error) {
    logger.warn("Failed to create notification", {
      userId: input.userId,
      kind: input.kind,
      error,
    });
  }
}

export async function listNotifications(
  userId: string,
  limit = 25
): Promise<{ notifications: NotificationDTO[]; unreadCount: number }> {
  const sql = getSql();
  const safeLimit = Math.min(Math.max(limit, 1), 50);

  const [rowsRaw, countRaw] = await Promise.all([
    sql`
      SELECT id, kind, title, body, link, read_at, created_at
      FROM notifications
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT ${safeLimit}
    `,
    sql`
      SELECT COUNT(*)::int AS count
      FROM notifications
      WHERE user_id = ${userId} AND read_at IS NULL
    `,
  ]);

  const rows = rowsRaw as NotificationRow[];
  const unreadRows = countRaw as Array<{ count: number | string }>;

  return {
    notifications: rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      title: row.title,
      body: row.body ?? undefined,
      link: row.link ?? undefined,
      readAt: row.read_at ? toIso(row.read_at) : null,
      createdAt: toIso(row.created_at),
    })),
    unreadCount: Number(unreadRows[0]?.count ?? 0),
  };
}

export async function markNotificationsRead(
  userId: string,
  notificationId?: string
): Promise<void> {
  const sql = getSql();
  if (notificationId) {
    await sql`
      UPDATE notifications
      SET read_at = CURRENT_TIMESTAMP
      WHERE id = ${notificationId} AND user_id = ${userId} AND read_at IS NULL
    `;
    return;
  }

  await sql`
    UPDATE notifications
    SET read_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId} AND read_at IS NULL
  `;
}
