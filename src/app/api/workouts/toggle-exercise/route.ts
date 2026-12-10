import { NextRequest } from "next/server";
import { handleApiError, HttpError, ok } from "@/lib/http";
import {
  getWorkoutPlanMemberId,
  getWorkoutStats,
  toggleExerciseCompletion,
} from "@/lib/queries";
import { requireAuth } from "@/lib/rbac";
import { toggleExerciseSchema } from "@/lib/validators";

export async function PATCH(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const body = await request.json();
    const input = toggleExerciseSchema.parse(body);

    if (caller.role === "member") {
      const ownerMemberId = await getWorkoutPlanMemberId(input.planId);
      if (ownerMemberId && ownerMemberId !== caller.id) {
        throw new HttpError(
          403,
          "Members can only update exercises on their own workout plan.",
          "FORBIDDEN"
        );
      }
    }

    const plan = await toggleExerciseCompletion({
      planId: input.planId,
      day: input.day,
      exerciseId: input.exerciseId,
      completed: input.completed,
    });

    const stats = await getWorkoutStats(plan.member_id);
    return ok({ plan, stats });
  } catch (error) {
    return handleApiError(error);
  }
}
