import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/http";
import { getWorkoutStats } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const memberId = request.nextUrl.searchParams.get("memberId") ?? undefined;
    const stats = await getWorkoutStats(memberId);
    return ok(stats);
  } catch (error) {
    return handleApiError(error);
  }
}
