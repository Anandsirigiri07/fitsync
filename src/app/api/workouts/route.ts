import { NextRequest } from "next/server";
import { created, handleApiError, notFound, ok } from "@/lib/http";
import {
  createMemberNotification,
  getProfileById,
  listMemberNotifications,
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

    const [plans, notifications] = await Promise.all([
      listWorkoutPlans({
        memberId,
        trainerId,
        publishedOnly: caller.role === "member",
      }),
      memberId ? listMemberNotifications(memberId, true) : Promise.resolve([]),
    ]);
    return ok({ plans, notifications });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const caller = await requireRole(["admin", "trainer"]);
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

    let notification = null;
    if (plan.status === "published") {
      const coachName = plan.trainer_name || caller.full_name || "Your Coach";
      notification = await createMemberNotification({
        memberId: plan.member_id,
        trainerId: plan.trainer_id || caller.id,
        planId: plan.id,
        title: `New Workout Plan Published by ${coachName}: "${plan.plan_title}"`,
        message: `${coachName} published "${plan.plan_title}" (${plan.routines.length} training day${plan.routines.length === 1 ? "" : "s"}) to your Member Portal.`,
        dedupeSamePlan: true,
      });
    }

    return created({ plan, notification });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const caller = await requireRole(["admin", "trainer"]);
    const body = await request.json();
    const input = updateWorkoutPlanSchema.parse(body);
    const plan = await updateWorkoutPlan(input);

    let notification = null;
    if (plan.status === "published") {
      const coachName = plan.trainer_name || caller.full_name || "Your Coach";
      notification = await createMemberNotification({
        memberId: plan.member_id,
        trainerId: plan.trainer_id || caller.id,
        planId: plan.id,
        title: `Workout Plan Published by ${coachName}: "${plan.plan_title}"`,
        message: `${coachName} published an update to "${plan.plan_title}" (${plan.routines.length} training day${plan.routines.length === 1 ? "" : "s"}). Review your Guided Workout below!`,
        dedupeSamePlan: true,
      });
    }

    return ok({ plan, notification });
  } catch (error) {
    return handleApiError(error);
  }
}
