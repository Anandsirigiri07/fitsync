import { NextRequest } from "next/server";
import { isOwnerEmail } from "@/lib/auth-constants";
import { badRequest, handleApiError, HttpError, ok } from "@/lib/http";
import {
  getMemberSubscriptionStatus,
  getSubscriptionsOverview,
  switchMemberSubscription,
} from "@/lib/queries";
import { requireAuth } from "@/lib/rbac";
import { formatRupees, SUBSCRIPTION_PLANS } from "@/lib/subscriptions";
import { updateSubscriptionSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const caller = await requireAuth();

    if (caller.role === "member") {
      const memberStatus = await getMemberSubscriptionStatus(caller.id);
      return ok(memberStatus);
    }

    const overview = await getSubscriptionsOverview();
    return ok(overview);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const body = await request.json();
    const input = updateSubscriptionSchema.parse(body);

    let targetMemberId: string;
    if (caller.role === "member") {
      if (input.memberId && input.memberId !== caller.id) {
        throw new HttpError(
          403,
          "Members can only update their own subscription plan.",
          "FORBIDDEN"
        );
      }
      targetMemberId = caller.id;
    } else if (caller.role === "admin" && isOwnerEmail(caller.email)) {
      if (!input.memberId) {
        return badRequest("memberId is required when Center Manager updates a member plan.");
      }
      targetMemberId = input.memberId;
    } else {
      throw new HttpError(
        403,
        "Only the Center Manager or the member themselves can modify subscription plans.",
        "FORBIDDEN"
      );
    }

    const subscription = await switchMemberSubscription({
      memberId: targetMemberId,
      planTier: input.planTier,
    });

    const planMeta = SUBSCRIPTION_PLANS[input.planTier];
    const message =
      input.planTier === "pro"
        ? `Pro Complete AI (${formatRupees(planMeta.monthly_price)}/mo) activated — all Gemini AI analysis facilities unlocked!`
        : input.planTier === "plus"
          ? `Plus Recovery AI (${formatRupees(planMeta.monthly_price)}/mo) activated — AI Fatigue Rebalancing unlocked!`
          : `Switched to Basic Training (${formatRupees(planMeta.monthly_price)}/mo).`;

    return ok({
      subscription,
      current_tier: input.planTier,
      message,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
