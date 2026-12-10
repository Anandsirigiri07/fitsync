import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/http";
import {
  createScheduleWithConflictCheck,
  listSchedules,
} from "@/lib/queries";
import { requireAuth, requireRole } from "@/lib/rbac";
import { createScheduleSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const caller = await requireAuth();
    const requestedMemberId =
      request.nextUrl.searchParams.get("memberId") ?? undefined;
    const trainerId =
      request.nextUrl.searchParams.get("trainerId") ?? undefined;
    const includeBookings =
      caller.role !== "member" &&
      request.nextUrl.searchParams.get("includeBookings") !== "false";

    const memberId =
      caller.role === "member" ? caller.id : requestedMemberId;

    const schedules = await listSchedules({
      memberId,
      trainerId,
      includeBookings,
    });
    return ok({ schedules });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole(["admin", "trainer"]);
    const body = await request.json();
    const input = createScheduleSchema.parse(body);
    const schedule = await createScheduleWithConflictCheck(input);
    return created({ schedule });
  } catch (error) {
    return handleApiError(error);
  }
}
