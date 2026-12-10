import { apiRequest } from "@/services/apiClient";
import type {
  CreateManualWorkoutPlanInput,
  DietPlan,
  GenerateDietPlanInput,
  GenerateWorkoutPlanInput,
  MemberNotification,
  RebalanceWorkoutInput,
  RebalanceWorkoutResult,
  ToggleExerciseInput,
  UpdateWorkoutPlanInput,
  WorkoutPlan,
  WorkoutStats,
} from "@/types/fitsync";

export async function fetchWorkoutPlansData(params?: {
  memberId?: string;
  trainerId?: string;
}): Promise<{ plans: WorkoutPlan[]; notifications: MemberNotification[] }> {
  const search = new URLSearchParams();
  if (params?.memberId) search.set("memberId", params.memberId);
  if (params?.trainerId) search.set("trainerId", params.trainerId);
  const qs = search.toString();
  const data = await apiRequest<{
    plans: WorkoutPlan[];
    notifications?: MemberNotification[];
  }>(`/api/workouts${qs ? `?${qs}` : ""}`);
  return {
    plans: data.plans ?? [],
    notifications: data.notifications ?? [],
  };
}

export async function fetchWorkoutPlans(params?: {
  memberId?: string;
  trainerId?: string;
}): Promise<WorkoutPlan[]> {
  const data = await fetchWorkoutPlansData(params);
  return data.plans;
}

export async function markMemberNotificationRead(input?: {
  notificationId?: string;
  memberId?: string;
}): Promise<MemberNotification[]> {
  const data = await apiRequest<{ notifications: MemberNotification[] }>(
    "/api/notifications",
    {
      method: "PATCH",
      body: JSON.stringify(input ?? {}),
    }
  );
  return data.notifications ?? [];
}

export async function createWorkoutPlan(
  input: CreateManualWorkoutPlanInput
): Promise<WorkoutPlan> {
  const data = await apiRequest<{ plan: WorkoutPlan }>("/api/workouts", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.plan;
}

export async function updateWorkoutPlan(
  input: UpdateWorkoutPlanInput
): Promise<WorkoutPlan> {
  const data = await apiRequest<{ plan: WorkoutPlan }>("/api/workouts", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return data.plan;
}

export async function generateWorkoutPlan(
  input: GenerateWorkoutPlanInput
): Promise<WorkoutPlan> {
  const data = await apiRequest<{ plan: WorkoutPlan }>(
    "/api/ai/generate-plan",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
  return data.plan;
}

export async function rebalanceWorkout(
  input: RebalanceWorkoutInput
): Promise<RebalanceWorkoutResult> {
  return apiRequest<RebalanceWorkoutResult>("/api/ai/rebalance-workout", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function toggleExercise(
  input: ToggleExerciseInput
): Promise<{ plan: WorkoutPlan; stats: WorkoutStats }> {
  return apiRequest<{ plan: WorkoutPlan; stats: WorkoutStats }>(
    "/api/workouts/toggle-exercise",
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
}

export async function fetchWorkoutStats(
  memberId?: string
): Promise<WorkoutStats> {
  const qs = memberId ? `?memberId=${encodeURIComponent(memberId)}` : "";
  return apiRequest<WorkoutStats>(`/api/workouts/stats${qs}`);
}

export async function fetchDietPlan(
  memberId?: string
): Promise<DietPlan | null> {
  const qs = memberId ? `?memberId=${encodeURIComponent(memberId)}` : "";
  const data = await apiRequest<{ diet_plan: DietPlan | null }>(
    `/api/ai/diet-plan${qs}`
  );
  return data.diet_plan;
}

export async function generateDietPlan(
  input: GenerateDietPlanInput
): Promise<DietPlan> {
  const data = await apiRequest<{ diet_plan: DietPlan }>(
    "/api/ai/diet-plan",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
  return data.diet_plan;
}
