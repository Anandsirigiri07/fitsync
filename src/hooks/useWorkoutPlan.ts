"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import {
  createWorkoutPlan as createWorkoutPlanService,
  fetchDietPlan,
  fetchWorkoutPlansData,
  fetchWorkoutStats,
  generateDietPlan as generateDietPlanService,
  generateWorkoutPlan as generateWorkoutPlanService,
  markMemberNotificationRead,
  rebalanceWorkout as rebalanceWorkoutService,
  toggleExercise as toggleExerciseService,
  updateWorkoutPlan as updateWorkoutPlanService,
} from "@/services/workoutService";
import type {
  AvoidedWorkoutItem,
  CreateManualWorkoutPlanInput,
  DietPlan,
  GenerateDietPlanInput,
  GenerateWorkoutPlanInput,
  MemberNotification,
  RebalanceWorkoutInput,
  RebalanceWorkoutResult,
  UpdateWorkoutPlanInput,
  WorkoutPlan,
  WorkoutStats,
} from "@/types/fitsync";

export interface UseWorkoutPlanResult {
  plans: WorkoutPlan[];
  activePlan: WorkoutPlan | null;
  notifications: MemberNotification[];
  stats: WorkoutStats | null;
  dietPlan: DietPlan | null;
  latestAvoidWorkouts: AvoidedWorkoutItem[];
  latestRecoveryTips: string[];
  latestConditionNote: string | null;
  loading: boolean;
  mutating: boolean;
  syncing: boolean;
  lastSyncedAt: string | null;
  syncNotice: string | null;
  error: string | null;
  alertBanner: string | null;
  refetch: (options?: { silent?: boolean }) => Promise<void>;
  syncNow: () => Promise<void>;
  dismissNotification: (notificationId?: string) => Promise<void>;
  createPlan: (
    input: Omit<CreateManualWorkoutPlanInput, "memberId"> & { memberId?: string }
  ) => Promise<WorkoutPlan>;
  generatePlan: (
    input: Omit<GenerateWorkoutPlanInput, "memberId"> & { memberId?: string }
  ) => Promise<WorkoutPlan>;
  rebalance: (
    input: Omit<RebalanceWorkoutInput, "memberId"> & { memberId?: string }
  ) => Promise<RebalanceWorkoutResult>;
  generateDiet: (
    input: Omit<GenerateDietPlanInput, "memberId"> & { memberId?: string }
  ) => Promise<DietPlan>;
  toggleExercise: (
    day: string,
    exerciseId: string,
    completed?: boolean,
    planId?: string
  ) => Promise<void>;
  updatePlan: (input: UpdateWorkoutPlanInput) => Promise<WorkoutPlan>;
  publishPlan: (planId?: string) => Promise<WorkoutPlan>;
  clearAlert: () => void;
  clearError: () => void;
  clearSyncNotice: () => void;
}

export interface UseWorkoutPlanOptions {
  liveSync?: boolean;
  pollIntervalMs?: number;
}

function getPlanSignature(plan: WorkoutPlan | null): string {
  if (!plan) return "none";
  return `${plan.id}|${plan.status}|${plan.plan_title}|${plan.updated_at}`;
}

export function useWorkoutPlan(
  memberId?: string,
  options: UseWorkoutPlanOptions = {}
): UseWorkoutPlanResult {
  const { liveSync = true, pollIntervalMs = 3000 } = options;
  const { data: session, status } = useSession();
  const resolvedMemberId =
    memberId ??
    (session?.user?.role === "member" ? session.user.id : undefined);

  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [notifications, setNotifications] = useState<MemberNotification[]>([]);
  const [stats, setStats] = useState<WorkoutStats | null>(null);
  const [dietPlan, setDietPlan] = useState<DietPlan | null>(null);
  const [avoidOverrides, setAvoidOverrides] = useState<AvoidedWorkoutItem[] | null>(
    null
  );
  const [tipsOverrides, setTipsOverrides] = useState<string[] | null>(null);
  const [conditionNoteOverride, setConditionNoteOverride] = useState<string | null>(
    null
  );
  const [loading, setLoading] = useState<boolean>(Boolean(resolvedMemberId));
  const [mutating, setMutating] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [alertBanner, setAlertBanner] = useState<string | null>(null);

  const mutatingRef = useRef<boolean>(false);
  const syncingRef = useRef<boolean>(false);
  const hasInitialLoadedRef = useRef<boolean>(false);
  const lastPlanSigRef = useRef<string | null>(null);
  const suppressNextSyncNoticeRef = useRef<boolean>(false);

  useEffect(() => {
    mutatingRef.current = mutating;
  }, [mutating]);

  const clearAlert = useCallback(() => setAlertBanner(null), []);
  const clearError = useCallback(() => setError(null), []);
  const clearSyncNotice = useCallback(() => setSyncNotice(null), []);

  useEffect(() => {
    setAvoidOverrides(null);
    setTipsOverrides(null);
    setConditionNoteOverride(null);
    setSyncNotice(null);
    hasInitialLoadedRef.current = false;
    lastPlanSigRef.current = null;
  }, [resolvedMemberId]);

  const refetch = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = Boolean(opts?.silent);
      if (!resolvedMemberId) {
        setPlans([]);
        setNotifications([]);
        setStats(null);
        setDietPlan(null);
        setLoading(false);
        hasInitialLoadedRef.current = false;
        lastPlanSigRef.current = null;
        return;
      }

      if (silent && (syncingRef.current || mutatingRef.current)) {
        return;
      }

      syncingRef.current = true;
      if (silent) {
        setSyncing(true);
      } else {
        setLoading(true);
        setError(null);
      }

      try {
        const [planPayload, fetchedStats, fetchedDiet] = await Promise.all([
          fetchWorkoutPlansData({ memberId: resolvedMemberId }),
          fetchWorkoutStats(resolvedMemberId),
          fetchDietPlan(resolvedMemberId).catch(() => null),
        ]);

        const fetchedPlans = planPayload.plans;
        const fetchedNotifications = planPayload.notifications;
        const nextTop = fetchedPlans[0] ?? null;
        const nextSig = getPlanSignature(nextTop);

        if (
          hasInitialLoadedRef.current &&
          lastPlanSigRef.current !== null &&
          lastPlanSigRef.current !== nextSig
        ) {
          if (suppressNextSyncNoticeRef.current) {
            suppressNextSyncNoticeRef.current = false;
          } else if (nextTop && nextTop.status === "published") {
            setSyncNotice(
              `Coach updated your plan: "${nextTop.plan_title}" is now live!`
            );
          }
        }

        hasInitialLoadedRef.current = true;
        lastPlanSigRef.current = nextSig;

        setPlans(fetchedPlans);
        setNotifications(fetchedNotifications);
        setStats(fetchedStats);
        setDietPlan(fetchedDiet);
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        if (!silent) {
          setError(
            err instanceof Error ? err.message : "Failed to load workout plan"
          );
        }
      } finally {
        syncingRef.current = false;
        if (silent) {
          setSyncing(false);
        } else {
          setLoading(false);
        }
      }
    },
    [resolvedMemberId]
  );

  const syncNow = useCallback(async () => {
    await refetch({ silent: true });
  }, [refetch]);

  const dismissNotification = useCallback(
    async (notificationId?: string) => {
      if (notificationId) {
        setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
      } else {
        setNotifications([]);
      }
      try {
        const remaining = await markMemberNotificationRead({
          notificationId,
          memberId: resolvedMemberId,
        });
        setNotifications(remaining);
      } catch {
        // Keep optimistic UI state on transient error; next poll reconciles cleanly
      }
    },
    [resolvedMemberId]
  );

  useEffect(() => {
    if (status === "authenticated") {
      void refetch({ silent: false });
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
  }, [status, refetch]);

  useEffect(() => {
    if (!liveSync || status !== "authenticated" || !resolvedMemberId) {
      return;
    }

    const handleForegroundSync = () => {
      if (document.visibilityState === "visible") {
        void refetch({ silent: true });
      }
    };

    window.addEventListener("focus", handleForegroundSync);
    document.addEventListener("visibilitychange", handleForegroundSync);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && !mutatingRef.current) {
        void refetch({ silent: true });
      }
    }, pollIntervalMs);

    return () => {
      window.removeEventListener("focus", handleForegroundSync);
      document.removeEventListener("visibilitychange", handleForegroundSync);
      window.clearInterval(interval);
    };
  }, [liveSync, pollIntervalMs, refetch, resolvedMemberId, status]);

  useEffect(() => {
    if (!syncNotice) return;
    const t = window.setTimeout(() => setSyncNotice(null), 8000);
    return () => window.clearTimeout(t);
  }, [syncNotice]);

  const activePlan = useMemo(() => {
    if (plans.length === 0) return null;
    return plans[0] ?? null;
  }, [plans]);

  const latestAvoidWorkouts = useMemo(() => {
    if (avoidOverrides && avoidOverrides.length > 0) return avoidOverrides;
    const logs = stats?.weekly_readiness ?? [];
    for (let i = logs.length - 1; i >= 0; i--) {
      if ((logs[i].avoid_workouts?.length ?? 0) > 0) {
        return logs[i].avoid_workouts ?? [];
      }
    }
    return [];
  }, [avoidOverrides, stats?.weekly_readiness]);

  const latestRecoveryTips = useMemo(() => {
    if (tipsOverrides && tipsOverrides.length > 0) return tipsOverrides;
    const logs = stats?.weekly_readiness ?? [];
    for (let i = logs.length - 1; i >= 0; i--) {
      if ((logs[i].recovery_tips?.length ?? 0) > 0) {
        return logs[i].recovery_tips ?? [];
      }
    }
    return [];
  }, [tipsOverrides, stats?.weekly_readiness]);

  const latestConditionNote = useMemo(() => {
    if (conditionNoteOverride) return conditionNoteOverride;
    const logs = stats?.weekly_readiness ?? [];
    for (let i = logs.length - 1; i >= 0; i--) {
      if (
        (logs[i].avoid_workouts?.length ?? 0) > 0 ||
        (logs[i].recovery_tips?.length ?? 0) > 0
      ) {
        return logs[i].medical_condition || logs[i].issue_description || null;
      }
    }
    return null;
  }, [conditionNoteOverride, stats?.weekly_readiness]);

  const createPlan = useCallback(
    async (
      input: Omit<CreateManualWorkoutPlanInput, "memberId"> & { memberId?: string }
    ) => {
      const targetMemberId = input.memberId ?? resolvedMemberId;
      if (!targetMemberId) {
        const msg = "memberId is required to create a workout plan.";
        setError(msg);
        throw new Error(msg);
      }

      setMutating(true);
      setError(null);
      try {
        const plan = await createWorkoutPlanService({
          ...input,
          memberId: targetMemberId,
        });
        suppressNextSyncNoticeRef.current = true;
        await refetch({ silent: true });
        return plan;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to create workout plan";
        setError(msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch, resolvedMemberId]
  );

  const generatePlan = useCallback(
    async (
      input: Omit<GenerateWorkoutPlanInput, "memberId"> & { memberId?: string }
    ) => {
      const targetMemberId = input.memberId ?? resolvedMemberId;
      if (!targetMemberId) {
        const msg = "memberId is required to generate a workout plan.";
        setError(msg);
        throw new Error(msg);
      }

      setMutating(true);
      setError(null);
      try {
        const plan = await generateWorkoutPlanService({
          ...input,
          memberId: targetMemberId,
        });
        suppressNextSyncNoticeRef.current = true;
        await refetch({ silent: true });
        return plan;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Failed to generate workout plan";
        setError(msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch, resolvedMemberId]
  );

  const rebalance = useCallback(
    async (
      input: Omit<RebalanceWorkoutInput, "memberId"> & { memberId?: string }
    ) => {
      const targetMemberId = input.memberId ?? resolvedMemberId;
      if (!targetMemberId) {
        const msg = "memberId is required to submit a readiness check-in.";
        setError(msg);
        throw new Error(msg);
      }

      setMutating(true);
      setError(null);
      try {
        const result = await rebalanceWorkoutService({
          ...input,
          memberId: targetMemberId,
        });
        if (result.alert_banner) {
          setAlertBanner(result.alert_banner);
        }
        if (result.avoid_workouts?.length) {
          setAvoidOverrides(result.avoid_workouts);
        }
        if (result.recovery_tips?.length) {
          setTipsOverrides(result.recovery_tips);
        }
        if (input.medicalCondition || input.issueDescription) {
          setConditionNoteOverride(
            [input.medicalCondition, input.issueDescription]
              .filter(Boolean)
              .join(" — ")
          );
        }
        if (result.diet_plan) {
          setDietPlan(result.diet_plan);
        }
        suppressNextSyncNoticeRef.current = true;
        await refetch({ silent: true });
        return result;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to rebalance workout";
        setError(msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch, resolvedMemberId]
  );

  const generateDiet = useCallback(
    async (
      input: Omit<GenerateDietPlanInput, "memberId"> & { memberId?: string }
    ) => {
      const targetMemberId = input.memberId ?? resolvedMemberId;
      if (!targetMemberId) {
        const msg = "memberId is required to generate a diet plan.";
        setError(msg);
        throw new Error(msg);
      }

      setMutating(true);
      setError(null);
      try {
        const plan = await generateDietPlanService({
          ...input,
          memberId: targetMemberId,
        });
        setDietPlan(plan);
        return plan;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to generate diet plan";
        setError(msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [resolvedMemberId]
  );

  const toggleExercise = useCallback(
    async (
      day: string,
      exerciseId: string,
      completed?: boolean,
      explicitPlanId?: string
    ) => {
      const targetPlanId = explicitPlanId ?? activePlan?.id;
      if (!targetPlanId) {
        throw new Error("No active workout plan selected");
      }

      const previousPlans = plans;
      setPlans((current) =>
        current.map((plan) => {
          if (plan.id !== targetPlanId) return plan;
          return {
            ...plan,
            routines: plan.routines.map((routine) => {
              if (routine.day.toLowerCase() !== day.toLowerCase()) return routine;
              return {
                ...routine,
                exercises: routine.exercises.map((ex) => {
                  if (ex.id !== exerciseId) return ex;
                  return {
                    ...ex,
                    completed:
                      typeof completed === "boolean"
                        ? completed
                        : !ex.completed,
                  };
                }),
              };
            }),
          };
        })
      );

      setMutating(true);
      setError(null);
      try {
        suppressNextSyncNoticeRef.current = true;
        const result = await toggleExerciseService({
          planId: targetPlanId,
          day,
          exerciseId,
          completed,
        });
        lastPlanSigRef.current = getPlanSignature(result.plan);
        setPlans((current) =>
          current.map((p) => (p.id === result.plan.id ? result.plan : p))
        );
        setStats(result.stats);
      } catch (err) {
        setPlans(previousPlans);
        const msg =
          err instanceof Error ? err.message : "Failed to update exercise";
        setError(msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [activePlan?.id, plans]
  );

  const updatePlan = useCallback(
    async (input: UpdateWorkoutPlanInput) => {
      setMutating(true);
      setError(null);
      try {
        suppressNextSyncNoticeRef.current = true;
        const updated = await updateWorkoutPlanService(input);
        lastPlanSigRef.current = getPlanSignature(updated);
        await refetch({ silent: true });
        return updated;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to update workout plan";
        setError(msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch]
  );

  const publishPlan = useCallback(
    async (explicitPlanId?: string) => {
      const targetPlanId = explicitPlanId ?? plans[0]?.id;
      if (!targetPlanId) {
        throw new Error("No workout plan available to publish");
      }
      return updatePlan({ planId: targetPlanId, status: "published" });
    },
    [plans, updatePlan]
  );

  return {
    plans,
    activePlan,
    notifications,
    stats,
    dietPlan,
    latestAvoidWorkouts,
    latestRecoveryTips,
    latestConditionNote,
    loading,
    mutating,
    syncing,
    lastSyncedAt,
    syncNotice,
    error,
    alertBanner,
    refetch,
    syncNow,
    dismissNotification,
    createPlan,
    generatePlan,
    rebalance,
    generateDiet,
    toggleExercise,
    updatePlan,
    publishPlan,
    clearAlert,
    clearError,
    clearSyncNotice,
  };
}
