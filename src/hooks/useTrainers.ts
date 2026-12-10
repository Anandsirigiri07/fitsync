"use client";

import { useCallback, useEffect, useState } from "react";
import {
  assignTrainer,
  createTrainer,
  fetchTrainers,
} from "@/services/profileService";
import { fetchWorkoutStats } from "@/services/workoutService";
import type {
  AssignTrainerInput,
  CreateTrainerInput,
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
  refetch: () => Promise<void>;
  addTrainer: (input: CreateTrainerInput) => Promise<TrainerWithStats>;
  assignMember: (input: AssignTrainerInput) => Promise<TrainerAssignment>;
}

export function useTrainers(): UseTrainersResult {
  const [trainers, setTrainers] = useState<TrainerWithStats[]>([]);
  const [alerts, setAlerts] = useState<WorkoutStats["trainer_alerts"]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [mutating, setMutating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [trainerList, stats] = await Promise.all([
        fetchTrainers(),
        fetchWorkoutStats(),
      ]);
      setTrainers(trainerList);
      setAlerts(stats.trainer_alerts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load trainers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const addTrainer = useCallback(
    async (input: CreateTrainerInput) => {
      setMutating(true);
      setError(null);
      try {
        const created = await createTrainer(input);
        await refetch();
        return created;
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
