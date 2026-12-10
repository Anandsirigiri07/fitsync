import { NextRequest } from "next/server";
import { generateAdaptiveWorkoutPlan } from "@/lib/gemini";
import { created, handleApiError, notFound } from "@/lib/http";
import { getProfileById, saveGeneratedWorkoutPlan } from "@/lib/queries";
import { requireRole } from "@/lib/rbac";
import { generatePlanSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    await requireRole(["admin", "trainer"]);
    const body = await request.json();
    const input = generatePlanSchema.parse(body);

    const [member, trainer] = await Promise.all([
      getProfileById(input.memberId),
      getProfileById(input.trainerId),
    ]);

    if (!member || member.role !== "member") {
      return notFound("Target member profile not found.");
    }
    if (!trainer || trainer.role !== "trainer") {
      return notFound("Trainer profile not found.");
    }

    const generated = await generateAdaptiveWorkoutPlan({
      memberName: member.full_name,
      fitnessGoal: input.fitnessGoal,
      injuries: input.injuries || member.injuries || "None",
      fitnessLevel: input.fitnessLevel,
      daysPerWeek: input.daysPerWeek,
      planTitle: input.planTitle,
    });

    const plan = await saveGeneratedWorkoutPlan({
      memberId: input.memberId,
      trainerId: input.trainerId,
      planTitle: generated.plan_title,
      weekNumber: 1,
      routines: generated.routines,
      status: input.status,
    });

    return created({ plan });
  } catch (error) {
    return handleApiError(error);
  }
}
