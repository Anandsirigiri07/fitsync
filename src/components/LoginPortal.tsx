"use client";

import React, { useState } from "react";
import { useAuth } from "@/hooks/useAuth";

type LoginTab = "member" | "trainer";

interface LoginPortalProps {
  initialError?: string;
}

const DEMO_ACCOUNTS: Array<{
  label: string;
  role: LoginTab;
  email: string;
  password: string;
}> = [
  {
    label: "Rahul (Member · Back Pain)",
    role: "member",
    email: "rahul.verma@fitsync.ai",
    password: "MemberDemo123!",
  },
  {
    label: "Sneha (Member · Knee Strain)",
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
    return "Google Sign-In could not be completed. Verify GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.";
  }
  return "Authentication failed. Please try again.";
}

export function LoginPortal({ initialError }: LoginPortalProps) {
  const { signInWithGoogle, signInWithCredentials, registerMember } = useAuth();

  const [activeTab, setActiveTab] = useState<LoginTab>("member");
  const [isRegisterMode, setIsRegisterMode] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fitnessGoal, setFitnessGoal] = useState("General Fitness");
  const [injuries, setInjuries] = useState("None");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(() =>
    resolveInitialError(initialError)
  );

  const handleTabChange = (tab: LoginTab) => {
    setActiveTab(tab);
    setErrorMsg(null);
    if (tab === "trainer") {
      setIsRegisterMode(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await signInWithGoogle(activeTab, "/");
    } catch {
      setErrorMsg("Unable to start Google Sign-In.");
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
    <main
      style={{
        minHeight: "100vh",
        backgroundColor: "#F8F9FA",
        color: "#1F2937",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: 440,
          backgroundColor: "#FFFFFF",
          border: "1px solid #E5E7EB",
          borderRadius: 16,
          padding: 32,
          boxShadow: "0 10px 30px rgba(31, 41, 55, 0.06)",
        }}
      >
        <div style={{ marginBottom: 24, textAlign: "center" }}>
          <div
            style={{
              display: "inline-block",
              padding: "4px 12px",
              borderRadius: 999,
              backgroundColor: "#EEF5F0",
              color: "#4A7C59",
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: "0.04em",
              marginBottom: 10,
            }}
          >
            FITSYNC AI
          </div>
          <h1
            style={{
              margin: "0 0 6px",
              fontSize: 24,
              fontWeight: 700,
              color: "#1F2937",
            }}
          >
            {activeTab === "trainer"
              ? "Trainer Co-Pilot Login"
              : isRegisterMode
                ? "Create Member Account"
                : "Welcome Back"}
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: "#6B7280" }}>
            {activeTab === "trainer"
              ? "Invite-only access for Center Manager-approved coaches."
              : "Adaptive training, recovery check-ins, and live class booking."}
          </p>
        </div>

        {/* Role Selector Toggle */}
        <div
          role="tablist"
          aria-label="Login Portal Role"
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 6,
            padding: 4,
            backgroundColor: "#F3F4F6",
            borderRadius: 10,
            marginBottom: 20,
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "member"}
            onClick={() => handleTabChange("member")}
            style={{
              padding: "10px 12px",
              borderRadius: 8,
              border: "none",
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 600,
              backgroundColor: activeTab === "member" ? "#FFFFFF" : "transparent",
              color: activeTab === "member" ? "#4A7C59" : "#4B5563",
              boxShadow:
                activeTab === "member"
                  ? "0 1px 3px rgba(0, 0, 0, 0.08)"
                  : "none",
            }}
          >
            Member Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "trainer"}
            onClick={() => handleTabChange("trainer")}
            style={{
              padding: "10px 12px",
              borderRadius: 8,
              border: "none",
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 600,
              backgroundColor: activeTab === "trainer" ? "#FFFFFF" : "transparent",
              color: activeTab === "trainer" ? "#4A7C59" : "#4B5563",
              boxShadow:
                activeTab === "trainer"
                  ? "0 1px 3px rgba(0, 0, 0, 0.08)"
                  : "none",
            }}
          >
            Trainer Login
          </button>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            style={{
              padding: "12px 14px",
              borderRadius: 10,
              backgroundColor: "#FEF2F2",
              border: "1px solid #FECACA",
              color: "#991B1B",
              fontSize: 13,
              lineHeight: 1.45,
              marginBottom: 16,
            }}
          >
            {errorMsg}
          </div>
        ) : null}

        {/* Google OAuth 1-Click Sign-In */}
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleGoogleLogin()}
          style={{
            width: "100%",
            padding: "11px 16px",
            borderRadius: 10,
            border: "1px solid #D1D5DB",
            backgroundColor: "#FFFFFF",
            color: "#1F2937",
            fontSize: 14,
            fontWeight: 600,
            cursor: submitting ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
          }}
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
          Continue with Google
        </button>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            margin: "18px 0",
            color: "#9CA3AF",
            fontSize: 12,
          }}
        >
          <div style={{ flex: 1, height: 1, backgroundColor: "#E5E7EB" }} />
          <span>OR CONTINUE WITH EMAIL</span>
          <div style={{ flex: 1, height: 1, backgroundColor: "#E5E7EB" }} />
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
          {activeTab === "member" && isRegisterMode ? (
            <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 500 }}>
              Full Name
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Meera Krishnan"
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #D1D5DB",
                  fontSize: 14,
                  color: "#1F2937",
                }}
              />
            </label>
          ) : null}

          <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 500 }}>
            Email Address
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                activeTab === "trainer"
                  ? "coach@fitsync.ai"
                  : "member@fitsync.ai"
              }
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #D1D5DB",
                fontSize: 14,
                color: "#1F2937",
              }}
            />
          </label>

          <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 500 }}>
            Password
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #D1D5DB",
                fontSize: 14,
                color: "#1F2937",
              }}
            />
          </label>

          {activeTab === "member" && isRegisterMode ? (
            <>
              <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 500 }}>
                Primary Fitness Goal
                <input
                  type="text"
                  value={fitnessGoal}
                  onChange={(e) => setFitnessGoal(e.target.value)}
                  placeholder="Fat Loss, Muscle Gain, Mobility..."
                  style={{
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid #D1D5DB",
                    fontSize: 14,
                    color: "#1F2937",
                  }}
                />
              </label>

              <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 500 }}>
                Injuries or Limitations
                <input
                  type="text"
                  value={injuries}
                  onChange={(e) => setInjuries(e.target.value)}
                  placeholder="None, Lower back pain, Left knee strain..."
                  style={{
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid #D1D5DB",
                    fontSize: 14,
                    color: "#1F2937",
                  }}
                />
              </label>
            </>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            style={{
              marginTop: 4,
              padding: "11px 16px",
              borderRadius: 10,
              border: "none",
              backgroundColor: "#4A7C59",
              color: "#FFFFFF",
              fontSize: 14,
              fontWeight: 600,
              cursor: submitting ? "not-allowed" : "pointer",
            }}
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

        {/* Member Signup Toggle (hidden on Trainer tab) */}
        {activeTab === "member" ? (
          <div style={{ marginTop: 14, textAlign: "center", fontSize: 13, color: "#6B7280" }}>
            {isRegisterMode ? "Already have an account? " : "New Member? "}
            <button
              type="button"
              onClick={() => {
                setIsRegisterMode((prev) => !prev);
                setErrorMsg(null);
              }}
              style={{
                border: "none",
                background: "none",
                padding: 0,
                color: "#4A7C59",
                fontWeight: 600,
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              {isRegisterMode ? "Sign In" : "Create Account"}
            </button>
          </div>
        ) : (
          <p
            style={{
              marginTop: 14,
              marginBottom: 0,
              textAlign: "center",
              fontSize: 12,
              color: "#6B7280",
            }}
          >
            Trainer accounts are invite-only and provisioned by the Center Manager.
          </p>
        )}

        {/* Subtle Hackathon Demo Quick-Fill Helper */}
        <div
          style={{
            marginTop: 22,
            paddingTop: 16,
            borderTop: "1px solid #E5E7EB",
          }}
        >
          <p
            style={{
              margin: "0 0 8px",
              fontSize: 11,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "#9CA3AF",
            }}
          >
            Demo Quick-Fill (Seeded Credentials)
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                onClick={() => handleQuickFill(acct)}
                style={{
                  padding: "5px 9px",
                  borderRadius: 6,
                  border: "1px solid #E5E7EB",
                  backgroundColor: "#F8F9FA",
                  color: "#374151",
                  fontSize: 11,
                  cursor: "pointer",
                }}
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
