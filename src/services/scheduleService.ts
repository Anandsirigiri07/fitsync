import { apiRequest } from "@/services/apiClient";
import type {
  BookSessionResult,
  CancelBookingResult,
  CreateScheduleInput,
  ScheduleWithDetails,
} from "@/types/fitsync";

export interface FetchSchedulesParams {
  memberId?: string;
  trainerId?: string;
  includeBookings?: boolean;
}

export async function fetchSchedules(
  params: FetchSchedulesParams = {}
): Promise<ScheduleWithDetails[]> {
  const search = new URLSearchParams();
  if (params.memberId) search.set("memberId", params.memberId);
  if (params.trainerId) search.set("trainerId", params.trainerId);
  if (params.includeBookings) search.set("includeBookings", "true");

  const qs = search.toString();
  const data = await apiRequest<{ schedules: ScheduleWithDetails[] }>(
    `/api/schedules${qs ? `?${qs}` : ""}`
  );
  return data.schedules;
}

export async function createSchedule(
  input: CreateScheduleInput
): Promise<ScheduleWithDetails> {
  const data = await apiRequest<{ schedule: ScheduleWithDetails }>(
    "/api/schedules",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
  return data.schedule;
}

export async function bookSession(
  scheduleId: string,
  memberId: string
): Promise<BookSessionResult> {
  return apiRequest<BookSessionResult>("/api/bookings", {
    method: "POST",
    body: JSON.stringify({
      schedule_id: scheduleId,
      member_id: memberId,
    }),
  });
}

export async function cancelBooking(input: {
  bookingId?: string;
  scheduleId?: string;
  memberId?: string;
}): Promise<CancelBookingResult> {
  return apiRequest<CancelBookingResult>("/api/bookings/cancel", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
