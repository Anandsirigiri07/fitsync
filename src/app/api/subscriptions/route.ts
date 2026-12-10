import { NextRequest } from "next/server";
import { isOwnerEmail } from "@/lib/auth-constants";
import { badRequest, handleApiError, HttpError, ok } from "@/lib/http";
import {
  getMemberSubscriptionStatus,
  getSubscriptionsOverview,
  switchMemberSubscription,
} from "@/lib/queries";
import { requireAuth } from "@/lib/rbac";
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

    return ok({
      subscription,
      current_tier: input.planTier,
      message:
        input.planTier === "premium"
          ? "AI Premium subscription activated — all Gemini AI analysis features unlocked!"
          : "Switched to Basic Training plan.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
