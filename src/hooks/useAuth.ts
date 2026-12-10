"use client";

import { useCallback, useMemo } from "react";
import {
  signIn as nextAuthSignIn,
  signOut as nextAuthSignOut,
  useSession,
} from "next-auth/react";
import { useRouter } from "next/navigation";
import { LOGIN_INTENT_COOKIE } from "@/lib/auth-constants";
import { registerMemberAccount } from "@/services/profileService";
import type {
  AuthUser,
  RegisterMemberInput,
  UserRole,
} from "@/types/fitsync";

export interface SignInCredentialsParams {
  email: string;
  password: string;
  loginRole?: "member" | "trainer";
  callbackUrl?: string;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  code?: string;
}

export interface UseAuthResult {
  user: AuthUser | null;
  role: UserRole | null;
  status: "loading" | "authenticated" | "unauthenticated";
  isLoading: boolean;
  isAuthenticated: boolean;
  signInWithGoogle: (
    intent?: "member" | "trainer",
    callbackUrl?: string
  ) => Promise<void>;
  signInWithNeonAuth: (params: {
    neonToken: string;
    loginRole?: "member" | "trainer";
    callbackUrl?: string;
  }) => Promise<AuthActionResult>;
  signInWithCredentials: (
    params: SignInCredentialsParams
  ) => Promise<AuthActionResult>;
  registerMember: (input: RegisterMemberInput) => Promise<AuthActionResult>;
  signOut: (callbackUrl?: string) => Promise<void>;
  refreshSession: () => Promise<void>;
}

const ERROR_MESSAGES: Record<string, string> = {
  trainer_access_denied:
    "Access Denied: Trainer accounts can only be created by the Center Manager.",
  use_google_login:
    "This account is configured for Google Sign-In. Please click Continue with Google.",
  invalid_credentials: "Invalid email or password.",
};

export function useAuth(): UseAuthResult {
  const { data: session, status, update } = useSession();
  const router = useRouter();

  const user = useMemo<AuthUser | null>(() => {
    if (!session?.user?.email) return null;
    return {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
      image: session.user.image,
    };
  }, [session]);

  const role: UserRole | null = user?.role ?? null;

  const signInWithGoogle = useCallback(
    async (intent: "member" | "trainer" = "member", callbackUrl = "/") => {
      if (typeof document !== "undefined") {
        document.cookie = `${LOGIN_INTENT_COOKIE}=${intent}; Path=/; Max-Age=300; SameSite=Lax`;
      }
      await nextAuthSignIn("google", { callbackUrl });
    },
    []
  );

  const signInWithNeonAuth = useCallback(
    async (params: {
      neonToken: string;
      loginRole?: "member" | "trainer";
      callbackUrl?: string;
    }): Promise<AuthActionResult> => {
      const res = await nextAuthSignIn("neon-auth", {
        neonToken: params.neonToken,
        loginRole: params.loginRole ?? "member",
        redirect: false,
      });

      if (!res || res.error) {
        const code = res?.code ?? "invalid_credentials";
        return {
          ok: false,
          code,
          error:
            ERROR_MESSAGES[code] ??
            "Google Sign-In verification failed. Please try again.",
        };
      }

      await update();
      router.push(params.callbackUrl ?? "/");
      router.refresh();
      return { ok: true };
    },
    [router, update]
  );

  const signInWithCredentials = useCallback(
    async (params: SignInCredentialsParams): Promise<AuthActionResult> => {
      const res = await nextAuthSignIn("credentials", {
        email: params.email,
        password: params.password,
        loginRole: params.loginRole ?? "member",
        redirect: false,
      });

      if (!res || res.error) {
        const code = res?.code ?? "invalid_credentials";
        return {
          ok: false,
          code,
          error:
            ERROR_MESSAGES[code] ??
            "Sign in failed. Please check your credentials and try again.",
        };
      }

      await update();
      router.push(params.callbackUrl ?? "/");
      router.refresh();
      return { ok: true };
    },
    [router, update]
  );

  const registerMember = useCallback(
    async (input: RegisterMemberInput): Promise<AuthActionResult> => {
      try {
        await registerMemberAccount(input);
        return await signInWithCredentials({
          email: input.email,
          password: input.password,
          loginRole: "member",
          callbackUrl: "/member",
        });
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "Failed to create member account.",
        };
      }
    },
    [signInWithCredentials]
  );

  const signOut = useCallback(async (callbackUrl = "/login") => {
    await nextAuthSignOut({ callbackUrl });
  }, []);

  const refreshSession = useCallback(async () => {
    await update();
  }, [update]);

  return {
    user,
    role,
    status,
    isLoading: status === "loading",
    isAuthenticated: status === "authenticated" && Boolean(user),
    signInWithGoogle,
    signInWithNeonAuth,
    signInWithCredentials,
    registerMember,
    signOut,
    refreshSession,
  };
}
