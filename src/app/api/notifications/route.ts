import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, HttpError, ok } from "@/lib/http";
import {
  listMemberNotifications,
  markMemberNotificationsRead,
} from "@/lib/queries";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const markReadSchema = z.object({
  notificationId: z.string().uuid().optional(),
  memberId: z.string().uuid().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const requestedMemberId = request.nextUrl.searchParams.get("memberId");
    const targetMemberId =
      caller.role === "member" ? caller.id : requestedMemberId || caller.id;

    const notifications = await listMemberNotifications(targetMemberId, true);
    return ok({ notifications });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const body = await request.json().catch(() => ({}));
    const input = markReadSchema.parse(body);

    const targetMemberId =
      caller.role === "member" ? caller.id : input.memberId || caller.id;

    if (caller.role === "member" && input.memberId && input.memberId !== caller.id) {
      throw new HttpError(403, "Cannot modify another member's notifications.", "FORBIDDEN");
    }

    await markMemberNotificationsRead({
      memberId: targetMemberId,
      notificationId: input.notificationId,
    });

    const notifications = await listMemberNotifications(targetMemberId, true);
    return ok({ notifications });
  } catch (error) {
    return handleApiError(error);
  }
}
