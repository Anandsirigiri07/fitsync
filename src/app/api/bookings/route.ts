import { NextRequest } from "next/server";
import { created, handleApiError } from "@/lib/http";
import { bookSessionTransactional } from "@/lib/queries";
import { createBookingSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = createBookingSchema.parse(body);
    const result = await bookSessionTransactional(
      input.schedule_id,
      input.member_id
    );
    return created(result);
  } catch (error) {
    return handleApiError(error);
  }
}
