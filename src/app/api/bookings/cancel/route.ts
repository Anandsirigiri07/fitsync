import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/http";
import { cancelBookingTransactional } from "@/lib/queries";
import { cancelBookingSchema } from "@/lib/validators";

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const input = cancelBookingSchema.parse(body);
    const result = await cancelBookingTransactional(input);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
