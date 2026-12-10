"use client";

import React from "react";
import Link from "next/link";
import { StitchTopNav } from "@/components/StitchTopNav";
import { useAuth, useSubscriptions } from "@/hooks";
import { getPortalPathForRole } from "@/lib/auth-constants";
import type { SubscriptionTier, UserRole } from "@/types/fitsync";

interface PricingPortalViewProps {
  initialRole?: UserRole | null;
}

const COMPARISON_ROWS: Array<{
  feature: string;
  basic: string;
  premium: string;
}> = [
  {
    feature: "Structured Workout Checklist & Rest Timers",
    basic: "Included",
    premium: "Included",
  },
  {
    feature: "Class Bookings & Automatic Waitlist Queue",
    basic: "Included",
    premium: "Included",
  },
  {
    feature: "Manual Sleep & Soreness Daily Logging",
    basic: "Included (Log Only)",
    premium: "Included + Auto AI Trigger",
  },
  {
    feature: "Gemini 3.5 Flash-Lite Injury-Safe Plan Builder",
    basic: "Locked (Upgrade Required)",
    premium: "Unlimited AI Splits & Form Cues",
  },
  {
    feature: "AI Fatigue & Soreness Auto-Rebalancer",
    basic: "Locked",
    premium: "Auto-Swaps to Recovery + Trainer Alert",
  },
  {
    feature: "Deep AI Readiness & Adherence Analytics",
    basic: "Basic Consistency Bars",
    premium: "Full Recovery Trends & Coach Alerts",
  },
];

export function PricingPortalView({ initialRole }: PricingPortalViewProps) {
  const { user, isAuthenticated, role } = useAuth();
  const {
    plans,
    currentTier,
    activeSubscription,
    summary,
    mutating,
    error,
    lastMessage,
    switchPlan,
  } = useSubscriptions();

  const effectiveRole = role ?? initialRole ?? null;
  const backHref = effectiveRole ? getPortalPathForRole(effectiveRole) : "/login";

  const handleSelectPlan = async (tier: SubscriptionTier) => {
    if (!isAuthenticated || effectiveRole !== "member") return;
    await switchPlan(tier);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      {effectiveRole ? (
        <StitchTopNav
          activePortal={effectiveRole}
          tooltipTitle="Subscription Plans"
          tooltipDescription="Manage Basic Normal Training vs. AI Premium Analysis access."
        />
      ) : (
        <header className="h-16 bg-light-surface border-b border-light-outline-variant px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-primary-container text-sage-green border border-light-outline-variant">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                eco
              </span>
            </span>
            <span className="font-headline text-headline-md text-light-on-surface">
              FitSync AI
            </span>
          </div>
          <Link
            href="/login"
            className="px-4 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-lg font-semibold hover:bg-sage-green-hover transition-colors"
          >
            Sign In
          </Link>
        </header>
      )}

      <main className="flex-1 p-6 max-w-6xl w-full mx-auto flex flex-col gap-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-primary-container text-sage-green border border-light-outline-variant font-label text-label-sm mb-2">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                workspace_premium
              </span>
              <span>FITSYNC SUBSCRIPTION PLANS</span>
            </div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Choose Normal Training or Unlock Full AI Analysis
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Basic members get full studio workouts, class bookings, and manual check-ins. AI Premium unlocks Gemini 3.5 Flash-Lite workout generation, fatigue auto-rebalancing, and deep recovery insights.
            </p>
          </div>

          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-surface border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low self-start sm:self-center shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span>
              {effectiveRole ? `Back to ${effectiveRole === "admin" ? "Owner" : effectiveRole === "trainer" ? "Trainer" : "Member"} Portal` : "Back to Login"}
            </span>
          </Link>
        </div>

        {/* Status Banner */}
        {effectiveRole === "member" ? (
          <section className="bg-light-surface border border-light-outline-variant rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex items-center justify-center w-10 h-10 rounded-full shrink-0 ${
                  currentTier === "premium"
                    ? "bg-sage-green text-light-on-primary"
                    : "bg-light-surface-container text-light-on-surface-variant"
                }`}
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {currentTier === "premium" ? "auto_awesome" : "fitness_center"}
                </span>
              </span>
              <div>
                <p className="font-title text-title-md text-light-on-surface">
                  Current Plan:{" "}
                  <span className="text-sage-green">
                    {currentTier === "premium" ? "AI Premium ($49/mo)" : "Basic Training ($19/mo)"}
                  </span>
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {currentTier === "premium"
                    ? `All Gemini AI injury analysis & recovery rebalancing features unlocked · ${activeSubscription?.ai_credits_used ?? 0} AI analyses used.`
                    : "Normal training active. Upgrade below to unlock Gemini AI recovery rebalancing & injury-safe plan analysis."}
                </p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-full font-label text-label-md font-semibold self-start sm:self-center ${
                currentTier === "premium"
                  ? "bg-light-primary-container text-light-on-primary-container border border-sage-green/40"
                  : "bg-light-surface-container text-light-on-surface-variant"
              }`}
            >
              {currentTier === "premium" ? "AI Analysis Active" : "Standard Access"}
            </span>
          </section>
        ) : effectiveRole === "admin" && summary ? (
          <section className="bg-light-primary-container border border-sage-green/40 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-title text-title-md text-light-on-primary-container">
                Studio Subscription Revenue: ${summary.monthly_recurring_revenue}/mo ({summary.premium_count} AI Premium · {summary.basic_count} Basic)
              </p>
              <p className="font-body text-body-md text-light-on-primary-container">
                Signed in as Center Manager ({user?.email}). View live revenue &amp; AI analysis graphs in the Owner Portal.
              </p>
            </div>
            <Link
              href="/admin?tab=subscriptions"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-md font-semibold hover:bg-sage-green-hover shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                analytics
              </span>
              <span>Open Subscriptions &amp; Graphs</span>
            </Link>
          </section>
        ) : null}

        {lastMessage ? (
          <div
            role="status"
            className="animate-slide-down p-3.5 rounded-lg bg-light-primary-container border border-sage-green text-light-on-primary-container font-body text-body-md flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check_circle
            </span>
            <span>{lastMessage}</span>
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-terracotta-container border border-terracotta-amber text-on-terracotta-container font-body text-body-md"
          >
            {error}
          </div>
        ) : null}

        {/* Pricing Cards */}
        <section
          aria-label="Subscription plan options"
          className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch"
        >
          {plans.map((plan) => {
            const isCurrent = effectiveRole === "member" && currentTier === plan.tier;
            const isPremiumCard = plan.tier === "premium";

            return (
              <article
                key={plan.tier}
                className={`rounded-xl p-6 flex flex-col justify-between gap-6 border shadow-sm transition-shadow hover:shadow-md ${
                  isPremiumCard
                    ? "bg-light-surface border-2 border-sage-green relative"
                    : "bg-light-surface border-light-outline-variant"
                }`}
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-3 py-1 rounded-full font-label text-label-sm uppercase tracking-wider font-semibold ${
                        isPremiumCard
                          ? "bg-sage-green text-light-on-primary"
                          : "bg-light-surface-container text-light-on-surface-variant"
                      }`}
                    >
                      {plan.badge}
                    </span>
                    {isCurrent ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-light-primary-container text-sage-green border border-sage-green/40 font-label text-label-sm font-semibold">
                        Current Plan
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <h2 className="font-headline text-headline-lg text-light-on-surface">
                      {plan.name}
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                      {plan.tagline}
                    </p>
                  </div>

                  <div className="flex items-baseline gap-1 pb-4 border-b border-light-outline-variant">
                    <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
                      ${plan.monthly_price}
                    </span>
                    <span className="font-label text-label-md text-light-on-surface-variant">
                      / month
                    </span>
                  </div>

                  <ul className="flex flex-col gap-2.5">
                    {plan.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 font-body text-body-md text-light-on-surface"
                      >
                        <span
                          className="material-symbols-outlined text-[18px] text-sage-green shrink-0 mt-0.5"
                          aria-hidden="true"
                        >
                          check_circle
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                    {plan.limitations.map((lim) => (
                      <li
                        key={lim}
                        className="flex items-start gap-2.5 font-body text-body-md text-light-on-surface-variant"
                      >
                        <span
                          className="material-symbols-outlined text-[18px] text-terracotta-amber shrink-0 mt-0.5"
                          aria-hidden="true"
                        >
                          lock
                        </span>
                        <span>{lim}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  {effectiveRole === "member" ? (
                    <button
                      type="button"
                      disabled={isCurrent || mutating}
                      onClick={() => void handleSelectPlan(plan.tier)}
                      className={`w-full py-2.5 px-4 rounded-md font-label text-label-lg font-semibold transition-colors disabled:opacity-60 ${
                        isCurrent
                          ? "bg-light-surface-container text-light-on-surface-variant cursor-default"
                          : isPremiumCard
                            ? "bg-sage-green text-light-on-primary hover:bg-sage-green-hover"
                            : "bg-light-surface text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
                      }`}
                    >
                      {isCurrent
                        ? "Active Plan"
                        : mutating
                          ? "Updating Subscription..."
                          : isPremiumCard
                            ? "Upgrade to AI Premium"
                            : "Switch to Basic Training"}
                    </button>
                  ) : effectiveRole === "admin" ? (
                    <Link
                      href="/admin?tab=subscriptions"
                      className="block text-center w-full py-2.5 px-4 rounded-md bg-light-surface border border-sage-green text-sage-green font-label text-label-lg font-semibold hover:bg-light-primary-container transition-colors"
                    >
                      Manage Member Tiers in Owner Portal
                    </Link>
                  ) : effectiveRole === "trainer" ? (
                    <Link
                      href="/trainer"
                      className="block text-center w-full py-2.5 px-4 rounded-md bg-light-surface-container text-light-on-surface font-label text-label-lg font-semibold hover:bg-light-surface-container-low transition-colors"
                    >
                      Return to Trainer Studio
                    </Link>
                  ) : (
                    <Link
                      href="/login"
                      className={`block text-center w-full py-2.5 px-4 rounded-md font-label text-label-lg font-semibold transition-colors ${
                        isPremiumCard
                          ? "bg-sage-green text-light-on-primary hover:bg-sage-green-hover"
                          : "bg-light-surface border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
                      }`}
                    >
                      Sign In to Activate {plan.name}
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </section>

        {/* Feature Comparison Matrix */}
        <section className="bg-light-surface border border-light-outline-variant rounded-xl p-5 shadow-sm overflow-x-auto">
          <h2 className="font-headline text-headline-md text-light-on-surface mb-3">
            Feature Access Breakdown: Basic vs. AI Premium
          </h2>
          <table className="w-full text-left border-collapse text-body-md">
            <thead>
              <tr className="border-b border-light-outline-variant text-label-md text-light-on-surface-variant">
                <th className="py-2.5 pr-4 font-semibold">Capability</th>
                <th className="py-2.5 px-4 font-semibold">Basic Training ($19/mo)</th>
                <th className="py-2.5 pl-4 font-semibold text-sage-green">AI Premium ($49/mo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature}>
                  <td className="py-2.5 pr-4 font-medium text-light-on-surface">
                    {row.feature}
                  </td>
                  <td className="py-2.5 px-4 text-light-on-surface-variant">
                    {row.basic}
                  </td>
                  <td className="py-2.5 pl-4 font-medium text-sage-green">
                    {row.premium}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}
