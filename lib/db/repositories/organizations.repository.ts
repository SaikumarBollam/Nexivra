import { getSql } from "@/lib/db/client";
import { createNotification } from "@/lib/db/repositories/notifications.repository";
import { getUserById, upsertUserFromAuth } from "@/lib/db/repositories/users.repository";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/http/errors";
import { slugifyOrganizationName } from "@/lib/security/csv";
import type {
  AuthenticatedUser,
  OrganizationAnalyticsDTO,
  OrganizationDTO,
  OrganizationMemberDTO,
  OrgRole,
  PartnershipDTO,
  PartnershipType,
} from "@/types/domain";

interface OrgRow {
  id: string;
  name: string;
  slug: string;
  industry: string | null;
  website: string | null;
  location: string | null;
  size_band: string | null;
  description: string | null;
  products_services: string[] | null;
  is_verified: boolean;
  member_count: number | string;
  open_jobs_count: number | string;
  created_at: Date | string;
}

interface OrgMemberRow {
  organization_id: string;
  user_id: string;
  role: string;
  joined_at: Date | string;
  first_name: string;
  last_name: string;
  profile_photo: string | null;
  headline: string | null;
}

interface PartnershipRow {
  id: string;
  requester_org_id: string;
  requester_org_name: string;
  target_org_id: string;
  target_org_name: string;
  proposal_type: string;
  message: string;
  status: string;
  created_at: Date | string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export async function getOrganizationRole(
  orgId: string,
  userId: string
): Promise<OrgRole | null> {
  const sql = getSql();
  const raw = await sql`
    SELECT role FROM organization_members
    WHERE organization_id = ${orgId} AND user_id = ${userId}
    LIMIT 1
  `;
  const row = (raw as Array<{ role: string }>)[0];
  return row ? (row.role as OrgRole) : null;
}

export async function assertOrgAccess(
  orgId: string,
  actor: AuthenticatedUser,
  allowedRoles: OrgRole[]
): Promise<void> {
  if (actor.role === "admin") return;
  const orgRole = await getOrganizationRole(orgId, actor.userId);
  if (!orgRole || !allowedRoles.includes(orgRole)) {
    throw new ForbiddenError("You do not have sufficient permissions in this organization.");
  }
}

export async function listOrganizations(options: {
  viewerId?: string;
  searchQuery?: string;
  industry?: string;
  limit?: number;
}): Promise<OrganizationDTO[]> {
  const sql = getSql();
  const limit = Math.min(Math.max(options.limit ?? 30, 1), 100);
  const searchPattern = options.searchQuery?.trim()
    ? `%${options.searchQuery.trim()}%`
    : null;
  const industryPattern = options.industry?.trim()
    ? `%${options.industry.trim()}%`
    : null;

  let raw: unknown;
  if (searchPattern && industryPattern) {
    raw = await sql`
      SELECT o.id, o.name, o.slug, o.industry, o.website, o.location, o.size_band,
             o.description, o.products_services, o.is_verified, o.created_at,
             (SELECT COUNT(*)::int FROM organization_members om WHERE om.organization_id = o.id) AS member_count,
             (SELECT COUNT(*)::int FROM jobs j WHERE j.organization_id = o.id AND j.status = 'open') AS open_jobs_count
      FROM organizations o
      WHERE COALESCE(o.industry, '') ILIKE ${industryPattern}
        AND (
          o.name ILIKE ${searchPattern}
          OR COALESCE(o.description, '') ILIKE ${searchPattern}
          OR COALESCE(o.location, '') ILIKE ${searchPattern}
          OR EXISTS (SELECT 1 FROM unnest(o.products_services) p WHERE p ILIKE ${searchPattern})
        )
      ORDER BY o.created_at DESC
      LIMIT ${limit}
    `;
  } else if (searchPattern) {
    raw = await sql`
      SELECT o.id, o.name, o.slug, o.industry, o.website, o.location, o.size_band,
             o.description, o.products_services, o.is_verified, o.created_at,
             (SELECT COUNT(*)::int FROM organization_members om WHERE om.organization_id = o.id) AS member_count,
             (SELECT COUNT(*)::int FROM jobs j WHERE j.organization_id = o.id AND j.status = 'open') AS open_jobs_count
      FROM organizations o
      WHERE o.name ILIKE ${searchPattern}
         OR COALESCE(o.industry, '') ILIKE ${searchPattern}
         OR COALESCE(o.description, '') ILIKE ${searchPattern}
         OR EXISTS (SELECT 1 FROM unnest(o.products_services) p WHERE p ILIKE ${searchPattern})
      ORDER BY o.created_at DESC
      LIMIT ${limit}
    `;
  } else if (industryPattern) {
    raw = await sql`
      SELECT o.id, o.name, o.slug, o.industry, o.website, o.location, o.size_band,
             o.description, o.products_services, o.is_verified, o.created_at,
             (SELECT COUNT(*)::int FROM organization_members om WHERE om.organization_id = o.id) AS member_count,
             (SELECT COUNT(*)::int FROM jobs j WHERE j.organization_id = o.id AND j.status = 'open') AS open_jobs_count
      FROM organizations o
      WHERE COALESCE(o.industry, '') ILIKE ${industryPattern}
      ORDER BY o.created_at DESC
      LIMIT ${limit}
    `;
  } else {
    raw = await sql`
      SELECT o.id, o.name, o.slug, o.industry, o.website, o.location, o.size_band,
             o.description, o.products_services, o.is_verified, o.created_at,
             (SELECT COUNT(*)::int FROM organization_members om WHERE om.organization_id = o.id) AS member_count,
             (SELECT COUNT(*)::int FROM jobs j WHERE j.organization_id = o.id AND j.status = 'open') AS open_jobs_count
      FROM organizations o
      ORDER BY o.created_at DESC
      LIMIT ${limit}
    `;
  }

  const rows = raw as OrgRow[];
  const roleMap = new Map<string, OrgRole>();

  if (options.viewerId && rows.length > 0) {
    const orgIds = rows.map((r) => r.id);
    const rolesRaw = await sql`
      SELECT organization_id, role
      FROM organization_members
      WHERE user_id = ${options.viewerId}
        AND organization_id = ANY(${orgIds})
    `;
    for (const r of rolesRaw as Array<{ organization_id: string; role: string }>) {
      roleMap.set(r.organization_id, r.role as OrgRole);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    industry: row.industry ?? undefined,
    website: row.website ?? undefined,
    location: row.location ?? undefined,
    sizeBand: row.size_band ?? undefined,
    description: row.description ?? undefined,
    productsServices: row.products_services ?? [],
    isVerified: Boolean(row.is_verified),
    memberCount: Number(row.member_count ?? 0),
    openJobsCount: Number(row.open_jobs_count ?? 0),
    viewerRole: roleMap.get(row.id) ?? null,
    createdAt: toIso(row.created_at),
  }));
}

export async function createOrganization(
  actor: AuthenticatedUser,
  input: {
    name: string;
    slug?: string;
    industry?: string;
    website?: string;
    location?: string;
    sizeBand?: string;
    description: string;
    productsServices: string[];
  }
): Promise<OrganizationDTO> {
  const sql = getSql();
  await upsertUserFromAuth(actor);

  const slug = input.slug?.trim() || slugifyOrganizationName(input.name);
  const dupRaw = await sql`
    SELECT id FROM organizations WHERE slug = ${slug} LIMIT 1
  `;
  if ((dupRaw as Array<{ id: string }>).length > 0) {
    throw new ConflictError("An organization with this slug already exists.");
  }

  const id = crypto.randomUUID();
  const raw = await sql`
    INSERT INTO organizations (
      id, name, slug, industry, website, location, size_band,
      description, products_services, created_by
    )
    VALUES (
      ${id},
      ${input.name},
      ${slug},
      ${input.industry || null},
      ${input.website || null},
      ${input.location || null},
      ${input.sizeBand || null},
      ${input.description},
      ${input.productsServices},
      ${actor.userId}
    )
    RETURNING id, created_at
  `;
  const created = (raw as Array<{ id: string; created_at: Date | string }>)[0];

  await sql`
    INSERT INTO organization_members (organization_id, user_id, role)
    VALUES (${id}, ${actor.userId}, 'owner')
  `;

  return {
    id: created.id,
    name: input.name,
    slug,
    industry: input.industry || undefined,
    website: input.website || undefined,
    location: input.location || undefined,
    sizeBand: input.sizeBand || undefined,
    description: input.description,
    productsServices: input.productsServices,
    isVerified: false,
    memberCount: 1,
    openJobsCount: 0,
    viewerRole: "owner",
    createdAt: toIso(created.created_at),
  };
}

export async function listOrganizationMembers(
  orgId: string
): Promise<OrganizationMemberDTO[]> {
  const sql = getSql();
  const raw = await sql`
    SELECT om.organization_id, om.user_id, om.role, om.joined_at,
           u.first_name, u.last_name, u.profile_photo, u.headline
    FROM organization_members om
    JOIN users u ON om.user_id = u.id
    WHERE om.organization_id = ${orgId}
    ORDER BY
      CASE om.role
        WHEN 'owner' THEN 1
        WHEN 'admin' THEN 2
        WHEN 'recruiter' THEN 3
        ELSE 4
      END,
      om.joined_at ASC
  `;
  return (raw as OrgMemberRow[]).map((row) => ({
    organizationId: row.organization_id,
    userId: row.user_id,
    name: `${row.first_name} ${row.last_name}`.trim(),
    profilePhoto: row.profile_photo || "/default-avator.png",
    headline: row.headline ?? undefined,
    role: row.role as OrgRole,
    joinedAt: toIso(row.joined_at),
  }));
}

export async function upsertOrganizationMember(
  orgId: string,
  actor: AuthenticatedUser,
  targetUserId: string,
  role: "admin" | "recruiter" | "member"
): Promise<{ organizationId: string; userId: string; role: OrgRole }> {
  await assertOrgAccess(orgId, actor, ["owner", "admin"]);

  const targetUser = await getUserById(targetUserId);
  if (!targetUser) {
    throw new NotFoundError("Target user not found. They must sign in at least once first.");
  }

  const existingRole = await getOrganizationRole(orgId, targetUserId);
  if (existingRole === "owner") {
    throw new ForbiddenError("The organization owner role cannot be modified here.");
  }

  const sql = getSql();
  await sql`
    INSERT INTO organization_members (organization_id, user_id, role)
    VALUES (${orgId}, ${targetUserId}, ${role})
    ON CONFLICT (organization_id, user_id) DO UPDATE SET
      role = EXCLUDED.role
  `;

  await createNotification({
    userId: targetUserId,
    kind: "org_membership",
    title: `You were assigned the ${role} role in an organization workspace`,
    link: "/?tab=business",
  });

  return { organizationId: orgId, userId: targetUserId, role };
}

export async function listOrganizationPartnerships(
  orgId: string
): Promise<PartnershipDTO[]> {
  const sql = getSql();
  const raw = await sql`
    SELECT p.id, p.requester_org_id, ro.name AS requester_org_name,
           p.target_org_id, to_org.name AS target_org_name,
           p.proposal_type, p.message, p.status, p.created_at
    FROM organization_partnerships p
    JOIN organizations ro ON ro.id = p.requester_org_id
    JOIN organizations to_org ON to_org.id = p.target_org_id
    WHERE p.requester_org_id = ${orgId} OR p.target_org_id = ${orgId}
    ORDER BY p.created_at DESC
    LIMIT 50
  `;
  return (raw as PartnershipRow[]).map((row) => ({
    id: row.id,
    requesterOrgId: row.requester_org_id,
    requesterOrgName: row.requester_org_name,
    targetOrgId: row.target_org_id,
    targetOrgName: row.target_org_name,
    proposalType: row.proposal_type as PartnershipType,
    message: row.message,
    status: row.status as PartnershipDTO["status"],
    direction: row.target_org_id === orgId ? "incoming" : "outgoing",
    createdAt: toIso(row.created_at),
  }));
}

export async function createPartnershipRequest(
  requesterOrgId: string,
  actor: AuthenticatedUser,
  input: {
    targetOrgId: string;
    proposalType: PartnershipType;
    message: string;
  }
): Promise<{ id: string; status: "pending" }> {
  await assertOrgAccess(requesterOrgId, actor, ["owner", "admin"]);

  if (requesterOrgId === input.targetOrgId) {
    throw new ValidationError("An organization cannot send a partnership proposal to itself.");
  }

  const sql = getSql();
  const orgsRaw = await sql`
    SELECT id, name FROM organizations
    WHERE id = ${requesterOrgId} OR id = ${input.targetOrgId}
  `;
  const orgs = orgsRaw as Array<{ id: string; name: string }>;
  const requesterOrg = orgs.find((o) => o.id === requesterOrgId);
  const targetOrg = orgs.find((o) => o.id === input.targetOrgId);
  if (!requesterOrg || !targetOrg) {
    throw new NotFoundError("One or both organizations were not found.");
  }

  const id = crypto.randomUUID();
  await sql`
    INSERT INTO organization_partnerships (
      id, requester_org_id, target_org_id, proposal_type, message, status, created_by
    )
    VALUES (
      ${id},
      ${requesterOrgId},
      ${input.targetOrgId},
      ${input.proposalType},
      ${input.message},
      'pending',
      ${actor.userId}
    )
  `;

  const adminsRaw = await sql`
    SELECT user_id FROM organization_members
    WHERE organization_id = ${input.targetOrgId} AND role IN ('owner', 'admin')
  `;
  for (const admin of adminsRaw as Array<{ user_id: string }>) {
    await createNotification({
      userId: admin.user_id,
      kind: "b2b_partnership",
      title: `${requesterOrg.name} sent a ${input.proposalType.replace("_", " ")} proposal to ${targetOrg.name}`,
      link: "/?tab=business",
    });
  }

  return { id, status: "pending" };
}

export async function respondToPartnership(
  orgId: string,
  partnershipId: string,
  status: "accepted" | "rejected",
  actor: AuthenticatedUser
): Promise<{ id: string; status: "accepted" | "rejected" }> {
  await assertOrgAccess(orgId, actor, ["owner", "admin"]);

  const sql = getSql();
  const updatedRaw = await sql`
    UPDATE organization_partnerships
    SET status = ${status}, updated_at = CURRENT_TIMESTAMP
    WHERE id = ${partnershipId}
      AND target_org_id = ${orgId}
      AND status = 'pending'
    RETURNING id
  `;
  if ((updatedRaw as Array<{ id: string }>).length === 0) {
    throw new NotFoundError("Pending incoming partnership proposal not found.");
  }

  return { id: partnershipId, status };
}

export async function getOrganizationAnalytics(
  orgId: string
): Promise<OrganizationAnalyticsDTO> {
  const sql = getSql();
  const orgRaw = await sql`
    SELECT id, name FROM organizations WHERE id = ${orgId} LIMIT 1
  `;
  const org = (orgRaw as Array<{ id: string; name: string }>)[0];
  if (!org) {
    throw new NotFoundError("Organization not found.");
  }

  const [membersRaw, jobsRaw, appsByStatusRaw, partnershipsRaw] = await Promise.all([
    sql`SELECT COUNT(*)::int AS count FROM organization_members WHERE organization_id = ${orgId}`,
    sql`SELECT COUNT(*)::int AS count FROM jobs WHERE organization_id = ${orgId} AND status = 'open'`,
    sql`
      SELECT a.status, COUNT(*)::int AS count
      FROM job_applications a
      JOIN jobs j ON j.id = a.job_id
      WHERE j.organization_id = ${orgId}
      GROUP BY a.status
    `,
    sql`
      SELECT status, COUNT(*)::int AS count
      FROM organization_partnerships
      WHERE requester_org_id = ${orgId} OR target_org_id = ${orgId}
      GROUP BY status
    `,
  ]);

  const applicationsByStatus: Record<string, number> = {};
  let totalApplications = 0;
  for (const row of appsByStatusRaw as Array<{ status: string; count: number | string }>) {
    const count = Number(row.count ?? 0);
    applicationsByStatus[row.status] = count;
    totalApplications += count;
  }

  let partnershipsAccepted = 0;
  let partnershipsPending = 0;
  for (const row of partnershipsRaw as Array<{ status: string; count: number | string }>) {
    if (row.status === "accepted") partnershipsAccepted = Number(row.count ?? 0);
    if (row.status === "pending") partnershipsPending = Number(row.count ?? 0);
  }

  return {
    organizationId: org.id,
    organizationName: org.name,
    memberCount: Number((membersRaw as Array<{ count: number | string }>)[0]?.count ?? 0),
    openJobsCount: Number((jobsRaw as Array<{ count: number | string }>)[0]?.count ?? 0),
    totalApplications,
    applicationsByStatus,
    partnershipsAccepted,
    partnershipsPending,
    generatedAt: new Date().toISOString(),
  };
}
