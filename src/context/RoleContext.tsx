"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { fetchProfiles } from "@/services/profileService";
import type { Profile, UserRole } from "@/types/fitsync";

const STORAGE_KEY = "fitsync_demo_profile_id";

export interface RoleContextValue {
  /** Currently active demo user profile (Admin, Trainer, or Member) */
  activeProfile: Profile | null;
  /** Convenience getter for activeProfile?.role (defaults to 'admin' while loading) */
  activeRole: UserRole;
  /** All available profiles fetched from /api/profiles */
  profiles: Profile[];
  /** Profiles grouped by role for quick persona pickers */
  profilesByRole: Record<UserRole, Profile[]>;
  loading: boolean;
  error: string | null;
  /**
   * 1-click switch to a role ('admin' | 'trainer' | 'member') or a specific profileId.
   * Example: switchRole('member') -> Rahul Verma; switchRole('trainer', priyaId)
   */
  switchRole: (role: UserRole, profileId?: string) => void;
  /** Switch directly to any profile by UUID */
  switchProfile: (profileId: string) => void;
  /** Re-fetch profiles from /api/profiles (useful after adding a new member or trainer) */
  refreshProfiles: () => Promise<void>;
}

const RoleContext = createContext<RoleContextValue | null>(null);

export interface RoleProviderProps {
  children: React.ReactNode;
  defaultRole?: UserRole;
}

export function RoleProvider({
  children,
  defaultRole = "admin",
}: RoleProviderProps) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const selectFallbackProfile = useCallback(
    (list: Profile[], preferredRole: UserRole): Profile | null => {
      return (
        list.find((p) => p.role === preferredRole) ??
        list[0] ??
        null
      );
    },
    []
  );

  const refreshProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchProfiles();
      setProfiles(data);

      setActiveProfileId((prevId) => {
        if (prevId && data.some((p) => p.id === prevId)) {
          return prevId;
        }
        if (typeof window !== "undefined") {
          const savedId = window.localStorage.getItem(STORAGE_KEY);
          if (savedId && data.some((p) => p.id === savedId)) {
            return savedId;
          }
        }
        const fallback = selectFallbackProfile(data, defaultRole);
        return fallback?.id ?? null;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load demo profiles"
      );
    } finally {
      setLoading(false);
    }
  }, [defaultRole, selectFallbackProfile]);

  useEffect(() => {
    void refreshProfiles();
  }, [refreshProfiles]);

  useEffect(() => {
    if (activeProfileId && typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, activeProfileId);
    }
  }, [activeProfileId]);

  const switchRole = useCallback(
    (role: UserRole, profileId?: string) => {
      if (profileId) {
        const target = profiles.find(
          (p) => p.id === profileId && p.role === role
        );
        if (target) {
          setActiveProfileId(target.id);
          return;
        }
      }
      const match = profiles.find((p) => p.role === role);
      if (match) {
        setActiveProfileId(match.id);
      }
    },
    [profiles]
  );

  const switchProfile = useCallback(
    (profileId: string) => {
      const target = profiles.find((p) => p.id === profileId);
      if (target) {
        setActiveProfileId(target.id);
      }
    },
    [profiles]
  );

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? null,
    [profiles, activeProfileId]
  );

  const profilesByRole = useMemo<Record<UserRole, Profile[]>>(
    () => ({
      admin: profiles.filter((p) => p.role === "admin"),
      trainer: profiles.filter((p) => p.role === "trainer"),
      member: profiles.filter((p) => p.role === "member"),
    }),
    [profiles]
  );

  const value = useMemo<RoleContextValue>(
    () => ({
      activeProfile,
      activeRole: activeProfile?.role ?? defaultRole,
      profiles,
      profilesByRole,
      loading,
      error,
      switchRole,
      switchProfile,
      refreshProfiles,
    }),
    [
      activeProfile,
      defaultRole,
      profiles,
      profilesByRole,
      loading,
      error,
      switchRole,
      switchProfile,
      refreshProfiles,
    ]
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

/**
 * Optional version of useDemoRole that returns null when outside <RoleProvider>.
 */
export function useOptionalDemoRole(): RoleContextValue | null {
  return useContext(RoleContext);
}

/**
 * React hook returning the active demo role profile and 1-click switchers.
 * Must be used inside `<RoleProvider>`.
 */
export function useDemoRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) {
    throw new Error("useDemoRole must be used within a <RoleProvider>");
  }
  return ctx;
}
