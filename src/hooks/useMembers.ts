"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import {
  assignTrainer,
  createMember,
  deleteMember,
  fetchMembers,
  updateMember,
} from "@/services/profileService";
import type {
  AssignTrainerInput,
  CreateMemberInput,
  MemberWithTrainer,
  TrainerAssignment,
  UpdateMemberInput,
} from "@/types/fitsync";

export interface UseMembersResult {
  members: MemberWithTrainer[];
  loading: boolean;
  mutating: boolean;
  error: string | null;
  refetch: (options?: { silent?: boolean }) => Promise<void>;
  addMember: (input: CreateMemberInput) => Promise<MemberWithTrainer>;
  editMember: (input: UpdateMemberInput) => Promise<MemberWithTrainer>;
  removeMember: (memberId: string) => Promise<void>;
  assignMemberTrainer: (input: AssignTrainerInput) => Promise<TrainerAssignment>;
}

export function useMembers(): UseMembersResult {
  const { status } = useSession();
  const [members, setMembers] = useState<MemberWithTrainer[]>([]);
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
      const data = await fetchMembers();
      setMembers(data);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : "Failed to load members");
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

  const addMember = useCallback(
    async (input: CreateMemberInput) => {
      setMutating(true);
      setError(null);
      try {
        const created = await createMember(input);
        await refetch();
        return created;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to add member");
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch]
  );

  const editMember = useCallback(
    async (input: UpdateMemberInput) => {
      setMutating(true);
      setError(null);
      try {
        const updated = await updateMember(input);
        await refetch();
        return updated;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to update member"
        );
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch]
  );

  const removeMember = useCallback(
    async (memberId: string) => {
      setMutating(true);
      setError(null);
      try {
        await deleteMember(memberId);
        await refetch();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to delete member"
        );
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch]
  );

  const assignMemberTrainer = useCallback(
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
    members,
    loading,
    mutating,
    error,
    refetch,
    addMember,
    editMember,
    removeMember,
    assignMemberTrainer,
  };
}
