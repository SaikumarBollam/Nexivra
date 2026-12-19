import { getSql } from "@/lib/db/client";
import { createNotification } from "@/lib/db/repositories/notifications.repository";
import { getUserById, upsertUserFromAuth } from "@/lib/db/repositories/users.repository";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/http/errors";
import type { AuthenticatedUser, ConnectionRequestDTO } from "@/types/domain";

interface ConnectionRequestRow {
  requester_id: string;
  first_name: string;
  last_name: string;
  profile_photo: string | null;
  headline: string | null;
  company: string | null;
  created_at: Date | string;
}

interface ExistingConnectionRow {
  requester_id: string;
  recipient_id: string;
  status: string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export async function requestConnection(
  actor: AuthenticatedUser,
  recipientId: string
): Promise<{ status: "pending" }> {
  if (actor.userId === recipientId) {
    throw new ValidationError("You cannot send a connection request to yourself.");
  }

  const recipient = await getUserById(recipientId);
  if (!recipient) {
    throw new NotFoundError("Member not found.");
  }

  const sql = getSql();
  await upsertUserFromAuth(actor);

  const existingRaw = await sql`
    SELECT requester_id, recipient_id, status
    FROM connections
    WHERE (requester_id = ${actor.userId} AND recipient_id = ${recipientId})
       OR (requester_id = ${recipientId} AND recipient_id = ${actor.userId})
    LIMIT 1
  `;
  const existing = (existingRaw as ExistingConnectionRow[])[0];

  if (existing) {
    if (existing.status === "accepted") {
      throw new ConflictError("You are already connected with this member.");
    }
    if (existing.status === "pending") {
      throw new ConflictError("A connection request is already pending.");
    }
    if (existing.status === "blocked") {
      throw new ConflictError("Unable to send connection request.");
    }
    // Re-open rejected request cleanly
    await sql`
      DELETE FROM connections
      WHERE requester_id = ${existing.requester_id} AND recipient_id = ${existing.recipient_id}
    `;
  }

  await sql`
    INSERT INTO connections (requester_id, recipient_id, status, created_at, updated_at)
    VALUES (${actor.userId}, ${recipientId}, 'pending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `;

  await createNotification({
    userId: recipientId,
    kind: "connection_request",
    title: `${actor.firstName} ${actor.lastName} sent you a connection request`,
    link: "/?tab=directory",
  });

  return { status: "pending" };
}

export async function respondToConnection(
  actor: AuthenticatedUser,
  requesterId: string,
  status: "accepted" | "rejected"
): Promise<{ status: "accepted" | "rejected" }> {
  const sql = getSql();
  const updatedRaw = await sql`
    UPDATE connections
    SET status = ${status}, updated_at = CURRENT_TIMESTAMP
    WHERE requester_id = ${requesterId}
      AND recipient_id = ${actor.userId}
      AND status = 'pending'
    RETURNING requester_id
  `;
  const updated = updatedRaw as Array<{ requester_id: string }>;
  if (updated.length === 0) {
    throw new NotFoundError("Pending connection request not found.");
  }

  if (status === "accepted") {
    await createNotification({
      userId: requesterId,
      kind: "connection_accepted",
      title: `${actor.firstName} ${actor.lastName} accepted your connection request`,
      link: "/?tab=directory",
    });
  }

  return { status };
}

export async function listIncomingConnectionRequests(
  userId: string
): Promise<ConnectionRequestDTO[]> {
  const sql = getSql();
  const raw = await sql`
    SELECT c.requester_id, c.created_at,
           u.first_name, u.last_name, u.profile_photo, u.headline, u.company
    FROM connections c
    JOIN users u ON c.requester_id = u.id
    WHERE c.recipient_id = ${userId} AND c.status = 'pending'
    ORDER BY c.created_at DESC
  `;
  const rows = raw as ConnectionRequestRow[];
  return rows.map((row) => ({
    requesterId: row.requester_id,
    firstName: row.first_name,
    lastName: row.last_name,
    profilePhoto: row.profile_photo || "/default-avator.png",
    headline: row.headline ?? undefined,
    company: row.company ?? undefined,
    createdAt: toIso(row.created_at),
  }));
}
