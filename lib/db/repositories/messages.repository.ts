import { getSql } from "@/lib/db/client";
import { createNotification } from "@/lib/db/repositories/notifications.repository";
import { getUserById, upsertUserFromAuth } from "@/lib/db/repositories/users.repository";
import { NotFoundError, ValidationError } from "@/lib/http/errors";
import type {
  AuthenticatedUser,
  ConversationSummaryDTO,
  MessageDTO,
} from "@/types/domain";

interface MessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  read_at: Date | string | null;
  created_at: Date | string;
}

interface ConversationRow {
  peer_id: string;
  first_name: string;
  last_name: string;
  profile_photo: string | null;
  body: string;
  created_at: Date | string;
  unread_count: number | string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export async function sendMessage(
  sender: AuthenticatedUser,
  recipientId: string,
  body: string
): Promise<MessageDTO> {
  if (sender.userId === recipientId) {
    throw new ValidationError("You cannot send a direct message to yourself.");
  }

  const recipient = await getUserById(recipientId);
  if (!recipient) {
    throw new NotFoundError("Recipient not found.");
  }

  const sql = getSql();
  await upsertUserFromAuth(sender);
  const id = crypto.randomUUID();

  const raw = await sql`
    INSERT INTO messages (id, sender_id, recipient_id, body)
    VALUES (${id}, ${sender.userId}, ${recipientId}, ${body})
    RETURNING id, sender_id, recipient_id, body, read_at, created_at
  `;
  const row = (raw as MessageRow[])[0];

  await createNotification({
    userId: recipientId,
    kind: "direct_message",
    title: `New message from ${sender.firstName} ${sender.lastName}`,
    body: body.slice(0, 120),
    link: `/?tab=messages&peer=${encodeURIComponent(sender.userId)}`,
  });

  return {
    id: row.id,
    senderId: row.sender_id,
    recipientId: row.recipient_id,
    body: row.body,
    readAt: row.read_at ? toIso(row.read_at) : null,
    createdAt: toIso(row.created_at),
  };
}

export async function listConversations(
  userId: string
): Promise<ConversationSummaryDTO[]> {
  const sql = getSql();
  const raw = await sql`
    WITH ranked AS (
      SELECT
        CASE WHEN sender_id = ${userId} THEN recipient_id ELSE sender_id END AS peer_id,
        body,
        created_at,
        ROW_NUMBER() OVER (
          PARTITION BY CASE WHEN sender_id = ${userId} THEN recipient_id ELSE sender_id END
          ORDER BY created_at DESC
        ) AS rn
      FROM messages
      WHERE sender_id = ${userId} OR recipient_id = ${userId}
    ),
    unread AS (
      SELECT sender_id AS peer_id, COUNT(*)::int AS unread_count
      FROM messages
      WHERE recipient_id = ${userId} AND read_at IS NULL
      GROUP BY sender_id
    )
    SELECT r.peer_id, u.first_name, u.last_name, u.profile_photo,
           r.body, r.created_at, COALESCE(un.unread_count, 0)::int AS unread_count
    FROM ranked r
    JOIN users u ON u.id = r.peer_id
    LEFT JOIN unread un ON un.peer_id = r.peer_id
    WHERE r.rn = 1
    ORDER BY r.created_at DESC
    LIMIT 40
  `;
  return (raw as ConversationRow[]).map((row) => ({
    peerId: row.peer_id,
    peerName: `${row.first_name} ${row.last_name}`.trim(),
    peerPhoto: row.profile_photo || "/default-avator.png",
    lastMessage: row.body,
    lastMessageAt: toIso(row.created_at),
    unreadCount: Number(row.unread_count ?? 0),
  }));
}

export async function listThreadMessages(
  userId: string,
  peerId: string,
  limit = 60
): Promise<{
  peer: { userId: string; name: string; profilePhoto: string };
  messages: MessageDTO[];
}> {
  const peer = await getUserById(peerId);
  if (!peer) {
    throw new NotFoundError("Member not found.");
  }

  const sql = getSql();
  const safeLimit = Math.min(Math.max(limit, 1), 100);

  await sql`
    UPDATE messages
    SET read_at = CURRENT_TIMESTAMP
    WHERE sender_id = ${peerId} AND recipient_id = ${userId} AND read_at IS NULL
  `;

  const raw = await sql`
    SELECT id, sender_id, recipient_id, body, read_at, created_at
    FROM messages
    WHERE (sender_id = ${userId} AND recipient_id = ${peerId})
       OR (sender_id = ${peerId} AND recipient_id = ${userId})
    ORDER BY created_at ASC
    LIMIT ${safeLimit}
  `;

  return {
    peer: {
      userId: peer.userId,
      name: `${peer.firstName} ${peer.lastName}`.trim(),
      profilePhoto: peer.profilePhoto,
    },
    messages: (raw as MessageRow[]).map((row) => ({
      id: row.id,
      senderId: row.sender_id,
      recipientId: row.recipient_id,
      body: row.body,
      readAt: row.read_at ? toIso(row.read_at) : null,
      createdAt: toIso(row.created_at),
    })),
  };
}
