import { getSql } from "@/lib/db/client";
import { upsertUserFromAuth } from "@/lib/db/repositories/users.repository";
import { NotFoundError } from "@/lib/http/errors";
import type { AuthenticatedUser, EventDTO, EventType } from "@/types/domain";

interface EventRow {
  id: string;
  host_id: string | null;
  host_first_name: string | null;
  host_last_name: string | null;
  title: string;
  description: string;
  event_type: string;
  display_date: string;
  display_time: string;
  location: string;
  meeting_link: string | null;
  attendees_count: number | string;
  created_at: Date | string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export async function listEvents(options: {
  viewerId?: string;
  eventType?: string;
  searchQuery?: string;
  limit?: number;
}): Promise<EventDTO[]> {
  const sql = getSql();
  const limit = Math.min(Math.max(options.limit ?? 30, 1), 100);
  const searchPattern = options.searchQuery?.trim()
    ? `%${options.searchQuery.trim()}%`
    : null;
  const eventType =
    options.eventType && options.eventType !== "all" ? options.eventType : null;

  let raw: unknown;
  if (searchPattern && eventType) {
    raw = await sql`
      SELECT e.id, e.host_id, e.title, e.description, e.event_type,
             e.display_date, e.display_time, e.location, e.meeting_link, e.created_at,
             u.first_name AS host_first_name, u.last_name AS host_last_name,
             COUNT(r.user_id)::int AS attendees_count
      FROM events e
      LEFT JOIN users u ON e.host_id = u.id
      LEFT JOIN event_rsvps r ON r.event_id = e.id
      WHERE e.event_type = ${eventType}
        AND (e.title ILIKE ${searchPattern} OR e.description ILIKE ${searchPattern} OR e.location ILIKE ${searchPattern})
      GROUP BY e.id, u.first_name, u.last_name
      ORDER BY e.created_at DESC
      LIMIT ${limit}
    `;
  } else if (searchPattern) {
    raw = await sql`
      SELECT e.id, e.host_id, e.title, e.description, e.event_type,
             e.display_date, e.display_time, e.location, e.meeting_link, e.created_at,
             u.first_name AS host_first_name, u.last_name AS host_last_name,
             COUNT(r.user_id)::int AS attendees_count
      FROM events e
      LEFT JOIN users u ON e.host_id = u.id
      LEFT JOIN event_rsvps r ON r.event_id = e.id
      WHERE e.title ILIKE ${searchPattern} OR e.description ILIKE ${searchPattern} OR e.location ILIKE ${searchPattern}
      GROUP BY e.id, u.first_name, u.last_name
      ORDER BY e.created_at DESC
      LIMIT ${limit}
    `;
  } else if (eventType) {
    raw = await sql`
      SELECT e.id, e.host_id, e.title, e.description, e.event_type,
             e.display_date, e.display_time, e.location, e.meeting_link, e.created_at,
             u.first_name AS host_first_name, u.last_name AS host_last_name,
             COUNT(r.user_id)::int AS attendees_count
      FROM events e
      LEFT JOIN users u ON e.host_id = u.id
      LEFT JOIN event_rsvps r ON r.event_id = e.id
      WHERE e.event_type = ${eventType}
      GROUP BY e.id, u.first_name, u.last_name
      ORDER BY e.created_at DESC
      LIMIT ${limit}
    `;
  } else {
    raw = await sql`
      SELECT e.id, e.host_id, e.title, e.description, e.event_type,
             e.display_date, e.display_time, e.location, e.meeting_link, e.created_at,
             u.first_name AS host_first_name, u.last_name AS host_last_name,
             COUNT(r.user_id)::int AS attendees_count
      FROM events e
      LEFT JOIN users u ON e.host_id = u.id
      LEFT JOIN event_rsvps r ON r.event_id = e.id
      GROUP BY e.id, u.first_name, u.last_name
      ORDER BY e.created_at DESC
      LIMIT ${limit}
    `;
  }

  const rows = raw as EventRow[];
  const registeredIds = new Set<string>();

  if (options.viewerId && rows.length > 0) {
    const eventIds = rows.map((row) => row.id);
    const rsvpRaw = await sql`
      SELECT event_id FROM event_rsvps
      WHERE user_id = ${options.viewerId}
        AND event_id = ANY(${eventIds})
    `;
    for (const row of rsvpRaw as Array<{ event_id: string }>) {
      registeredIds.add(row.event_id);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    hostId: row.host_id ?? undefined,
    hostName: row.host_first_name
      ? `${row.host_first_name} ${row.host_last_name || ""}`.trim()
      : "Community Organizer",
    title: row.title,
    description: row.description,
    eventType: row.event_type as EventType,
    displayDate: row.display_date,
    displayTime: row.display_time,
    location: row.location,
    meetingLink: row.meeting_link ?? undefined,
    attendeesCount: Number(row.attendees_count ?? 0),
    isRegistered: registeredIds.has(row.id),
    createdAt: toIso(row.created_at),
  }));
}

export async function createEvent(
  actor: AuthenticatedUser,
  input: {
    title: string;
    description: string;
    eventType: EventType;
    displayDate: string;
    displayTime: string;
    location: string;
    meetingLink?: string;
  }
): Promise<EventDTO> {
  const sql = getSql();
  await upsertUserFromAuth(actor);
  const id = crypto.randomUUID();

  const raw = await sql`
    INSERT INTO events (
      id, host_id, title, description, event_type,
      display_date, display_time, location, meeting_link
    )
    VALUES (
      ${id},
      ${actor.userId},
      ${input.title},
      ${input.description},
      ${input.eventType},
      ${input.displayDate},
      ${input.displayTime},
      ${input.location},
      ${input.meetingLink || null}
    )
    RETURNING id, created_at
  `;
  const created = (raw as Array<{ id: string; created_at: Date | string }>)[0];

  await sql`
    INSERT INTO event_rsvps (event_id, user_id)
    VALUES (${id}, ${actor.userId})
    ON CONFLICT DO NOTHING
  `;

  return {
    id: created.id,
    hostId: actor.userId,
    hostName: `${actor.firstName} ${actor.lastName}`.trim(),
    title: input.title,
    description: input.description,
    eventType: input.eventType,
    displayDate: input.displayDate,
    displayTime: input.displayTime,
    location: input.location,
    meetingLink: input.meetingLink || undefined,
    attendeesCount: 1,
    isRegistered: true,
    createdAt: toIso(created.created_at),
  };
}

export async function toggleEventRsvp(
  eventId: string,
  actor: AuthenticatedUser
): Promise<{ registered: boolean; attendeesCount: number }> {
  const sql = getSql();
  const existsRaw = await sql`
    SELECT id FROM events WHERE id = ${eventId} LIMIT 1
  `;
  if ((existsRaw as Array<{ id: string }>).length === 0) {
    throw new NotFoundError("Event not found.");
  }

  await upsertUserFromAuth(actor);

  const deletedRaw = await sql`
    DELETE FROM event_rsvps
    WHERE event_id = ${eventId} AND user_id = ${actor.userId}
    RETURNING event_id
  `;
  const wasRegistered = (deletedRaw as Array<{ event_id: string }>).length > 0;

  if (!wasRegistered) {
    await sql`
      INSERT INTO event_rsvps (event_id, user_id)
      VALUES (${eventId}, ${actor.userId})
      ON CONFLICT DO NOTHING
    `;
  }

  const countRaw = await sql`
    SELECT COUNT(*)::int AS count FROM event_rsvps WHERE event_id = ${eventId}
  `;
  const count = Number((countRaw as Array<{ count: number | string }>)[0]?.count ?? 0);

  return {
    registered: !wasRegistered,
    attendeesCount: count,
  };
}
