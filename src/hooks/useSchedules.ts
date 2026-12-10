"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import {
  bookSession as bookSessionService,
  cancelBooking as cancelBookingService,
  createSchedule as createScheduleService,
  fetchSchedules,
} from "@/services/scheduleService";
import type {
  BookSessionResult,
  CancelBookingResult,
  CreateScheduleInput,
  ScheduleWithDetails,
} from "@/types/fitsync";

export interface UseSchedulesOptions {
  memberId?: string;
  trainerId?: string;
  includeBookings?: boolean;
  autoFetch?: boolean;
}

export interface UseSchedulesResult {
  schedules: ScheduleWithDetails[];
  loading: boolean;
  mutating: boolean;
  error: string | null;
  lastMessage: string | null;
  refetch: (options?: { silent?: boolean }) => Promise<void>;
  createSchedule: (input: CreateScheduleInput) => Promise<ScheduleWithDetails>;
  bookSession: (
    scheduleId: string,
    memberId?: string
  ) => Promise<BookSessionResult>;
  cancelBooking: (input: {
    bookingId?: string;
    scheduleId?: string;
    memberId?: string;
  }) => Promise<CancelBookingResult>;
  clearError: () => void;
}

export function useSchedules(
  options: UseSchedulesOptions = {}
): UseSchedulesResult {
  const {
    memberId,
    trainerId,
    includeBookings = true,
    autoFetch = true,
  } = options;

  const { data: session, status } = useSession();
  const resolvedMemberId =
    memberId ??
    (session?.user?.role === "member" ? session.user.id : undefined);

  const [schedules, setSchedules] = useState<ScheduleWithDetails[]>([]);
  const [loading, setLoading] = useState<boolean>(autoFetch);
  const [mutating, setMutating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastMessage, setLastMessage] = useState<string | null>(null);
  const mutatingRef = useRef<boolean>(false);

  useEffect(() => {
    mutatingRef.current = mutating;
  }, [mutating]);

  const clearError = useCallback(() => setError(null), []);

  const refetch = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = Boolean(opts?.silent);
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const data = await fetchSchedules({
          memberId: resolvedMemberId,
          trainerId,
          includeBookings,
        });
        setSchedules(data);
      } catch (err) {
        if (!silent) {
          setError(
            err instanceof Error ? err.message : "Failed to load schedules"
          );
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [resolvedMemberId, trainerId, includeBookings]
  );

  useEffect(() => {
    if (autoFetch && status === "authenticated") {
      void refetch({ silent: false });
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
  }, [autoFetch, status, refetch]);

  useEffect(() => {
    if (!autoFetch || status !== "authenticated") return;
    const onForeground = () => {
      if (document.visibilityState === "visible" && !mutatingRef.current) {
        void refetch({ silent: true });
      }
    };
    window.addEventListener("focus", onForeground);
    document.addEventListener("visibilitychange", onForeground);
    const interval = window.setInterval(onForeground, 8000);
    return () => {
      window.removeEventListener("focus", onForeground);
      document.removeEventListener("visibilitychange", onForeground);
      window.clearInterval(interval);
    };
  }, [autoFetch, refetch, status]);

  const createSchedule = useCallback(
    async (input: CreateScheduleInput) => {
      setMutating(true);
      setError(null);
      setLastMessage(null);
      try {
        const created = await createScheduleService(input);
        await refetch();
        setLastMessage(`Scheduled "${created.title}" in ${created.zone}.`);
        return created;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to create schedule";
        setError(msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch]
  );

  const bookSession = useCallback(
    async (scheduleId: string, targetMemberId?: string) => {
      const effectiveMemberId = targetMemberId ?? resolvedMemberId;
      if (!effectiveMemberId) {
        const msg = "Authenticated member account required to book a session.";
        setError(msg);
        throw new Error(msg);
      }

      setMutating(true);
      setError(null);
      setLastMessage(null);
      try {
        const result = await bookSessionService(scheduleId, effectiveMemberId);
        await refetch();
        setLastMessage(result.message);
        return result;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to book session";
        setError(msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch, resolvedMemberId]
  );

  const cancelBooking = useCallback(
    async (input: {
      bookingId?: string;
      scheduleId?: string;
      memberId?: string;
    }) => {
      setMutating(true);
      setError(null);
      setLastMessage(null);
      try {
        const payload = input.bookingId
          ? { bookingId: input.bookingId }
          : {
              scheduleId: input.scheduleId,
              memberId: input.memberId ?? resolvedMemberId,
            };
        const result = await cancelBookingService(payload);
        await refetch();
        setLastMessage(result.message);
        return result;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to cancel booking";
        setError(msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch, resolvedMemberId]
  );

  return {
    schedules,
    loading,
    mutating,
    error,
    lastMessage,
    refetch,
    createSchedule,
    bookSession,
    cancelBooking,
    clearError,
  };
}
