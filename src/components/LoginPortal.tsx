"use client";

import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  clearNeonGoogleSession,
  consumeNeonGoogleJwt,
  NEON_OAUTH_INTENT_KEY,
  startNeonGoogleSignIn,
} from "@/lib/neon-auth-client";

type LoginTab = "member" | "trainer";

interface LoginPortalProps {
  initialError?: string;
  googleOAuthEnabled: boolean;
  neonAuthUrl?: string | null;
}

const DEMO_ACCOUNTS: Array<{
  label: string;
  role: LoginTab;
  email: string;
  password: string;
}> = [
  {
    label: "Rahul (Back Pain · Pro AI ₹2,000)",
    role: "member",
    email: "rahul.verma@fitsync.ai",
    password: "MemberDemo123!",
  },
  {
    label: "Arjun (Plus AI ₹1,000)",
    role: "member",
    email: "arjun.rao@fitsync.ai",
    password: "MemberDemo123!",
  },
  {
    label: "Sneha (Knee Strain · Basic ₹299)",
    role: "member",
    email: "sneha.nair@fitsync.ai",
    password: "MemberDemo123!",
  },
  {
    label: "Coach Priya (Trainer)",
    role: "trainer",
    email: "priya@fitsync.ai",
    password: "TrainerDemo123!",
  },
  {
    label: "Coach Vikram (Trainer)",
    role: "trainer",
    email: "vikram@fitsync.ai",
    password: "TrainerDemo123!",
  },
];

function resolveInitialError(errorParam?: string): string | null {
  if (!errorParam) return null;
  if (errorParam === "TrainerAccessDenied" || errorParam === "AccessDenied") {
    return "Access Denied: Trainer accounts can only be created by the Center Manager.";
  }
  if (errorParam === "OAuthSignin" || errorParam === "OAuthCallbackError") {
    return "Google Sign-In could not be completed. Verify GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in environment settings.";
  }
  return "Authentication failed. Please try again.";
}

export function LoginPortal({
  initialError,
  googleOAuthEnabled,
  neonAuthUrl,
}: LoginPortalProps) {
  const {
    signInWithGoogle,
    signInWithNeonAuth,
    signInWithCredentials,
    registerMember,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<LoginTab>("member");
  const [isRegisterMode, setIsRegisterMode] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fitnessGoal, setFitnessGoal] = useState("General Fitness");
  const [injuries, setInjuries] = useState("None");

  const [submitting, setSubmitting] = useState(false);
  const [oauthSyncing, setOauthSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(() =>
    resolveInitialError(initialError)
  );
  const neonCallbackStartedRef = useRef(false);

  useEffect(() => {
    if (!neonAuthUrl || typeof window === "undefined") return;

    const urlParams = new URLSearchParams(window.location.search);
    const hasCallback =
      urlParams.has("neon_oauth") ||
      urlParams.has("neon_auth_session_verifier");

    if (!hasCallback || neonCallbackStartedRef.current) return;
    neonCallbackStartedRef.current = true;

    let intent: LoginTab = "member";
    try {
      const saved = sessionStorage.getItem(NEON_OAUTH_INTENT_KEY);
      if (saved === "trainer") {
        intent = "trainer";
      }
      sessionStorage.removeItem(NEON_OAUTH_INTENT_KEY);
    } catch {
      // Ignore storage access errors
    }

    setActiveTab(intent);
    setOauthSyncing(true);
    setErrorMsg(null);

    const finalizeNeonOAuth = async () => {
      try {
        const jwt = await consumeNeonGoogleJwt(neonAuthUrl);

        // Clean callback query params from address bar after exchange
        urlParams.delete("neon_oauth");
        urlParams.delete("neon_auth_session_verifier");
        const remaining = urlParams.toString();
        const cleanUrl = `${window.location.pathname}${remaining ? `?${remaining}` : ""}${window.location.hash}`;
        window.history.replaceState({}, document.title, cleanUrl);

        if (!jwt) {
          setErrorMsg(
            "Google Sign-In did not return a verified session. Please try again."
          );
          return;
        }

        const res = await signInWithNeonAuth({
          neonToken: jwt,
          loginRole: intent,
          callbackUrl: "/",
        });

        if (!res.ok) {
          if (res.code === "trainer_access_denied") {
            await clearNeonGoogleSession(neonAuthUrl);
          }
          setErrorMsg(
            res.error ?? "Google Sign-In could not be verified. Please try again."
          );
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Google Sign-In failed. Please try again."
        );
      } finally {
        setOauthSyncing(false);
      }
    };

    void finalizeNeonOAuth();
  }, [neonAuthUrl, signInWithNeonAuth]);

  const handleTabChange = (tab: LoginTab) => {
    setActiveTab(tab);
    setErrorMsg(null);
    if (tab === "trainer") {
      setIsRegisterMode(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    if (!googleOAuthEnabled && !neonAuthUrl) {
      setErrorMsg(
        "Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET or NEON_AUTH_BASE_URL in Vercel / .env."
      );
      return;
    }

    setSubmitting(true);
    try {
      if (googleOAuthEnabled) {
        await signInWithGoogle(activeTab, "/");
      } else if (neonAuthUrl) {
        await startNeonGoogleSignIn(neonAuthUrl, activeTab);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to start Google Sign-In."
      );
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      if (activeTab === "member" && isRegisterMode) {
        const res = await registerMember({
          full_name: fullName,
          email,
          password,
          fitness_goal: fitnessGoal,
          injuries,
        });
        if (!res.ok) {
          setErrorMsg(res.error ?? "Registration failed.");
        }
      } else {
        const res = await signInWithCredentials({
          email,
          password,
          loginRole: activeTab,
          callbackUrl: "/",
        });
        if (!res.ok) {
          setErrorMsg(res.error ?? "Sign-in failed.");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setActiveTab(account.role);
    setIsRegisterMode(false);
    setEmail(account.email);
    setPassword(account.password);
    setErrorMsg(null);
  };

  return (
    <main className="min-h-screen bg-light-background text-light-on-background flex items-center justify-center px-4 py-8">
      <section className="w-full max-w-md bg-light-surface border border-light-outline-variant rounded-xl p-8 shadow-sm">
        <div className="mb-6 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-primary-container text-sage-green border border-light-outline-variant font-label text-label-sm mb-3">
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              eco
            </span>
            <span>FITSYNC AI</span>
          </div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            {activeTab === "trainer"
              ? "Trainer Co-Pilot Login"
              : isRegisterMode
                ? "Create Member Account"
                : "Welcome Back"}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            {activeTab === "trainer"
              ? "Invite-only access for Center Manager-approved coaches."
              : "Adaptive training, recovery check-ins, and live class booking."}
          </p>
        </div>

        {/* Role Selector Toggle */}
        <div
          role="tablist"
          aria-label="Login Portal Role"
          className="relative grid grid-cols-2 gap-1.5 p-1 bg-light-surface-container rounded-md mb-5 border border-light-outline-variant"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "member"}
            onClick={() => handleTabChange("member")}
            className={`py-2.5 px-3 rounded font-label text-label-lg transition-all duration-tab-slide ${
              activeTab === "member"
                ? "bg-light-surface text-sage-green font-semibold shadow-sm"
                : "text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            Member Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "trainer"}
            onClick={() => handleTabChange("trainer")}
            className={`py-2.5 px-3 rounded font-label text-label-lg transition-all duration-tab-slide ${
              activeTab === "trainer"
                ? "bg-light-surface text-sage-green font-semibold shadow-sm"
                : "text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            Trainer Login
          </button>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="animate-slide-down p-3 rounded-md bg-terracotta-container border border-terracotta-amber text-on-terracotta-container font-body text-body-md mb-4"
          >
            {errorMsg}
          </div>
        ) : null}

        {/* Google OAuth 1-Click Sign-In */}
        <button
          type="button"
          disabled={submitting || oauthSyncing}
          onClick={() => void handleGoogleLogin()}
          className="w-full py-2.5 px-4 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-lg font-semibold flex items-center justify-center gap-2.5 hover:bg-light-surface-container-low transition-colors duration-state-change disabled:opacity-60"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.52 12.27c0-.85-.08-1.68-.22-2.47H12v4.68h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1A12 12 0 0 0 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.57.37-2.29V6.61H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4-3.1Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.27 6.61l4 3.1C6.22 6.86 8.87 4.75 12 4.75Z"
            />
          </svg>
          <span>
            {oauthSyncing
              ? "Completing Google Sign-In..."
              : "Continue with Google"}
          </span>
        </button>

        <div className="flex items-center gap-3 my-4 text-light-outline font-label text-label-sm">
          <div className="flex-1 h-px bg-light-outline-variant" />
          <span>OR CONTINUE WITH EMAIL</span>
          <div className="flex-1 h-px bg-light-outline-variant" />
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleSubmit} className="grid gap-3">
          {activeTab === "member" && isRegisterMode ? (
            <label className="grid gap-1 font-label text-label-md text-light-on-surface">
              <span>Full Name</span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Meera Krishnan"
                className="rounded border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-sage-green focus:ring-sage-green"
              />
            </label>
          ) : null}

          <label className="grid gap-1 font-label text-label-md text-light-on-surface">
            <span>Email Address</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                activeTab === "trainer" ? "coach@fitsync.ai" : "member@fitsync.ai"
              }
              className="rounded border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-sage-green focus:ring-sage-green"
            />
          </label>

          <label className="grid gap-1 font-label text-label-md text-light-on-surface">
            <span>Password</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="rounded border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-sage-green focus:ring-sage-green"
            />
          </label>

          {activeTab === "member" && isRegisterMode ? (
            <>
              <label className="grid gap-1 font-label text-label-md text-light-on-surface">
                <span>Primary Fitness Goal</span>
                <input
                  type="text"
                  value={fitnessGoal}
                  onChange={(e) => setFitnessGoal(e.target.value)}
                  placeholder="Fat Loss, Muscle Gain, Mobility..."
                  className="rounded border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-sage-green focus:ring-sage-green"
                />
              </label>

              <label className="grid gap-1 font-label text-label-md text-light-on-surface">
                <span>Injuries or Limitations</span>
                <input
                  type="text"
                  value={injuries}
                  onChange={(e) => setInjuries(e.target.value)}
                  placeholder="None, Lower back pain, Left knee strain..."
                  className="rounded border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-sage-green focus:ring-sage-green"
                />
              </label>
            </>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 w-full py-2.5 px-4 rounded-md bg-sage-green text-light-on-primary font-label text-label-lg font-semibold shadow-sm hover:bg-sage-green-hover transition-colors duration-state-change disabled:opacity-60"
          >
            {submitting
              ? "Authenticating..."
              : activeTab === "member" && isRegisterMode
                ? "Create Member Account"
                : activeTab === "trainer"
                  ? "Sign In to Trainer Studio"
                  : "Sign In to Member Portal"}
          </button>
        </form>

        {activeTab === "member" ? (
          <div className="mt-4 text-center font-body text-body-md text-light-on-surface-variant">
            {isRegisterMode ? "Already have an account? " : "New Member? "}
            <button
              type="button"
              onClick={() => {
                setIsRegisterMode((prev) => !prev);
                setErrorMsg(null);
              }}
              className="text-sage-green font-semibold underline hover:text-sage-green-hover"
            >
              {isRegisterMode ? "Sign In" : "Create Account"}
            </button>
          </div>
        ) : (
          <p className="mt-4 text-center font-label text-label-md text-light-on-surface-variant">
            Trainer accounts are invite-only and provisioned by the Center Manager.
          </p>
        )}

        {/* Demo Quick-Fill Helper */}
        <div className="mt-6 pt-4 border-t border-light-outline-variant">
          <p className="font-label text-label-sm uppercase tracking-wider text-light-outline mb-2">
            Demo Quick-Fill (Seeded Credentials)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                onClick={() => handleQuickFill(acct)}
                className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-md hover:border-sage-green transition-colors"
              >
                {acct.label}
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
