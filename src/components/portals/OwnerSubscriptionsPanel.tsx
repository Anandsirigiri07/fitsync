"use client";

import React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/UserAvatar";
import {
  formatRupees,
  getTierLabel,
  hasAnyAiAccess,
} from "@/lib/subscriptions";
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
  const aiPct = summary?.ai_adoption_pct ?? 0;
  const basicCount = summary?.basic_count ?? 0;
  const plusCount = summary?.plus_count ?? 0;
  const proCount = summary?.pro_count ?? 0;
  const totalMembers = summary?.total_members ?? members.length;

  const ringCirc = 163.36;
  const ringOffset = (ringCirc * (1 - aiPct / 100)).toFixed(2);

  const donutRadius = 46;
  const donutCirc = 2 * Math.PI * donutRadius;
  const proShare = totalMembers > 0 ? proCount / totalMembers : 0;
  const plusAndProShare =
    totalMembers > 0 ? (proCount + plusCount) / totalMembers : 0;
  const proStroke = (donutCirc * proShare).toFixed(2);
  const plusAndProStroke = (donutCirc * plusAndProShare).toFixed(2);

  const maxTrendMrr = Math.max(2000, ...trends.map((t) => t.mrr));
  const maxTrendMembers = Math.max(
    2,
    ...trends.map((t) => t.basic_count + t.plus_count + t.pro_count)
  );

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
              {formatRupees(mrr)}
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {formatRupees(proCount * 2000)} Pro · {formatRupees(plusCount * 1000)} Plus · {formatRupees(basicCount * 299)} Basic
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex items-center justify-between gap-4">
          <div>
            <p className="font-label text-label-md text-light-on-surface-variant mb-1">
              AI Plan Adoption
            </p>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {aiPct}%
            </p>
            <p className="font-label text-label-md text-light-on-primary-container mt-1">
              {proCount} Pro · {plusCount} Plus ({proCount + plusCount}/{totalMembers})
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
                Monthly Pro (₹2,000), Plus (₹1,000) &amp; Basic (₹299) subscribers and recurring revenue.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-label text-label-sm">
              <span className="inline-flex items-center gap-1.5 text-light-on-surface">
                <span className="w-2.5 h-2.5 rounded-sm bg-sage-green" />
                Pro (₹2,000)
              </span>
              <span className="inline-flex items-center gap-1.5 text-light-on-surface">
                <span className="w-2.5 h-2.5 rounded-sm bg-terracotta-amber" />
                Plus (₹1,000)
              </span>
              <span className="inline-flex items-center gap-1.5 text-light-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#9CA3AF]" />
                Basic (₹299)
              </span>
            </div>
          </div>

          {loading && trends.length === 0 ? (
            <div className="h-56 animate-pulse rounded bg-light-surface-container-low" />
          ) : (
            <div className="flex flex-col gap-3">
              <svg
                viewBox="0 0 580 220"
                className="w-full h-56 overflow-visible"
                role="img"
                aria-label="6-month subscription stacked bar and MRR chart in Rupees"
              >
                {/* Horizontal gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                  const y = 175 - step * 140;
                  const val = Math.round(step * maxTrendMrr);
                  return (
                    <g key={step}>
                      <line
                        x1="56"
                        y1={y}
                        x2="560"
                        y2={y}
                        stroke="#E5E7EB"
                        strokeDasharray={step === 0 ? undefined : "3 3"}
                      />
                      <text
                        x="48"
                        y={y + 4}
                        textAnchor="end"
                        fill="#6B7280"
                        fontSize="10"
                      >
                        {formatRupees(val)}
                      </text>
                    </g>
                  );
                })}

                {trends.map((point, idx) => {
                  const slotWidth = 504 / Math.max(1, trends.length);
                  const cx = 56 + idx * slotWidth + slotWidth / 2;
                  const barWidth = 34;

                  const totalSubs =
                    point.basic_count + point.plus_count + point.pro_count;
                  const totalBarH = (totalSubs / maxTrendMembers) * 95;
                  const proH =
                    totalSubs > 0 ? (point.pro_count / totalSubs) * totalBarH : 0;
                  const plusH =
                    totalSubs > 0 ? (point.plus_count / totalSubs) * totalBarH : 0;
                  const basicH = Math.max(0, totalBarH - proH - plusH);

                  const proY = 175 - proH;
                  const plusY = proY - plusH;
                  const basicY = plusY - basicH;
                  const mrrDotY = 175 - (point.mrr / maxTrendMrr) * 140;

                  const nextPoint = trends[idx + 1];
                  const nextCx = 56 + (idx + 1) * slotWidth + slotWidth / 2;
                  const nextDotY = nextPoint
                    ? 175 - (nextPoint.mrr / maxTrendMrr) * 140
                    : mrrDotY;

                  return (
                    <g key={point.month}>
                      {/* Pro AI Bar (Bottom) */}
                      {proH > 0 ? (
                        <rect
                          x={cx - barWidth / 2}
                          y={proY}
                          width={barWidth}
                          height={proH}
                          rx="3"
                          fill="#4A7C59"
                        >
                          <title>
                            {point.month}: {point.pro_count} Pro · {formatRupees(point.mrr)} MRR
                          </title>
                        </rect>
                      ) : null}

                      {/* Plus AI Bar (Middle Stack) */}
                      {plusH > 0 ? (
                        <rect
                          x={cx - barWidth / 2}
                          y={plusY}
                          width={barWidth}
                          height={plusH}
                          rx="3"
                          fill="#D97757"
                        >
                          <title>
                            {point.month}: {point.plus_count} Plus · {formatRupees(point.mrr)} MRR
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
                          rx="3"
                          fill="#9CA3AF"
                        >
                          <title>
                            {point.month}: {point.basic_count} Basic · {formatRupees(point.mrr)} MRR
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
                        <title>{point.month} MRR: {formatRupees(point.mrr)}</title>
                      </circle>

                      <text
                        x={cx}
                        y={mrrDotY - 10}
                        textAnchor="middle"
                        fill="#B4532A"
                        fontSize="10"
                        fontWeight="600"
                      >
                        {formatRupees(point.mrr)}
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
                  Orange line tracks monthly recurring revenue (₹ MRR)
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
              Distribution of Pro, Plus, Basic tiers and AI engagement.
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
                  stroke="#D97757"
                  strokeWidth="12"
                  strokeDasharray={`${plusAndProStroke} ${donutCirc.toFixed(2)}`}
                />
                <circle
                  cx="56"
                  cy="56"
                  r={donutRadius}
                  fill="none"
                  stroke="#4A7C59"
                  strokeWidth="12"
                  strokeDasharray={`${proStroke} ${donutCirc.toFixed(2)}`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {aiPct}%
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  AI Tiers
                </span>
              </div>
            </div>

            <div className="flex-1 flex flex-col gap-2">
              <div className="flex items-center justify-between text-body-md">
                <span className="inline-flex items-center gap-1.5 text-light-on-surface">
                  <span className="w-2.5 h-2.5 rounded-full bg-sage-green" />
                  Pro Complete AI (₹2,000)
                </span>
                <span className="font-semibold tabular-nums">{proCount}</span>
              </div>
              <div className="flex items-center justify-between text-body-md">
                <span className="inline-flex items-center gap-1.5 text-light-on-surface">
                  <span className="w-2.5 h-2.5 rounded-full bg-terracotta-amber" />
                  Plus Recovery AI (₹1,000)
                </span>
                <span className="font-semibold tabular-nums">{plusCount}</span>
              </div>
              <div className="flex items-center justify-between text-body-md">
                <span className="inline-flex items-center gap-1.5 text-light-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D1D5DB]" />
                  Basic Training (₹299)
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
              Switch any member between Basic (₹299), Plus Recovery AI (₹1,000), and Pro Complete AI (₹2,000).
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
              const hasAi = hasAnyAiAccess(m.subscription_tier);
              const isPro = m.subscription_tier === "pro";
              const isPlus = m.subscription_tier === "plus";
              return (
                <tr key={m.member_id}>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar name={m.full_name} size="sm" variant={hasAi ? "sage" : "terracotta"} />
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
                        isPro
                          ? "bg-light-primary-container text-sage-green border border-sage-green/40"
                          : isPlus
                            ? "bg-terracotta-container text-on-terracotta-container border border-terracotta-amber/40"
                            : "bg-light-surface-container text-light-on-surface-variant"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        {isPro ? "auto_awesome" : isPlus ? "bolt" : "fitness_center"}
                      </span>
                      {getTierLabel(m.subscription_tier)}
                    </span>
                  </td>
                  <td className="py-3 px-3 tabular-nums font-medium">
                    {formatRupees(m.monthly_amount)}/mo
                  </td>
                  <td className="py-3 px-3 tabular-nums">
                    {m.ai_credits_used} AI runs ({m.readiness_logs_count} check-ins)
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {(
                        [
                          { tier: "basic" as SubscriptionTier, label: "Basic ₹299" },
                          { tier: "plus" as SubscriptionTier, label: "Plus ₹1k" },
                          { tier: "pro" as SubscriptionTier, label: "Pro ₹2k" },
                        ] as const
                      ).map((opt) => {
                        const active = m.subscription_tier === opt.tier;
                        return (
                          <button
                            key={opt.tier}
                            type="button"
                            disabled={mutating || active}
                            onClick={() => void onSwitchMemberPlan(m.member_id, opt.tier)}
                            className={`px-2.5 py-1 rounded font-label text-label-sm font-semibold transition-colors disabled:opacity-60 ${
                              active
                                ? "bg-sage-green text-light-on-primary cursor-default"
                                : "bg-light-surface border border-light-outline-variant text-light-on-surface-variant hover:border-sage-green hover:text-sage-green"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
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
