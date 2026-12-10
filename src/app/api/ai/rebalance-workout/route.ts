import { NextRequest } from "next/server";
import { rebalanceRoutineForFatigue } from "@/lib/gemini";
import { handleApiError, HttpError, notFound, ok } from "@/lib/http";
import {
  getActiveWorkoutPlanForMember,
  getProfileById,
  incrementSubscriptionAiUsage,
  insertReadinessLog,
  updateWorkoutPlan,
} from "@/lib/queries";
import { requireAuth } from "@/lib/rbac";
import { hasAiRebalanceAccess } from "@/lib/subscriptions";
import { rebalanceWorkoutSchema } from "@/lib/validators";
import type { RebalanceWorkoutResult, WorkoutRoutineDay } from "@/types/fitsync";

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

    const [member, activePlan] = await Promise.all([
      getProfileById(input.memberId),
      getActiveWorkoutPlanForMember(input.memberId),
    ]);

    if (!member || member.role !== "member") {
      return notFound("Member profile not found.");
    }

    const needsRecoveryRebalance =
      input.mode !== "log_only" &&
      (input.sorenessScore >= 4 || input.sleepScore <= 2);

    if (!needsRecoveryRebalance) {
      const note =
        input.mode === "log_only"
          ? hasAiRebalanceAccess(member.subscription_tier)
            ? "Manual readiness check-in logged."
            : "Readiness logged under Basic Training (₹299/mo). Upgrade to Plus (₹1,000/mo) or Pro (₹2,000/mo) for automatic AI recovery rebalancing."
          : "Readiness within normal baseline — proceeding with scheduled workout.";
      const log = await insertReadinessLog({
        memberId: input.memberId,
        sleepScore: input.sleepScore,
        sorenessScore: input.sorenessScore,
        trainerNotified: false,
        aiAdjustmentNote: note,
      });

      const payload: RebalanceWorkoutResult = {
        rebalanced: false,
        alert_banner: note,
        trainer_notified: false,
        readiness_log: log,
        workout_plan: activePlan,
        adjusted_day: null,
      };
      return ok(payload);
    }

    if (!hasAiRebalanceAccess(member.subscription_tier)) {
      throw new HttpError(
        403,
        "AI Fatigue Auto-Rebalancing requires Plus (₹1,000/mo) or Pro (₹2,000/mo). Upgrade on the Subscription Plans page.",
        "SUBSCRIPTION_REQUIRED"
      );
    }

    if (!activePlan || activePlan.routines.length === 0) {
      return notFound(
        "No active workout plan found for this member to rebalance. Generate or assign a workout plan first."
      );
    }

    const target = pickTargetRoutineDay(activePlan.routines, input.dayName);

    const rebalanced = await rebalanceRoutineForFatigue({
      memberName: member.full_name,
      injuries: member.injuries || "None",
      fitnessGoal: member.fitness_goal || "General Fitness",
      sleepScore: input.sleepScore,
      sorenessScore: input.sorenessScore,
      targetDayRoutine: target.day,
      notes: input.notes,
    });

    const updatedRoutines = activePlan.routines.map((routine, idx) =>
      idx === target.index ? rebalanced.adjusted_day : routine
    );

    const [updatedPlan, readinessLog] = await Promise.all([
      updateWorkoutPlan({
        planId: activePlan.id,
        routines: updatedRoutines,
      }),
      insertReadinessLog({
        memberId: input.memberId,
        sleepScore: input.sleepScore,
        sorenessScore: input.sorenessScore,
        trainerNotified: true,
        aiAdjustmentNote: rebalanced.ai_adjustment_note,
      }),
      incrementSubscriptionAiUsage(input.memberId),
    ]);

    const result: RebalanceWorkoutResult = {
      rebalanced: true,
      alert_banner: rebalanced.alert_banner,
      trainer_notified: true,
      readiness_log: readinessLog,
      workout_plan: updatedPlan,
      adjusted_day: rebalanced.adjusted_day,
    };

    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
