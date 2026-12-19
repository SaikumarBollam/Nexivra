import { getSql } from "@/lib/db/client";
import type {
  AuthenticatedUser,
  ConnectionStatus,
  DirectoryMemberDTO,
  ProfileVisibility,
  UserProfile,
  UserRole,
} from "@/types/domain";

interface UserRow {
  id: string;
  first_name: string;
  last_name: string;
  username: string | null;
  email: string | null;
  profile_photo: string | null;
  role: string | null;
  headline: string | null;
  bio: string | null;
  skills: string[] | null;
  graduation_year: number | null;
  degree: string | null;
  company: string | null;
  location: string | null;
  visibility: string | null;
  created_at: Date | string | null;
  updated_at: Date | string | null;
}

interface ConnectionPairRow {
  requester_id: string;
  recipient_id: string;
  status: string;
}

const VALID_ROLES = new Set<UserRole>([
  "member",
  "mentor",
  "recruiter",
  "org_admin",
  "moderator",
  "admin",
]);

function normalizeRole(raw?: string | null): UserRole {
  if (raw && VALID_ROLES.has(raw as UserRole)) {
    return raw as UserRole;
  }
  return "member";
}

function toIso(value?: Date | string | null): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function computeProfileCompleteness(profile: {
  firstName?: string;
  lastName?: string;
  profilePhoto?: string;
  headline?: string;
  bio?: string;
  company?: string;
  location?: string;
  degree?: string;
  skills?: string[];
}): number {
  const checks = [
    Boolean(profile.firstName?.trim() && profile.lastName?.trim()),
    Boolean(profile.profilePhoto && !profile.profilePhoto.includes("default-avator")),
    Boolean(profile.headline?.trim()),
    Boolean(profile.bio?.trim()),
    Boolean(profile.company?.trim()),
    Boolean(profile.location?.trim()),
    Boolean(profile.degree?.trim()),
    Boolean(profile.skills && profile.skills.length > 0),
  ];
  const completed = checks.filter(Boolean).length;
  return Math.round((completed / checks.length) * 100);
}

function mapUserRow(row: UserRow): UserProfile {
  const profile: UserProfile = {
    userId: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    username: row.username ?? undefined,
    email: row.email ?? undefined,
    profilePhoto: row.profile_photo || "/default-avator.png",
    role: normalizeRole(row.role),
    headline: row.headline ?? undefined,
    bio: row.bio ?? undefined,
    skills: row.skills ?? [],
    graduationYear: row.graduation_year ?? null,
    degree: row.degree ?? undefined,
    company: row.company ?? undefined,
    location: row.location ?? undefined,
    visibility: (row.visibility as ProfileVisibility) || "public",
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
  profile.profileCompleteness = computeProfileCompleteness(profile);
  return profile;
}

export async function upsertUserFromAuth(user: AuthenticatedUser): Promise<void> {
  const sql = getSql();
  await sql`
    INSERT INTO users (id, first_name, last_name, username, email, profile_photo, updated_at)
    VALUES (
      ${user.userId},
      ${user.firstName},
      ${user.lastName},
      ${user.username ?? null},
      ${user.email ?? null},
      ${user.profilePhoto},
      CURRENT_TIMESTAMP
    )
    ON CONFLICT (id) DO UPDATE SET
      first_name = EXCLUDED.first_name,
      last_name = EXCLUDED.last_name,
      username = COALESCE(EXCLUDED.username, users.username),
      email = COALESCE(EXCLUDED.email, users.email),
      profile_photo = EXCLUDED.profile_photo,
      updated_at = CURRENT_TIMESTAMP
  `;
}

export async function getUserById(userId: string): Promise<UserProfile | null> {
  const sql = getSql();
  const raw = await sql`
    SELECT id, first_name, last_name, username, email, profile_photo, role,
           headline, bio, skills, graduation_year, degree, company, location,
           visibility, created_at, updated_at
    FROM users
    WHERE id = ${userId}
    LIMIT 1
  `;
  const rows = raw as UserRow[];
  const row = rows[0];
  if (!row) return null;
  return mapUserRow(row);
}

export interface UpdateProfileInput {
  headline?: string;
  bio?: string;
  company?: string;
  location?: string;
  degree?: string;
  graduationYear?: number | null;
  skills?: string[];
  visibility?: ProfileVisibility;
}

export async function updateUserProfile(
  actor: AuthenticatedUser,
  input: UpdateProfileInput
): Promise<UserProfile> {
  const sql = getSql();
  await upsertUserFromAuth(actor);

  const existing = await getUserById(actor.userId);
  const nextHeadline = input.headline !== undefined ? input.headline || null : existing?.headline ?? null;
  const nextBio = input.bio !== undefined ? input.bio || null : existing?.bio ?? null;
  const nextCompany = input.company !== undefined ? input.company || null : existing?.company ?? null;
  const nextLocation = input.location !== undefined ? input.location || null : existing?.location ?? null;
  const nextDegree = input.degree !== undefined ? input.degree || null : existing?.degree ?? null;
  const nextGradYear =
    input.graduationYear !== undefined ? input.graduationYear : existing?.graduationYear ?? null;
  const nextSkills = input.skills !== undefined ? input.skills : existing?.skills ?? [];
  const nextVisibility = input.visibility ?? existing?.visibility ?? "public";

  const raw = await sql`
    UPDATE users
    SET headline = ${nextHeadline},
        bio = ${nextBio},
        company = ${nextCompany},
        location = ${nextLocation},
        degree = ${nextDegree},
        graduation_year = ${nextGradYear},
        skills = ${nextSkills},
        visibility = ${nextVisibility},
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ${actor.userId}
    RETURNING id, first_name, last_name, username, email, profile_photo, role,
              headline, bio, skills, graduation_year, degree, company, location,
              visibility, created_at, updated_at
  `;
  const rows = raw as UserRow[];
  return mapUserRow(rows[0]);
}

export async function listDirectoryMembers(options: {
  viewerId?: string;
  searchQuery?: string;
  graduationYear?: number;
  limit?: number;
}): Promise<DirectoryMemberDTO[]> {
  const sql = getSql();
  const limit = Math.min(Math.max(options.limit ?? 40, 1), 100);
  const searchPattern = options.searchQuery?.trim()
    ? `%${options.searchQuery.trim()}%`
    : null;
  const year = options.graduationYear ?? null;
  const viewerId = options.viewerId ?? null;

  let raw: unknown;
  if (searchPattern && year) {
    raw = await sql`
      SELECT id, first_name, last_name, username, email, profile_photo, role,
             headline, bio, skills, graduation_year, degree, company, location,
             visibility, created_at, updated_at
      FROM users
      WHERE (visibility <> 'private' OR id = ${viewerId})
        AND graduation_year = ${year}
        AND (
          first_name ILIKE ${searchPattern}
          OR last_name ILIKE ${searchPattern}
          OR COALESCE(company, '') ILIKE ${searchPattern}
          OR COALESCE(headline, '') ILIKE ${searchPattern}
          OR COALESCE(degree, '') ILIKE ${searchPattern}
          OR EXISTS (SELECT 1 FROM unnest(skills) s WHERE s ILIKE ${searchPattern})
        )
      ORDER BY updated_at DESC
      LIMIT ${limit}
    `;
  } else if (searchPattern) {
    raw = await sql`
      SELECT id, first_name, last_name, username, email, profile_photo, role,
             headline, bio, skills, graduation_year, degree, company, location,
             visibility, created_at, updated_at
      FROM users
      WHERE (visibility <> 'private' OR id = ${viewerId})
        AND (
          first_name ILIKE ${searchPattern}
          OR last_name ILIKE ${searchPattern}
          OR COALESCE(company, '') ILIKE ${searchPattern}
          OR COALESCE(headline, '') ILIKE ${searchPattern}
          OR COALESCE(degree, '') ILIKE ${searchPattern}
          OR EXISTS (SELECT 1 FROM unnest(skills) s WHERE s ILIKE ${searchPattern})
        )
      ORDER BY updated_at DESC
      LIMIT ${limit}
    `;
  } else if (year) {
    raw = await sql`
      SELECT id, first_name, last_name, username, email, profile_photo, role,
             headline, bio, skills, graduation_year, degree, company, location,
             visibility, created_at, updated_at
      FROM users
      WHERE (visibility <> 'private' OR id = ${viewerId})
        AND graduation_year = ${year}
      ORDER BY updated_at DESC
      LIMIT ${limit}
    `;
  } else {
    raw = await sql`
      SELECT id, first_name, last_name, username, email, profile_photo, role,
             headline, bio, skills, graduation_year, degree, company, location,
             visibility, created_at, updated_at
      FROM users
      WHERE visibility <> 'private' OR id = ${viewerId}
      ORDER BY updated_at DESC
      LIMIT ${limit}
    `;
  }

  const rows = raw as UserRow[];
  const statusMap = new Map<string, ConnectionStatus>();

  if (viewerId && rows.length > 0) {
    const connRaw = await sql`
      SELECT requester_id, recipient_id, status
      FROM connections
      WHERE requester_id = ${viewerId} OR recipient_id = ${viewerId}
    `;
    const connRows = connRaw as ConnectionPairRow[];
    for (const conn of connRows) {
      if (conn.requester_id === viewerId) {
        if (conn.status === "pending") statusMap.set(conn.recipient_id, "pending_sent");
        else if (conn.status === "accepted") statusMap.set(conn.recipient_id, "accepted");
        else if (conn.status === "rejected") statusMap.set(conn.recipient_id, "rejected");
      } else {
        if (conn.status === "pending") statusMap.set(conn.requester_id, "pending_received");
        else if (conn.status === "accepted") statusMap.set(conn.requester_id, "accepted");
        else if (conn.status === "rejected") statusMap.set(conn.requester_id, "rejected");
      }
    }
  }

  return rows.map((row) => ({
    userId: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    username: row.username ?? undefined,
    profilePhoto: row.profile_photo || "/default-avator.png",
    headline: row.headline ?? undefined,
    company: row.company ?? undefined,
    location: row.location ?? undefined,
    degree: row.degree ?? undefined,
    graduationYear: row.graduation_year ?? null,
    skills: row.skills ?? [],
    connectionStatus: statusMap.get(row.id) ?? "none",
    isSelf: Boolean(viewerId && row.id === viewerId),
  }));
}
