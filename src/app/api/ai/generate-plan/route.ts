import { NextRequest } from "next/server";
import { generateAdaptiveWorkoutPlan } from "@/lib/gemini";
import { created, handleApiError, HttpError, notFound } from "@/lib/http";
import {
  createMemberNotification,
  getProfileById,
  incrementSubscriptionAiUsage,
  saveGeneratedWorkoutPlan,
} from "@/lib/queries";
import { requireRole } from "@/lib/rbac";
import { getTierLabel, hasAiPlanGeneratorAccess } from "@/lib/subscriptions";
import { generatePlanSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const caller = await requireRole(["admin", "trainer"]);
    const body = await request.json();
    const input = generatePlanSchema.parse(body);

    const [member, trainer] = await Promise.all([
      getProfileById(input.memberId),
      getProfileById(input.trainerId),
    ]);

    if (!member || member.role !== "member") {
      return notFound("Target member profile not found.");
    }
    if (!trainer || (trainer.role !== "trainer" && trainer.role !== "admin")) {
      return notFound("Trainer profile not found.");
    }

    if (!hasAiPlanGeneratorAccess(member.subscription_tier)) {
      throw new HttpError(
        403,
        `${member.full_name} is currently on ${getTierLabel(member.subscription_tier)}. Full AI Workout & Injury Split Generation requires the Pro Complete AI plan (₹2,000/mo).`,
        "SUBSCRIPTION_REQUIRED"
      );
    }

    const generated = await generateAdaptiveWorkoutPlan({
      memberName: member.full_name,
      fitnessGoal: input.fitnessGoal,
      injuries: input.injuries || member.injuries || "None",
      fitnessLevel: input.fitnessLevel,
      daysPerWeek: input.daysPerWeek,
      healthNotes: input.healthNotes ?? member.health_notes ?? undefined,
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

    await incrementSubscriptionAiUsage(input.memberId);

    let notification = null;
    if (plan.status === "published") {
      const coachName = plan.trainer_name || caller.full_name || "Your Coach";
      notification = await createMemberNotification({
        memberId: plan.member_id,
        trainerId: plan.trainer_id || caller.id,
        planId: plan.id,
        title: `New AI Plan Published by ${coachName}: "${plan.plan_title}"`,
        message: `${coachName} generated and published your personalized plan "${plan.plan_title}" (${plan.routines.length} training day${plan.routines.length === 1 ? "" : "s"}).`,
        dedupeSamePlan: true,
      });
    }

    return created({ plan, notification });
  } catch (error) {
    return handleApiError(error);
  }
}
