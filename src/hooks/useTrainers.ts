"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import {
  adminCreateTrainer,
  assignTrainer,
  fetchTrainers,
} from "@/services/profileService";
import { fetchWorkoutStats } from "@/services/workoutService";
import type {
  AdminCreateTrainerInput,
  AssignTrainerInput,
  TrainerAssignment,
  TrainerWithStats,
  WorkoutStats,
} from "@/types/fitsync";

export interface UseTrainersResult {
  trainers: TrainerWithStats[];
  alerts: WorkoutStats["trainer_alerts"];
  loading: boolean;
  mutating: boolean;
  error: string | null;
  refetch: (options?: { silent?: boolean }) => Promise<void>;
  addTrainer: (
    input: AdminCreateTrainerInput
  ) => Promise<{ trainer: TrainerWithStats; message: string }>;
  assignMember: (input: AssignTrainerInput) => Promise<TrainerAssignment>;
}

export function useTrainers(): UseTrainersResult {
  const { status } = useSession();
  const [trainers, setTrainers] = useState<TrainerWithStats[]>([]);
  const [alerts, setAlerts] = useState<WorkoutStats["trainer_alerts"]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [mutating, setMutating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const mutatingRef = useRef<boolean>(false);

  useEffect(() => {
    mutatingRef.current = mutating;
  }, [mutating]);

  const refetch = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = Boolean(opts?.silent);
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const [trainerList, stats] = await Promise.all([
        fetchTrainers(),
        fetchWorkoutStats(),
      ]);
      setTrainers(trainerList);
      setAlerts(stats.trainer_alerts);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : "Failed to load trainers");
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") {
      void refetch({ silent: false });
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
  }, [status, refetch]);

  useEffect(() => {
    if (status !== "authenticated") return;
    const onForeground = () => {
      if (document.visibilityState === "visible" && !mutatingRef.current) {
        void refetch({ silent: true });
      }
    };
    window.addEventListener("focus", onForeground);
    document.addEventListener("visibilitychange", onForeground);
    const interval = window.setInterval(onForeground, 6000);
    return () => {
      window.removeEventListener("focus", onForeground);
      document.removeEventListener("visibilitychange", onForeground);
      window.clearInterval(interval);
    };
  }, [refetch, status]);

  const addTrainer = useCallback(
    async (input: AdminCreateTrainerInput) => {
      setMutating(true);
      setError(null);
      try {
        const result = await adminCreateTrainer(input);
        await refetch();
        return result;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to add trainer");
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch]
  );

  const assignMember = useCallback(
    async (input: AssignTrainerInput) => {
      setMutating(true);
      setError(null);
      try {
        const assignment = await assignTrainer(input);
        await refetch();
        return assignment;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to assign trainer"
        );
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch]
  );

  return {
    trainers,
    alerts,
    loading,
    mutating,
    error,
    refetch,
    addTrainer,
    assignMember,
  };
}
