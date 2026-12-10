import { NextRequest } from "next/server";
import { generateAdaptiveDietPlan } from "@/lib/gemini";
import { handleApiError, HttpError, notFound, ok } from "@/lib/http";
import {
  createMemberNotification,
  getDietPlanForMember,
  getProfileById,
  incrementSubscriptionAiUsage,
  upsertDietPlan,
} from "@/lib/queries";
import { requireAuth } from "@/lib/rbac";
import { hasAiRebalanceAccess } from "@/lib/subscriptions";
import { generateDietPlanSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const requestedMemberId = request.nextUrl.searchParams.get("memberId");
    const targetMemberId =
      caller.role === "member"
        ? caller.id
        : requestedMemberId || undefined;

    if (!targetMemberId) {
      return ok({ diet_plan: null });
    }

    const dietPlan = await getDietPlanForMember(targetMemberId);
    return ok({ diet_plan: dietPlan });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const body = await request.json();
    const input = generateDietPlanSchema.parse(body);

    const targetMemberId =
      caller.role === "member" ? caller.id : input.memberId;

    if (!targetMemberId) {
      throw new HttpError(400, "memberId is required to generate a diet plan.");
    }

    const member = await getProfileById(targetMemberId);
    if (!member || member.role !== "member") {
      return notFound("Member profile not found.");
    }

    if (
      caller.role === "member" &&
      !hasAiRebalanceAccess(member.subscription_tier)
    ) {
      throw new HttpError(
        403,
        "AI Condition-Matched Diet Plans require Plus (₹1,000/mo) or Pro (₹2,000/mo). Upgrade on Subscription Plans.",
        "SUBSCRIPTION_REQUIRED"
      );
    }

    const generated = await generateAdaptiveDietPlan({
      memberName: member.full_name,
      fitnessGoal: input.fitnessGoal || member.fitness_goal || "General Fitness",
      injuries: member.injuries || "None",
      medicalCondition: input.medicalCondition || member.injuries || "None",
      issueDescription: input.issueDescription || member.health_notes || undefined,
      dietPreference: input.dietPreference,
    });

    const [saved] = await Promise.all([
      upsertDietPlan({
        memberId: targetMemberId,
        medicalCondition: input.medicalCondition || member.injuries || "None",
        dietPreference: input.dietPreference,
        dailyCalories: generated.daily_calories,
        proteinG: generated.protein_g,
        carbsG: generated.carbs_g,
        fatsG: generated.fats_g,
        hydrationLiters: generated.hydration_liters,
        conditionFocusNote: generated.condition_focus_note,
        meals: generated.meals,
        foodsToInclude: generated.foods_to_include,
        foodsToAvoid: generated.foods_to_avoid,
      }),
      incrementSubscriptionAiUsage(targetMemberId),
    ]);

    if (caller.role !== "member") {
      const coachName = caller.full_name || "Your Coach";
      await createMemberNotification({
        memberId: targetMemberId,
        trainerId: caller.id,
        planId: null,
        title: `Diet Plan Updated by ${coachName}`,
        message: `${coachName} tailored your ${saved.diet_preference} nutrition plan (${saved.daily_calories} kcal, ${saved.protein_g}g protein). Check the Nutrition & Healing Diet section below!`,
        dedupeSamePlan: false,
      });
    }

    return ok({ diet_plan: saved });
  } catch (error) {
    return handleApiError(error);
  }
}
