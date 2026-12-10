import { NextRequest } from "next/server";
import {
  generateAdaptiveDietPlan,
  rebalanceRoutineForFatigue,
} from "@/lib/gemini";
import { handleApiError, HttpError, notFound, ok } from "@/lib/http";
import {
  getActiveWorkoutPlanForMember,
  getDietPlanForMember,
  getMemberWithTrainerById,
  getProfileById,
  incrementSubscriptionAiUsage,
  insertReadinessLog,
  listTrainers,
  saveGeneratedWorkoutPlan,
  updateMember,
  updateWorkoutPlan,
  upsertDietPlan,
} from "@/lib/queries";
import { requireAuth } from "@/lib/rbac";
import { hasAiRebalanceAccess } from "@/lib/subscriptions";
import { rebalanceWorkoutSchema } from "@/lib/validators";
import type {
  RebalanceWorkoutResult,
  WorkoutPlan,
  WorkoutRoutineDay,
} from "@/types/fitsync";

function pickTargetRoutineDay(
  routines: WorkoutRoutineDay[],
  requestedDayName?: string
): { index: number; day: WorkoutRoutineDay } {
  if (requestedDayName) {
    const idx = routines.findIndex(
      (r) => r.day.toLowerCase() === requestedDayName.toLowerCase()
    );
    if (idx !== -1) {
      return { index: idx, day: routines[idx] };
    }
  }

  const nextIncompleteIdx = routines.findIndex((r) =>
    r.exercises.some((ex) => !ex.completed)
  );
  const index = nextIncompleteIdx !== -1 ? nextIncompleteIdx : 0;
  return { index, day: routines[index] };
}

function isNonEmptyCondition(value?: string | null): boolean {
  if (!value) return false;
  const norm = value.trim().toLowerCase();
  return (
    norm.length > 0 &&
    norm !== "none" &&
    norm !== "none / feeling healthy" &&
    norm !== "cleared"
  );
}

export async function POST(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const body = await request.json();
    const input = rebalanceWorkoutSchema.parse(body);

    if (caller.role === "member" && input.memberId !== caller.id) {
      throw new HttpError(
        403,
        "Members can only submit readiness check-ins for their own account.",
        "FORBIDDEN"
      );
    }

    const [member, memberWithTrainer, activePlan] = await Promise.all([
      getProfileById(input.memberId),
      getMemberWithTrainerById(input.memberId),
      getActiveWorkoutPlanForMember(input.memberId, true),
    ]);

    if (!member || member.role !== "member") {
      return notFound("Member profile not found.");
    }

    const hasMedicalCondition = isNonEmptyCondition(input.medicalCondition);
    const hasIssueDescription = Boolean(
      input.issueDescription && input.issueDescription.trim().length > 0
    );

    const needsConditionAdaptation =
      input.mode !== "log_only" &&
      (input.sorenessScore >= 4 ||
        input.sleepScore <= 2 ||
        hasMedicalCondition ||
        hasIssueDescription);

    if (!needsConditionAdaptation) {
      const note =
        input.mode === "log_only"
          ? hasAiRebalanceAccess(member.subscription_tier)
            ? "Manual readiness check-in logged."
            : "Readiness logged under Basic Training (₹299/mo). Upgrade to Plus (₹1,000/mo) or Pro (₹2,000/mo) for automatic AI condition adaptation, avoid guides & healing diet."
          : "Readiness within normal baseline — proceeding with scheduled workout.";

      const log = await insertReadinessLog({
        memberId: input.memberId,
        sleepScore: input.sleepScore,
        sorenessScore: input.sorenessScore,
        trainerNotified: hasMedicalCondition || hasIssueDescription,
        medicalCondition: hasMedicalCondition ? input.medicalCondition?.trim() : null,
        issueDescription: hasIssueDescription ? input.issueDescription?.trim() : null,
        avoidWorkouts: [],
        recoveryTips: [],
        aiAdjustmentNote: note,
      });

      const payload: RebalanceWorkoutResult = {
        rebalanced: false,
        alert_banner: note,
        trainer_notified: log.trainer_notified,
        readiness_log: log,
        workout_plan: activePlan,
        adjusted_day: null,
        avoid_workouts: [],
        recovery_tips: [],
      };
      return ok(payload);
    }

    if (!hasAiRebalanceAccess(member.subscription_tier)) {
      throw new HttpError(
        403,
        "AI Medical & Fatigue Workout Adaptation requires Plus (₹1,000/mo) or Pro (₹2,000/mo). Upgrade on the Subscription Plans page.",
        "SUBSCRIPTION_REQUIRED"
      );
    }

    const baseTarget =
      activePlan && activePlan.routines.length > 0
        ? pickTargetRoutineDay(activePlan.routines, input.dayName)
        : {
            index: 0,
            day: {
              day: input.dayName || "Monday",
              focus: "General Strength & Conditioning",
              is_recovery_adjusted: false,
              exercises: [
                {
                  id: "baseline-1",
                  name: "Standard Compound Session",
                  sets: 3,
                  reps: "10",
                  rest_seconds: 60,
                  form_cue: "Control full range of motion.",
                  completed: false,
                },
              ],
            } satisfies WorkoutRoutineDay,
          };

    const effectiveCondition = hasMedicalCondition
      ? input.medicalCondition!.trim()
      : member.injuries || "None";

    const existingDiet = await getDietPlanForMember(input.memberId);
    const dietPreference =
      input.dietPreference?.trim() ||
      existingDiet?.diet_preference ||
      "Balanced High-Protein";

    const shouldRefreshDiet =
      input.includeDietRefresh !== false &&
      (hasMedicalCondition || hasIssueDescription || !existingDiet);

    const [rebalanced, generatedDiet] = await Promise.all([
      rebalanceRoutineForFatigue({
        memberName: member.full_name,
        injuries: member.injuries || "None",
        fitnessGoal: member.fitness_goal || "General Fitness",
        sleepScore: input.sleepScore,
        sorenessScore: input.sorenessScore,
        medicalCondition: hasMedicalCondition
          ? input.medicalCondition!.trim()
          : undefined,
        issueDescription: hasIssueDescription
          ? input.issueDescription!.trim()
          : undefined,
        targetDayRoutine: baseTarget.day,
        notes: input.notes,
      }),
      shouldRefreshDiet
        ? generateAdaptiveDietPlan({
            memberName: member.full_name,
            fitnessGoal: member.fitness_goal || "General Fitness",
            injuries: member.injuries || "None",
            medicalCondition: effectiveCondition,
            issueDescription: input.issueDescription?.trim(),
            dietPreference,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);

    let updatedPlan: WorkoutPlan;
    if (activePlan && activePlan.routines.length > 0) {
      const updatedRoutines = activePlan.routines.map((routine, idx) =>
        idx === baseTarget.index ? rebalanced.adjusted_day : routine
      );
      updatedPlan = await updateWorkoutPlan({
        planId: activePlan.id,
        routines: updatedRoutines,
        status: "published",
      });
    } else {
      let resolvedTrainerId = memberWithTrainer?.assigned_trainer_id ?? null;
      if (!resolvedTrainerId) {
        const allTrainers = await listTrainers();
        resolvedTrainerId = allTrainers[0]?.id ?? null;
      }
      if (!resolvedTrainerId) {
        throw new HttpError(
          400,
          "No trainer found in workspace to attach recovery workout plan."
        );
      }
      updatedPlan = await saveGeneratedWorkoutPlan({
        memberId: input.memberId,
        trainerId: resolvedTrainerId,
        planTitle: `${member.full_name} — Adaptive Medical & Recovery Split`,
        weekNumber: 1,
        routines: [rebalanced.adjusted_day],
        status: "published",
      });
    }

    // Sync new condition/issue cleanly to member profile so Trainer Studio always shows it
    if (hasMedicalCondition || hasIssueDescription) {
      await updateMember({
        id: input.memberId,
        injuries: hasMedicalCondition
          ? input.medicalCondition!.trim()
          : member.injuries ?? "None",
        health_notes: hasIssueDescription
          ? input.issueDescription!.trim()
          : member.health_notes ?? null,
        notify_trainer: true,
      }).catch(() => undefined);
    }

    const [readinessLog, savedDietPlan] = await Promise.all([
      insertReadinessLog({
        memberId: input.memberId,
        sleepScore: input.sleepScore,
        sorenessScore: input.sorenessScore,
        trainerNotified: true,
        medicalCondition: hasMedicalCondition
          ? input.medicalCondition!.trim()
          : member.injuries,
        issueDescription: hasIssueDescription
          ? input.issueDescription!.trim()
          : null,
        avoidWorkouts: rebalanced.avoid_workouts,
        recoveryTips: rebalanced.recovery_tips,
        aiAdjustmentNote: rebalanced.ai_adjustment_note,
      }),
      generatedDiet
        ? upsertDietPlan({
            memberId: input.memberId,
            medicalCondition: effectiveCondition,
            dietPreference,
            dailyCalories: generatedDiet.daily_calories,
            proteinG: generatedDiet.protein_g,
            carbsG: generatedDiet.carbs_g,
            fatsG: generatedDiet.fats_g,
            hydrationLiters: generatedDiet.hydration_liters,
            conditionFocusNote: generatedDiet.condition_focus_note,
            meals: generatedDiet.meals,
            foodsToInclude: generatedDiet.foods_to_include,
            foodsToAvoid: generatedDiet.foods_to_avoid,
          }).catch(() => null)
        : Promise.resolve(existingDiet),
      incrementSubscriptionAiUsage(input.memberId),
    ]);

    const result: RebalanceWorkoutResult = {
      rebalanced: true,
      alert_banner: rebalanced.alert_banner,
      trainer_notified: true,
      readiness_log: readinessLog,
      workout_plan: updatedPlan,
      adjusted_day: rebalanced.adjusted_day,
      avoid_workouts: rebalanced.avoid_workouts,
      recovery_tips: rebalanced.recovery_tips,
      diet_plan: savedDietPlan,
    };

    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
