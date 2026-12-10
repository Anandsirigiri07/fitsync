import { NextRequest } from "next/server";
import { badRequest, handleApiError, ok } from "@/lib/http";
import { listProfiles } from "@/lib/queries";
import { requireAuth } from "@/lib/rbac";
import type { UserRole } from "@/types/fitsync";

export const dynamic = "force-dynamic";

const VALID_ROLES = new Set<UserRole>(["admin", "trainer", "member"]);

export async function GET(request: NextRequest) {
  try {
    const caller = await requireAuth();

    const roleParam = request.nextUrl.searchParams.get("role");
    if (roleParam && !VALID_ROLES.has(roleParam as UserRole)) {
      return badRequest("Invalid role filter. Expected admin, trainer, or member.");
    }

    if (caller.role === "member") {
      return ok({ profiles: [caller] });
    }

    const profiles = await listProfiles(
      roleParam ? (roleParam as UserRole) : undefined
    );
    return ok({ profiles });
  } catch (error) {
    return handleApiError(error);
  }
}
