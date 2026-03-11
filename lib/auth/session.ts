import { auth, currentUser } from "@clerk/nextjs/server";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/config/env";
import { getUserById } from "@/lib/db/repositories/users.repository";
import { ForbiddenError, UnauthorizedError } from "@/lib/http/errors";
import { logger } from "@/lib/observability/logger";
import type { AuthenticatedUser, UserRole } from "@/types/domain";

const VALID_ROLES = new Set<UserRole>([
  "member",
  "mentor",
  "recruiter",
  "org_admin",
  "moderator",
  "admin",
]);

function extractRole(raw: unknown): UserRole {
  if (typeof raw === "string" && VALID_ROLES.has(raw as UserRole)) {
    return raw as UserRole;
  }
  return "member";
}

/**
 * Resolves the currently authenticated Clerk user on the server.
 * Fails closed: returns null if Clerk is not configured or the user is signed out.
 */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  if (!isClerkConfigured()) {
    return null;
  }

  try {
    const authResult = await Promise.resolve(auth());
    if (!authResult?.userId) {
      return null;
    }

    const clerkUser = await currentUser();
    if (!clerkUser) {
      return null;
    }

    let role: UserRole = extractRole(clerkUser.publicMetadata?.role);

    if (isDatabaseConfigured()) {
      try {
        const dbUser = await getUserById(clerkUser.id);
        if (dbUser?.role && dbUser.role !== "member") {
          role = dbUser.role;
        }
      } catch (error) {
        logger.debug("Skipping DB role lookup for user", {
          userId: clerkUser.id,
          error,
        });
      }
    }

    return {
      userId: clerkUser.id,
      firstName: clerkUser.firstName || "Nexivra",
      lastName: clerkUser.lastName || "Member",
      username: clerkUser.username || undefined,
      profilePhoto: clerkUser.imageUrl || "/default-avator.png",
      email: clerkUser.emailAddresses?.[0]?.emailAddress,
      role,
    };
  } catch (error) {
    logger.warn("Failed to resolve authenticated Clerk session", { error });
    return null;
  }
}

export async function requireAuth(): Promise<AuthenticatedUser> {
  if (!isClerkConfigured()) {
    throw new UnauthorizedError(
      "Authentication service is not configured. Please sign in once Clerk keys are set."
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    throw new UnauthorizedError("Please sign in to perform this action.");
  }

  return user;
}

export function assertRole(user: AuthenticatedUser, allowedRoles: UserRole[]): void {
  if (!allowedRoles.includes(user.role)) {
    throw new ForbiddenError("Your role does not permit this operation.");
  }
}

export function assertOwnerOrAdmin(ownerUserId: string, actor: AuthenticatedUser): void {
  if (actor.userId === ownerUserId) return;
  if (actor.role === "admin" || actor.role === "moderator") return;
  throw new ForbiddenError("You are not authorized to modify this resource.");
}
