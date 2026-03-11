import { getSql } from "@/lib/db/client";
import { getUserSubscription } from "@/lib/db/repositories/subscriptions.repository";
import { getUserById } from "@/lib/db/repositories/users.repository";
import type { AccountExportDTO } from "@/types/domain";

export async function exportUserAccountData(
  userId: string
): Promise<AccountExportDTO> {
  const sql = getSql();

  const [
    profile,
    subscription,
    posts,
    comments,
    connections,
    jobApplications,
    mentorshipBookings,
    eventRsvps,
    messages,
    startupPitchReviews,
    aiUsageLogs,
  ] = await Promise.all([
    getUserById(userId),
    getUserSubscription(userId),
    sql`SELECT id, description, image_url, created_at, updated_at FROM posts WHERE user_id = ${userId} ORDER BY created_at DESC`,
    sql`SELECT id, post_id, text_message, created_at FROM comments WHERE user_id = ${userId} ORDER BY created_at DESC`,
    sql`SELECT requester_id, recipient_id, status, created_at FROM connections WHERE requester_id = ${userId} OR recipient_id = ${userId}`,
    sql`SELECT id, job_id, resume_url, cover_note, status, created_at FROM job_applications WHERE applicant_id = ${userId}`,
    sql`SELECT id, mentor_id, mentee_id, topic, scheduled_date, time_slot, status, created_at FROM mentorship_bookings WHERE mentor_id = ${userId} OR mentee_id = ${userId}`,
    sql`SELECT event_id, created_at FROM event_rsvps WHERE user_id = ${userId}`,
    sql`SELECT id, sender_id, recipient_id, body, read_at, created_at FROM messages WHERE sender_id = ${userId} OR recipient_id = ${userId} ORDER BY created_at DESC`,
    sql`SELECT id, title, elevator_pitch, target_market, business_model, ai_review, model, prompt_version, created_at FROM startup_pitch_reviews WHERE user_id = ${userId} ORDER BY created_at DESC`,
    sql`SELECT id, feature, provider, model, prompt_version, total_tokens, latency_ms, status, created_at FROM ai_usage_logs WHERE user_id = ${userId} ORDER BY created_at DESC`,
  ]);

  return {
    exportedAt: new Date().toISOString(),
    userId,
    profile,
    subscription,
    posts: posts as unknown[],
    comments: comments as unknown[],
    connections: connections as unknown[],
    jobApplications: jobApplications as unknown[],
    mentorshipBookings: mentorshipBookings as unknown[],
    eventRsvps: eventRsvps as unknown[],
    messages: messages as unknown[],
    startupPitchReviews: startupPitchReviews as unknown[],
    aiUsageLogs: aiUsageLogs as unknown[],
  };
}

export async function deleteUserAccountData(userId: string): Promise<boolean> {
  const sql = getSql();
  await sql`
    DELETE FROM subscriptions
    WHERE owner_type = 'user' AND owner_id = ${userId}
  `;
  const raw = await sql`
    DELETE FROM users
    WHERE id = ${userId}
    RETURNING id
  `;
  return (raw as Array<{ id: string }>).length > 0;
}
