"use client";

import React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/UserAvatar";
import type {
  SubscriptionMemberRow,
  SubscriptionSummary,
  SubscriptionTier,
  SubscriptionTrendPoint,
} from "@/types/fitsync";

interface OwnerSubscriptionsPanelProps {
  summary: SubscriptionSummary | null;
  members: SubscriptionMemberRow[];
  trends: SubscriptionTrendPoint[];
  loading: boolean;
  mutating: boolean;
  error: string | null;
  lastMessage: string | null;
  onSwitchMemberPlan: (memberId: string, planTier: SubscriptionTier) => Promise<void>;
}

export function OwnerSubscriptionsPanel({
  summary,
  members,
  trends,
  loading,
  mutating,
  error,
  lastMessage,
  onSwitchMemberPlan,
}: OwnerSubscriptionsPanelProps) {
  const mrr = summary?.monthly_recurring_revenue ?? 0;
  const premiumPct = summary?.premium_adoption_pct ?? 0;
  const basicCount = summary?.basic_count ?? 0;
  const premiumCount = summary?.premium_count ?? 0;
  const totalMembers = summary?.total_members ?? members.length;

  const ringCirc = 163.36;
  const ringOffset = (ringCirc * (1 - premiumPct / 100)).toFixed(2);

  const donutRadius = 46;
  const donutCirc = 2 * Math.PI * donutRadius;
  const premiumShare = totalMembers > 0 ? premiumCount / totalMembers : 0;
  const premiumStroke = (donutCirc * premiumShare).toFixed(2);

  const maxTrendMrr = Math.max(50, ...trends.map((t) => t.mrr));
  const maxTrendMembers = Math.max(2, ...trends.map((t) => t.basic_count + t.premium_count));

  const aiPlans = summary?.total_ai_plans_generated ?? 0;
  const aiRebalances = summary?.total_ai_rebalances_run ?? 0;
  const basicLogs = summary?.total_basic_checkins ?? 0;
  const maxActivity = Math.max(1, aiPlans, aiRebalances, basicLogs);

  return (
    <div className="flex flex-col gap-6">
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

      {/* 1. Subscription & AI Analysis KPI Cards */}
      <section
        aria-label="Subscription and AI metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="font-label text-label-md text-light-on-surface-variant">
              Monthly Recurring Revenue
            </p>
            <span className="material-symbols-outlined text-[20px] text-sage-green" aria-hidden="true">
              payments
            </span>
          </div>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              ${mrr}
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              ${premiumCount * 49} Premium + ${basicCount * 19} Basic
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex items-center justify-between gap-4">
          <div>
            <p className="font-label text-label-md text-light-on-surface-variant mb-1">
              AI Premium Adoption
            </p>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {premiumPct}%
            </p>
            <p className="font-label text-label-md text-light-on-primary-container mt-1">
              {premiumCount} of {totalMembers} members
            </p>
          </div>
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="26" fill="none" stroke="#E5E7EB" strokeWidth="6" />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="#4A7C59"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray="163.36"
                strokeDashoffset={ringOffset}
                style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.2, 0, 0, 1)" }}
              />
            </svg>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="font-label text-label-md text-light-on-surface-variant">
              AI Analyses Executed
            </p>
            <span className="material-symbols-outlined text-[20px] text-sage-green" aria-hidden="true">
              auto_awesome
            </span>
          </div>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {summary?.total_ai_analyses_run ?? 0}
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {aiPlans} splits · {aiRebalances} fatigue rebalances
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="font-label text-label-md text-light-on-surface-variant">
              Avg Studio Readiness
            </p>
            <span className="material-symbols-outlined text-[20px] text-sage-green" aria-hidden="true">
              monitor_heart
            </span>
          </div>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {summary?.avg_readiness_score ?? 0} / 5
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Across {aiRebalances + basicLogs} readiness check-ins
            </p>
          </div>
        </article>
      </section>

      {/* 2. Graphs Row: 6-Month Subscription & MRR Chart + Plan Split & AI Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-[60fr_40fr] gap-6 items-stretch">
        {/* Left Graph: 6-Month Subscription & Revenue Growth */}
        <section
          aria-label="Subscription Revenue and Member Growth Graph"
          className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col justify-between gap-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Subscription &amp; MRR Growth (6 Months)
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Monthly active Basic ($19) vs. AI Premium ($49) subscribers and recurring revenue.
              </p>
            </div>
            <div className="flex items-center gap-3 font-label text-label-sm">
              <span className="inline-flex items-center gap-1.5 text-light-on-surface">
                <span className="w-2.5 h-2.5 rounded-sm bg-sage-green" />
                AI Premium ($49)
              </span>
              <span className="inline-flex items-center gap-1.5 text-light-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#9CA3AF]" />
                Basic ($19)
              </span>
            </div>
          </div>

          {loading && trends.length === 0 ? (
            <div className="h-56 animate-pulse rounded bg-light-surface-container-low" />
          ) : (
            <div className="flex flex-col gap-3">
              <svg
                viewBox="0 0 560 220"
                className="w-full h-56 overflow-visible"
                role="img"
                aria-label="6-month subscription stacked bar and MRR chart"
              >
                {/* Horizontal gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                  const y = 175 - step * 140;
                  const val = Math.round(step * maxTrendMrr);
                  return (
                    <g key={step}>
                      <line
                        x1="40"
                        y1={y}
                        x2="540"
                        y2={y}
                        stroke="#E5E7EB"
                        strokeDasharray={step === 0 ? undefined : "3 3"}
                      />
                      <text
                        x="32"
                        y={y + 4}
                        textAnchor="end"
                        fill="#6B7280"
                        fontSize="11"
                      >
                        ${val}
                      </text>
                    </g>
                  );
                })}

                {trends.map((point, idx) => {
                  const slotWidth = 500 / Math.max(1, trends.length);
                  const cx = 40 + idx * slotWidth + slotWidth / 2;
                  const barWidth = 34;

                  const totalSubs = point.basic_count + point.premium_count;
                  const totalBarH = (totalSubs / maxTrendMembers) * 95;
                  const premH =
                    totalSubs > 0
                      ? (point.premium_count / totalSubs) * totalBarH
                      : 0;
                  const basicH = totalBarH - premH;

                  const premY = 175 - premH;
                  const basicY = premY - basicH;
                  const mrrDotY = 175 - (point.mrr / maxTrendMrr) * 140;

                  const nextPoint = trends[idx + 1];
                  const nextCx = 40 + (idx + 1) * slotWidth + slotWidth / 2;
                  const nextDotY = nextPoint
                    ? 175 - (nextPoint.mrr / maxTrendMrr) * 140
                    : mrrDotY;

                  return (
                    <g key={point.month}>
                      {/* AI Premium Bar (Bottom) */}
                      {premH > 0 ? (
                        <rect
                          x={cx - barWidth / 2}
                          y={premY}
                          width={barWidth}
                          height={premH}
                          rx="4"
                          fill="#4A7C59"
                        >
                          <title>
                            {point.month}: {point.premium_count} AI Premium · ${point.mrr} MRR
                          </title>
                        </rect>
                      ) : null}

                      {/* Basic Training Bar (Top Stack) */}
                      {basicH > 0 ? (
                        <rect
                          x={cx - barWidth / 2}
                          y={basicY}
                          width={barWidth}
                          height={basicH}
                          rx="4"
                          fill="#9CA3AF"
                        >
                          <title>
                            {point.month}: {point.basic_count} Basic · ${point.mrr} MRR
                          </title>
                        </rect>
                      ) : null}

                      {/* MRR Trend Line Segment */}
                      {nextPoint ? (
                        <line
                          x1={cx}
                          y1={mrrDotY}
                          x2={nextCx}
                          y2={nextDotY}
                          stroke="#D97757"
                          strokeWidth="2.5"
                        />
                      ) : null}

                      <circle
                        cx={cx}
                        cy={mrrDotY}
                        r="4.5"
                        fill="#D97757"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      >
                        <title>{point.month} MRR: ${point.mrr}</title>
                      </circle>

                      <text
                        x={cx}
                        y={mrrDotY - 10}
                        textAnchor="middle"
                        fill="#B4532A"
                        fontSize="11"
                        fontWeight="600"
                      >
                        ${point.mrr}
                      </text>

                      <text
                        x={cx}
                        y="196"
                        textAnchor="middle"
                        fill="#374151"
                        fontSize="12"
                        fontWeight="500"
                      >
                        {point.month}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="flex items-center justify-between text-label-md text-light-on-surface-variant border-t border-light-outline-variant pt-2.5">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-terracotta-amber inline-block" />
                  Orange line tracks monthly recurring revenue ($ MRR)
                </span>
                <Link
                  href="/pricing"
                  className="text-sage-green font-semibold hover:underline"
                >
                  Preview Member Plans Page →
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* Right Graph: Subscription Breakdown Donut & AI Facility Usage */}
        <section
          aria-label="Tier Distribution and AI Facility Breakdown"
          className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col justify-between gap-4"
        >
          <div className="pb-3 border-b border-light-outline-variant">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Tier Split &amp; AI Analysis Breakdown
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Distribution of paying tiers and AI feature engagement.
            </p>
          </div>

          <div className="flex items-center gap-5">
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                <circle
                  cx="56"
                  cy="56"
                  r={donutRadius}
                  fill="none"
                  stroke="#E5E7EB"
                  strokeWidth="12"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={donutRadius}
                  fill="none"
                  stroke="#4A7C59"
                  strokeWidth="12"
                  strokeDasharray={`${premiumStroke} ${donutCirc.toFixed(2)}`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {premiumPct}%
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Premium
                </span>
              </div>
            </div>

            <div className="flex-1 flex flex-col gap-2">
              <div className="flex items-center justify-between text-body-md">
                <span className="inline-flex items-center gap-1.5 text-light-on-surface">
                  <span className="w-2.5 h-2.5 rounded-full bg-sage-green" />
                  AI Premium ($49)
                </span>
                <span className="font-semibold tabular-nums">{premiumCount}</span>
              </div>
              <div className="flex items-center justify-between text-body-md">
                <span className="inline-flex items-center gap-1.5 text-light-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D1D5DB]" />
                  Basic Training ($19)
                </span>
                <span className="font-semibold tabular-nums">{basicCount}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-3 border-t border-light-outline-variant">
            <p className="font-label text-label-md text-light-on-surface-variant font-semibold">
              AI vs. Standard Activity Volume
            </p>
            {[
              { label: "AI Injury-Safe Plans Generated", val: aiPlans, color: "bg-sage-green" },
              { label: "AI Fatigue Auto-Rebalances", val: aiRebalances, color: "bg-terracotta-amber" },
              { label: "Standard / Basic Check-Ins", val: basicLogs, color: "bg-[#9CA3AF]" },
            ].map((bar) => (
              <div key={bar.label} className="flex flex-col gap-1">
                <div className="flex justify-between text-label-md text-light-on-surface">
                  <span>{bar.label}</span>
                  <span className="font-semibold tabular-nums">{bar.val}</span>
                </div>
                <div className="h-2 rounded-full bg-light-surface-container overflow-hidden">
                  <div
                    className={`h-full rounded-full ${bar.color}`}
                    style={{
                      width: `${Math.max(bar.val > 0 ? 10 : 0, Math.round((bar.val / maxActivity) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 3. Member Subscriptions & Tier Controls Table */}
      <section
        aria-label="Member subscription controls"
        className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm overflow-x-auto"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-light-outline-variant">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Member Subscriptions &amp; AI Access Control
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Upgrade or downgrade any member between Normal Training (Basic) and Full AI Analysis (AI Premium).
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
            {members.length} accounts
          </span>
        </div>

        <table className="w-full text-left border-collapse text-body-md">
          <thead>
            <tr className="border-b border-light-outline-variant text-label-md text-light-on-surface-variant">
              <th className="py-2.5 pr-4 font-semibold">Member</th>
              <th className="py-2.5 px-3 font-semibold">Goal / Injury</th>
              <th className="py-2.5 px-3 font-semibold">Subscription Plan</th>
              <th className="py-2.5 px-3 font-semibold">MRR</th>
              <th className="py-2.5 px-3 font-semibold">AI Credits Used</th>
              <th className="py-2.5 pl-3 font-semibold text-right">Owner Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {members.map((m) => {
              const isPrem = m.subscription_tier === "premium";
              const nextTier: SubscriptionTier = isPrem ? "basic" : "premium";
              return (
                <tr key={m.member_id}>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar name={m.full_name} size="sm" variant={isPrem ? "sage" : "terracotta"} />
                      <div>
                        <p className="font-title text-title-md text-light-on-surface">
                          {m.full_name}
                        </p>
                        <p className="font-label text-label-sm text-light-on-surface-variant">
                          {m.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <p className="text-light-on-surface">{m.fitness_goal || "General Fitness"}</p>
                    <p className="text-label-sm text-light-on-surface-variant">
                      Injury: {m.injuries || "None"}
                    </p>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-md font-semibold ${
                        isPrem
                          ? "bg-light-primary-container text-sage-green border border-sage-green/40"
                          : "bg-light-surface-container text-light-on-surface-variant"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        {isPrem ? "auto_awesome" : "fitness_center"}
                      </span>
                      {isPrem ? "AI Premium" : "Basic Training"}
                    </span>
                  </td>
                  <td className="py-3 px-3 tabular-nums font-medium">
                    ${m.monthly_amount}/mo
                  </td>
                  <td className="py-3 px-3 tabular-nums">
                    {m.ai_credits_used} AI runs ({m.readiness_logs_count} check-ins)
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void onSwitchMemberPlan(m.member_id, nextTier)}
                      className={`px-3 py-1.5 rounded font-label text-label-md font-semibold transition-colors disabled:opacity-60 ${
                        isPrem
                          ? "bg-light-surface border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface"
                          : "bg-sage-green text-light-on-primary hover:bg-sage-green-hover"
                      }`}
                    >
                      {isPrem ? "Downgrade to Basic" : "Upgrade to AI Premium"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
