import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/http";
import { getWorkoutStats, toggleExerciseCompletion } from "@/lib/queries";
import { toggleExerciseSchema } from "@/lib/validators";

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const input = toggleExerciseSchema.parse(body);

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
