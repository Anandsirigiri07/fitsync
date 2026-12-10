import { NextRequest } from "next/server";
import { created, handleApiError, notFound, ok } from "@/lib/http";
import {
  getProfileById,
  listWorkoutPlans,
  saveGeneratedWorkoutPlan,
  updateWorkoutPlan,
} from "@/lib/queries";
import { requireAuth, requireRole } from "@/lib/rbac";
import { createManualPlanSchema, updateWorkoutPlanSchema } from "@/lib/validators";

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

    const plans = await listWorkoutPlans({
      memberId,
      trainerId,
      publishedOnly: caller.role === "member",
    });
    return ok({ plans });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole(["admin", "trainer"]);
    const body = await request.json();
    const input = createManualPlanSchema.parse(body);

    const member = await getProfileById(input.memberId);
    if (!member || member.role !== "member") {
      return notFound("Target member profile not found.");
    }

    const plan = await saveGeneratedWorkoutPlan({
      memberId: input.memberId,
      trainerId: input.trainerId,
      planTitle:
        input.planTitle?.trim() || `${member.full_name} — Custom Coach Split`,
      weekNumber: input.weekNumber,
      routines: input.routines,
      status: input.status,
    });

    return created({ plan });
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
