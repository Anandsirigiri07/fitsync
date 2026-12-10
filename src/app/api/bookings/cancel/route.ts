import { NextRequest } from "next/server";
import { handleApiError, HttpError, ok } from "@/lib/http";
import { cancelBookingTransactional, getBookingMemberId } from "@/lib/queries";
import { requireAuth } from "@/lib/rbac";
import { cancelBookingSchema } from "@/lib/validators";

export async function PATCH(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const body = await request.json();
    const input = cancelBookingSchema.parse(body);

    if (caller.role === "member") {
      if (input.memberId && input.memberId !== caller.id) {
        throw new HttpError(
          403,
          "Members can only cancel their own bookings.",
          "FORBIDDEN"
        );
      }
      if (input.bookingId) {
        const ownerId = await getBookingMemberId(input.bookingId);
        if (ownerId && ownerId !== caller.id) {
          throw new HttpError(
            403,
            "Members can only cancel their own bookings.",
            "FORBIDDEN"
          );
        }
      }
    }

    const result = await cancelBookingTransactional(input);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
