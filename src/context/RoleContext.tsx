"use client";

import React, { createContext, useContext, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import type { AuthUser, UserRole } from "@/types/fitsync";

export interface RoleContextValue {
  /** Currently authenticated user from Auth.js session */
  user: AuthUser | null;
  /** Authenticated user's locked RBAC role */
  role: UserRole | null;
  /** Backwards-compatible alias for user */
  activeProfile: AuthUser | null;
  /** Backwards-compatible alias for role (defaults to 'member' while loading) */
  activeRole: UserRole;
  loading: boolean;
  isAuthenticated: boolean;
  signOut: (callbackUrl?: string) => Promise<void>;
}

const RoleContext = createContext<RoleContextValue | null>(null);

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const { user, role, isLoading, isAuthenticated, signOut } = useAuth();

  const value = useMemo<RoleContextValue>(
    () => ({
      user,
      role,
      activeProfile: user,
      activeRole: role ?? "member",
      loading: isLoading,
      isAuthenticated,
      signOut,
    }),
    [user, role, isLoading, isAuthenticated, signOut]
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useOptionalDemoRole(): RoleContextValue | null {
  return useContext(RoleContext);
}

/**
 * Session-backed role context hook. Prefer `useAuth()` in new Stitch UI components.
 */
export function useDemoRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) {
    throw new Error("useDemoRole must be used within a <RoleProvider>");
  }
  return ctx;
}
