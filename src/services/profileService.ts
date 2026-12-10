import { apiRequest } from "@/services/apiClient";
import type {
  AssignTrainerInput,
  CreateMemberInput,
  CreateTrainerInput,
  MemberWithTrainer,
  Profile,
  TrainerAssignment,
  TrainerWithStats,
  UpdateMemberInput,
  UserRole,
} from "@/types/fitsync";

export async function fetchProfiles(role?: UserRole): Promise<Profile[]> {
  const query = role ? `?role=${encodeURIComponent(role)}` : "";
  const data = await apiRequest<{ profiles: Profile[] }>(`/api/profiles${query}`);
  return data.profiles;
}

export async function fetchMembers(): Promise<MemberWithTrainer[]> {
  const data = await apiRequest<{ members: MemberWithTrainer[] }>("/api/members");
  return data.members;
}

export async function createMember(
  input: CreateMemberInput
): Promise<MemberWithTrainer> {
  const data = await apiRequest<{ member: MemberWithTrainer }>("/api/members", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.member;
}

export async function updateMember(
  input: UpdateMemberInput
): Promise<MemberWithTrainer> {
  const data = await apiRequest<{ member: MemberWithTrainer }>("/api/members", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return data.member;
}

export async function deleteMember(memberId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(
    `/api/members?id=${encodeURIComponent(memberId)}`,
    { method: "DELETE" }
  );
}

export async function fetchTrainers(): Promise<TrainerWithStats[]> {
  const data = await apiRequest<{ trainers: TrainerWithStats[] }>("/api/trainers");
  return data.trainers;
}

export async function createTrainer(
  input: CreateTrainerInput
): Promise<TrainerWithStats> {
  const data = await apiRequest<{ trainer: TrainerWithStats }>("/api/trainers", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.trainer;
}

export async function assignTrainer(
  input: AssignTrainerInput
): Promise<TrainerAssignment> {
  const data = await apiRequest<{ assignment: TrainerAssignment }>(
    "/api/trainers/assign",
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
  return data.assignment;
}
