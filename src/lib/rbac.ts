import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  getPortalPathForRole,
  isOwnerEmail,
  normalizeEmail,
} from "@/lib/auth-constants";
import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import type { Profile, UserRole } from "@/types/fitsync";

export async function getAuthenticatedProfile(): Promise<Profile | null> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) {
    return null;
  }

  const sql = getSql();
  const normalized = normalizeEmail(email);
  const rows = (await sql`
    SELECT
      id,
      full_name,
      email,
      role,
      specialty,
      certifications,
      fitness_goal,
      injuries,
      created_by_admin,
      subscription_tier,
      subscription_status,
      subscription_updated_at,
      created_at
    FROM profiles
    WHERE LOWER(email) = ${normalized}
    LIMIT 1
  `) as Profile[];

  const profile = rows[0];
  if (!profile) {
    return null;
  }

  // Enforce single hardcoded owner invariant at runtime
  const effectiveRole: UserRole = isOwnerEmail(profile.email)
    ? "admin"
    : profile.role === "trainer"
      ? "trainer"
      : "member";

  return {
    ...profile,
    role: effectiveRole,
  };
}

export async function requireAuth(): Promise<Profile> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    throw new HttpError(401, "Authentication required. Please sign in.", "UNAUTHORIZED");
  }
  return profile;
}

export async function requireRole(allowedRoles: UserRole[]): Promise<Profile> {
  const profile = await requireAuth();
  if (!allowedRoles.includes(profile.role)) {
    throw new HttpError(
      403,
      `Forbidden: requires ${allowedRoles.join(" or ")} role.`,
      "FORBIDDEN"
    );
  }
  return profile;
}

export async function requireOwnerAdmin(): Promise<Profile> {
  const profile = await requireAuth();
  if (!isOwnerEmail(profile.email) || profile.role !== "admin") {
    throw new HttpError(
      403,
      "Forbidden: Only the Center Manager (anandsirigiri2006@gmail.com) can perform this action.",
      "FORBIDDEN"
    );
  }
  return profile;
}

/**
 * Server Component guard for /admin, /trainer, and /member portals.
 * Enforces live Neon DB session checks and redirects unauthorized users to their own portal.
 */
export async function requirePortalSession(
  requiredRole: UserRole
): Promise<Profile> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    redirect("/login");
  }
  if (profile.role !== requiredRole) {
    redirect(getPortalPathForRole(profile.role));
  }
  return profile;
}
