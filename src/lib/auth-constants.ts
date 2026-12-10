import type { UserRole } from "@/types/fitsync";

/**
 * Single hardcoded Owner / Center Manager email allowed to hold the 'admin' role.
 */
export const OWNER_EMAIL = "anandsirigiri2006@gmail.com";

export const LOGIN_INTENT_COOKIE = "fitsync_login_intent";

export const ROLE_PORTAL_PATHS: Record<UserRole, string> = {
  admin: "/admin",
  trainer: "/trainer",
  member: "/member",
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  return normalizeEmail(email) === OWNER_EMAIL;
}

export function getPortalPathForRole(role?: UserRole | null): string {
  if (!role) return "/login";
  return ROLE_PORTAL_PATHS[role] ?? "/member";
}
