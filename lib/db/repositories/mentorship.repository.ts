import { getSql } from "@/lib/db/client";
import { createNotification } from "@/lib/db/repositories/notifications.repository";
import { upsertUserFromAuth } from "@/lib/db/repositories/users.repository";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/http/errors";
import type {
  AuthenticatedUser,
  BookingStatus,
  MentorDTO,
  MentorshipBookingDTO,
} from "@/types/domain";

interface MentorRow {
  user_id: string;
  first_name: string;
  last_name: string;
  profile_photo: string | null;
  title: string;
  company: string;
  bio: string;
  skills: string[] | null;
  session_fee_cents: number | string;
  currency: string;
  is_active: boolean;
}

interface BookingRow {
  id: string;
  mentor_id: string;
  mentor_first_name: string;
  mentor_last_name: string;
  mentor_photo: string | null;
  mentee_id: string;
  mentee_first_name: string;
  mentee_last_name: string;
  mentee_photo: string | null;
  topic: string;
  scheduled_date: Date | string;
  time_slot: string;
  notes: string | null;
  status: string;
  created_at: Date | string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toDateString(value: Date | string): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export async function listMentors(options: {
  searchQuery?: string;
  limit?: number;
}): Promise<MentorDTO[]> {
  const sql = getSql();
  const limit = Math.min(Math.max(options.limit ?? 30, 1), 100);
  const searchPattern = options.searchQuery?.trim()
    ? `%${options.searchQuery.trim()}%`
    : null;

  const raw = searchPattern
    ? await sql`
        SELECT m.user_id, m.title, m.company, m.bio, m.skills,
               m.session_fee_cents, m.currency, m.is_active,
               u.first_name, u.last_name, u.profile_photo
        FROM mentors m
        JOIN users u ON m.user_id = u.id
        WHERE m.is_active = TRUE
          AND (
            u.first_name ILIKE ${searchPattern}
            OR u.last_name ILIKE ${searchPattern}
            OR m.title ILIKE ${searchPattern}
            OR m.company ILIKE ${searchPattern}
            OR EXISTS (SELECT 1 FROM unnest(m.skills) s WHERE s ILIKE ${searchPattern})
          )
        ORDER BY m.created_at DESC
        LIMIT ${limit}
      `
    : await sql`
        SELECT m.user_id, m.title, m.company, m.bio, m.skills,
               m.session_fee_cents, m.currency, m.is_active,
               u.first_name, u.last_name, u.profile_photo
        FROM mentors m
        JOIN users u ON m.user_id = u.id
        WHERE m.is_active = TRUE
        ORDER BY m.created_at DESC
        LIMIT ${limit}
      `;

  return (raw as MentorRow[]).map((row) => ({
    userId: row.user_id,
    name: `${row.first_name} ${row.last_name}`.trim(),
    profilePhoto: row.profile_photo || "/default-avator.png",
    title: row.title,
    company: row.company,
    bio: row.bio,
    skills: row.skills ?? [],
    sessionFeeCents: Number(row.session_fee_cents ?? 0),
    currency: row.currency,
    isActive: row.is_active,
  }));
}

export async function upsertMentorProfile(
  actor: AuthenticatedUser,
  input: {
    title: string;
    company: string;
    bio: string;
    skills: string[];
    sessionFeeCents: number;
    currency: string;
  }
): Promise<MentorDTO> {
  const sql = getSql();
  await upsertUserFromAuth(actor);

  await sql`
    INSERT INTO mentors (user_id, title, company, bio, skills, session_fee_cents, currency, is_active)
    VALUES (
      ${actor.userId},
      ${input.title},
      ${input.company},
      ${input.bio},
      ${input.skills},
      ${input.sessionFeeCents},
      ${input.currency},
      TRUE
    )
    ON CONFLICT (user_id) DO UPDATE SET
      title = EXCLUDED.title,
      company = EXCLUDED.company,
      bio = EXCLUDED.bio,
      skills = EXCLUDED.skills,
      session_fee_cents = EXCLUDED.session_fee_cents,
      currency = EXCLUDED.currency,
      is_active = TRUE
  `;

  return {
    userId: actor.userId,
    name: `${actor.firstName} ${actor.lastName}`.trim(),
    profilePhoto: actor.profilePhoto,
    title: input.title,
    company: input.company,
    bio: input.bio,
    skills: input.skills,
    sessionFeeCents: input.sessionFeeCents,
    currency: input.currency,
    isActive: true,
  };
}

export async function createBooking(
  mentee: AuthenticatedUser,
  input: {
    mentorId: string;
    topic: string;
    scheduledDate: string;
    timeSlot: string;
    notes?: string;
  }
): Promise<{ id: string; status: BookingStatus }> {
  if (mentee.userId === input.mentorId) {
    throw new ValidationError("You cannot book a mentorship session with yourself.");
  }

  const sql = getSql();
  const mentorRaw = await sql`
    SELECT user_id FROM mentors
    WHERE user_id = ${input.mentorId} AND is_active = TRUE
    LIMIT 1
  `;
  if ((mentorRaw as Array<{ user_id: string }>).length === 0) {
    throw new NotFoundError("Active mentor profile not found.");
  }

  await upsertUserFromAuth(mentee);
  const id = crypto.randomUUID();

  await sql`
    INSERT INTO mentorship_bookings (
      id, mentor_id, mentee_id, topic, scheduled_date, time_slot, notes, status
    )
    VALUES (
      ${id},
      ${input.mentorId},
      ${mentee.userId},
      ${input.topic},
      ${input.scheduledDate}::date,
      ${input.timeSlot},
      ${input.notes || null},
      'requested'
    )
  `;

  await createNotification({
    userId: input.mentorId,
    kind: "mentorship_booking",
    title: `${mentee.firstName} ${mentee.lastName} requested a session (${input.scheduledDate})`,
    link: "/?tab=mentorship",
  });

  return { id, status: "requested" };
}

export async function listMyBookings(userId: string): Promise<MentorshipBookingDTO[]> {
  const sql = getSql();
  const raw = await sql`
    SELECT b.id, b.mentor_id, b.mentee_id, b.topic, b.scheduled_date,
           b.time_slot, b.notes, b.status, b.created_at,
           um.first_name AS mentor_first_name, um.last_name AS mentor_last_name,
           um.profile_photo AS mentor_photo,
           ue.first_name AS mentee_first_name, ue.last_name AS mentee_last_name,
           ue.profile_photo AS mentee_photo
    FROM mentorship_bookings b
    JOIN users um ON b.mentor_id = um.id
    JOIN users ue ON b.mentee_id = ue.id
    WHERE b.mentor_id = ${userId} OR b.mentee_id = ${userId}
    ORDER BY b.created_at DESC
    LIMIT 50
  `;
  return (raw as BookingRow[]).map((row) => ({
    id: row.id,
    mentorId: row.mentor_id,
    mentorName: `${row.mentor_first_name} ${row.mentor_last_name}`.trim(),
    mentorPhoto: row.mentor_photo || "/default-avator.png",
    menteeId: row.mentee_id,
    menteeName: `${row.mentee_first_name} ${row.mentee_last_name}`.trim(),
    menteePhoto: row.mentee_photo || "/default-avator.png",
    topic: row.topic,
    scheduledDate: toDateString(row.scheduled_date),
    timeSlot: row.time_slot,
    notes: row.notes ?? undefined,
    status: row.status as BookingStatus,
    roleInBooking: row.mentor_id === userId ? "mentor" : "mentee",
    createdAt: toIso(row.created_at),
  }));
}

export async function updateBookingStatus(
  bookingId: string,
  status: "confirmed" | "completed" | "cancelled",
  actor: AuthenticatedUser
): Promise<{ id: string; status: BookingStatus }> {
  const sql = getSql();
  const raw = await sql`
    SELECT id, mentor_id, mentee_id, topic
    FROM mentorship_bookings
    WHERE id = ${bookingId}
    LIMIT 1
  `;
  const booking = (raw as Array<{
    id: string;
    mentor_id: string;
    mentee_id: string;
    topic: string;
  }>)[0];

  if (!booking) {
    throw new NotFoundError("Mentorship booking not found.");
  }

  const isMentor = booking.mentor_id === actor.userId;
  const isMentee = booking.mentee_id === actor.userId;
  const isAdmin = actor.role === "admin" || actor.role === "moderator";

  if (!isMentor && !isMentee && !isAdmin) {
    throw new ForbiddenError("You are not a participant in this mentorship booking.");
  }

  if ((status === "confirmed" || status === "completed") && !isMentor && !isAdmin) {
    throw new ForbiddenError("Only the mentor may confirm or complete a session.");
  }

  await sql`
    UPDATE mentorship_bookings
    SET status = ${status}
    WHERE id = ${bookingId}
  `;

  const counterpartId = isMentor ? booking.mentee_id : booking.mentor_id;
  await createNotification({
    userId: counterpartId,
    kind: "mentorship_status",
    title: `Session "${booking.topic}" marked ${status}`,
    link: "/?tab=mentorship",
  });

  return { id: bookingId, status };
}
