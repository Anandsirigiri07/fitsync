import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/http";
import { getWorkoutStats } from "@/lib/queries";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const requestedMemberId =
      request.nextUrl.searchParams.get("memberId") ?? undefined;
    const memberId =
      caller.role === "member" ? caller.id : requestedMemberId;

    const stats = await getWorkoutStats(memberId, caller.role === "member");
    return ok(stats);
  } catch (error) {
    return handleApiError(error);
  }
}
