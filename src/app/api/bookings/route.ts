import { NextRequest } from "next/server";
import { created, handleApiError, HttpError } from "@/lib/http";
import { bookSessionTransactional } from "@/lib/queries";
import { requireAuth } from "@/lib/rbac";
import { createBookingSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const body = await request.json();
    const input = createBookingSchema.parse(body);

    if (caller.role === "member" && input.member_id !== caller.id) {
      throw new HttpError(
        403,
        "Members can only book sessions for their own account.",
        "FORBIDDEN"
      );
    }

    const result = await bookSessionTransactional(
      input.schedule_id,
      input.member_id
    );
    return created(result);
  } catch (error) {
    return handleApiError(error);
  }
}
