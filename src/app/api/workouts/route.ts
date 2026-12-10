import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/http";
import { listWorkoutPlans, updateWorkoutPlan } from "@/lib/queries";
import { requireAuth, requireRole } from "@/lib/rbac";
import { updateWorkoutPlanSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const requestedMemberId =
      request.nextUrl.searchParams.get("memberId") ?? undefined;
    const trainerId =
      request.nextUrl.searchParams.get("trainerId") ?? undefined;

    const memberId =
      caller.role === "member" ? caller.id : requestedMemberId;

    const plans = await listWorkoutPlans({ memberId, trainerId });
    return ok({ plans });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireRole(["admin", "trainer"]);
    const body = await request.json();
    const input = updateWorkoutPlanSchema.parse(body);
    const plan = await updateWorkoutPlan(input);
    return ok({ plan });
  } catch (error) {
    return handleApiError(error);
  }
}
