"use client";

import React, { useEffect, useMemo, useState } from "react";
import { StitchTopNav } from "@/components/StitchTopNav";
import { UserAvatar } from "@/components/UserAvatar";
import { OwnerSubscriptionsPanel } from "@/components/portals/OwnerSubscriptionsPanel";
import { useMembers, useSchedules, useSubscriptions, useTrainers } from "@/hooks";
import { formatRupees, getTierLabel } from "@/lib/subscriptions";
import type { ScheduleCategory, SubscriptionTier } from "@/types/fitsync";

function formatTimeParts(iso: string): { time: string; period: string; dateLabel: string } {
  const d = new Date(iso);
  const hours24 = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  const dateLabel = d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  return {
    time: `${String(hours12).padStart(2, "0")}:${minutes}`,
    period,
    dateLabel,
  };
}

function durationMinutes(startIso: string, endIso: string): number {
  return Math.max(
    15,
    Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000)
  );
}

interface AdminPortalViewProps {
  initialTab?: "operations" | "subscriptions";
}

export function AdminPortalView({
  initialTab = "operations",
}: AdminPortalViewProps = {}) {
  const { members, addMember, assignMemberTrainer, mutating: memberMutating } =
    useMembers();
  const { trainers, alerts, addTrainer, mutating: trainerMutating } =
    useTrainers();
  const {
    schedules,
    mutating: schedMutating,
    error: schedError,
    lastMessage: schedMessage,
    createSchedule,
    clearError: clearSchedError,
  } = useSchedules({ includeBookings: true });
  const {
    summary: subSummary,
    members: subMembers,
    trends: subTrends,
    loading: subLoading,
    mutating: subMutating,
    error: subError,
    lastMessage: subMessage,
    switchPlan: switchMemberSubscriptionPlan,
    refetch: refetchSubscriptions,
  } = useSubscriptions();

  const [portalTab, setPortalTab] = useState<"operations" | "subscriptions">(
    initialTab
  );

  // Roster tabs ('members' | 'trainers')
  const [rosterTab, setRosterTab] = useState<"members" | "trainers">("members");
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);

  // Slide-in drawers: 'member' | 'trainer' | 'schedule' | null
  const [drawerMode, setDrawerMode] = useState<
    "member" | "trainer" | "schedule" | null
  >(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Onboard Member form
  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberGoal, setMemberGoal] = useState("Posture & Core Stability");
  const [memberInjury, setMemberInjury] = useState("None");
  const [memberTrainerId, setMemberTrainerId] = useState("");
  const [memberTier, setMemberTier] = useState<SubscriptionTier>("basic");

  // Create Trainer form (Owner-only POST /api/admin/create-trainer)
  const [trainerName, setTrainerName] = useState("");
  const [trainerEmail, setTrainerEmail] = useState("");
  const [trainerSpecialty, setTrainerSpecialty] = useState("Mobility & Rehab");
  const [trainerCerts, setTrainerCerts] = useState("NASM-CPT");
  const [trainerPassword, setTrainerPassword] = useState("");

  // Add Schedule Slot form
  const [schedTitle, setSchedTitle] = useState("Evening Recovery & Breathwork");
  const [schedCategory, setSchedCategory] = useState<ScheduleCategory>("Group Class");
  const [schedZone, setSchedZone] = useState("Studio A");
  const [schedTrainerId, setSchedTrainerId] = useState("");
  const [schedCapacity, setSchedCapacity] = useState(10);
  const [schedStart, setSchedStart] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    d.setHours(18, 0, 0, 0);
    const localOffset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - localOffset).toISOString().slice(0, 16);
  });

  // Date filter
  const [showAllDates, setShowAllDates] = useState(true);
  const [dateOffset, setDateOffset] = useState(0);

  useEffect(() => {
    if (!expandedMemberId && members[0]?.id) {
      setExpandedMemberId(members[0].id);
    }
  }, [expandedMemberId, members]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam === "subscriptions") {
      setPortalTab("subscriptions");
    }
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 4000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const activeDateStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + dateOffset);
    return d.toDateString();
  }, [dateOffset]);

  const visibleSchedules = useMemo(() => {
    if (showAllDates) return schedules;
    return schedules.filter(
      (s) => new Date(s.start_time).toDateString() === activeDateStr
    );
  }, [activeDateStr, schedules, showAllDates]);

  const utilizationPct = useMemo(() => {
    const totalCap = schedules.reduce((acc, s) => acc + s.max_capacity, 0);
    const totalBooked = schedules.reduce((acc, s) => acc + s.booked_count, 0);
    if (totalCap === 0) return 0;
    return Math.min(100, Math.round((totalBooked / totalCap) * 100));
  }, [schedules]);

  const ringCircumference = 163.36;
  const ringOffset = (ringCircumference * (1 - utilizationPct / 100)).toFixed(2);

  const openDrawer = (mode: "member" | "trainer" | "schedule") => {
    setDrawerError(null);
    clearSchedError();
    setDrawerMode(mode);
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setDrawerError(null);
  };

  const handleOnboardMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setDrawerError(null);
    try {
      const created = await addMember({
        full_name: memberName,
        email: memberEmail,
        fitness_goal: memberGoal,
        injuries: memberInjury || "None",
        trainer_id: memberTrainerId || trainers[0]?.id,
        subscription_tier: memberTier,
      });
      await refetchSubscriptions();
      setToastMsg(`Onboarded ${created.full_name} (${getTierLabel(memberTier)}) and synced to Neon.`);
      setMemberName("");
      setMemberEmail("");
      setMemberInjury("None");
      setMemberTier("basic");
      closeDrawer();
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : "Failed to onboard member."
      );
    }
  };

  const handleCreateTrainer = async (e: React.FormEvent) => {
    e.preventDefault();
    setDrawerError(null);
    try {
      const res = await addTrainer({
        full_name: trainerName,
        email: trainerEmail,
        specialty: trainerSpecialty,
        certifications: trainerCerts,
        password: trainerPassword.trim() || undefined,
      });
      setToastMsg(res.message);
      setTrainerName("");
      setTrainerEmail("");
      setTrainerPassword("");
      setRosterTab("trainers");
      closeDrawer();
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : "Failed to create trainer."
      );
    }
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setDrawerError(null);
    const trainerId = schedTrainerId || trainers[0]?.id;
    if (!trainerId) {
      setDrawerError("Add a trainer first before creating a schedule slot.");
      return;
    }

    const startDate = new Date(schedStart);
    const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
    try {
      const created = await createSchedule({
        trainer_id: trainerId,
        title: schedTitle,
        category: schedCategory,
        zone: schedZone,
        start_time: startDate.toISOString(),
        end_time: endDate.toISOString(),
        max_capacity: Number(schedCapacity),
      });
      setToastMsg(`Scheduled "${created.title}" in ${created.zone}.`);
      closeDrawer();
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : "Schedule conflict detected."
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      <StitchTopNav
        activePortal="admin"
        tooltipTitle="Center Manager"
        tooltipDescription="Full studio readiness, class capacity, trainer onboarding, and recovery alerts."
      />

      <main className="flex-1 p-6 max-w-7xl w-full mx-auto flex flex-col gap-6">
        {/* Page Header + Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-label text-label-md text-light-on-surface-variant">
              Center Manager Portal · Live Studio Operations
            </p>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Studio Operations &amp; Capacity
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openDrawer("trainer")}
              className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2 rounded bg-light-surface text-sage-green border border-sage-green shadow-sm transition-all duration-state-change hover:bg-light-primary-container hover:scale-[1.02] active:scale-[0.98]"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                badge
              </span>
              <span className="font-label text-label-lg">+ Whitelist Trainer</span>
            </button>

            <button
              type="button"
              onClick={() => openDrawer("member")}
              className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2 rounded bg-sage-green text-light-on-primary shadow-sm transition-all duration-state-change hover:bg-sage-green-hover hover:scale-[1.02] hover:shadow-[0_0_0_4px_rgba(74,124,89,0.18)] active:scale-[0.98]"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                person_add
              </span>
              <span className="font-label text-label-lg">+ Onboard Member</span>
            </button>
          </div>
        </div>

        {/* Owner Sub-Portal Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Center Manager Sections"
          className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-light-surface border border-light-outline-variant shadow-sm self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={portalTab === "operations"}
            onClick={() => setPortalTab("operations")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md font-label text-label-lg transition-colors ${
              portalTab === "operations"
                ? "bg-sage-green text-light-on-primary font-semibold shadow-sm"
                : "text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              space_dashboard
            </span>
            <span>Overview &amp; Schedule</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={portalTab === "subscriptions"}
            onClick={() => setPortalTab("subscriptions")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md font-label text-label-lg transition-colors ${
              portalTab === "subscriptions"
                ? "bg-sage-green text-light-on-primary font-semibold shadow-sm"
                : "text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              analytics
            </span>
            <span>Subscriptions &amp; AI Graphs</span>
            {subSummary ? (
              <span
                className={`px-2 py-0.5 rounded-full text-label-sm tabular-nums ${
                  portalTab === "subscriptions"
                    ? "bg-light-on-primary/20 text-light-on-primary"
                    : "bg-light-primary-container text-sage-green"
                }`}
              >
                {formatRupees(subSummary.monthly_recurring_revenue)}/mo
              </span>
            ) : null}
          </button>
        </div>

        {portalTab === "subscriptions" ? (
          <OwnerSubscriptionsPanel
            summary={subSummary}
            members={subMembers}
            trends={subTrends}
            loading={subLoading}
            mutating={subMutating}
            error={subError}
            lastMessage={subMessage}
            onSwitchMemberPlan={async (memberId, planTier) => {
              await switchMemberSubscriptionPlan(planTier, memberId);
            }}
          />
        ) : (
          <>

        {/* Recovery Alert Strip if trainers were auto-notified */}
        {alerts.length > 0 ? (
          <section
            aria-label="Recent recovery alerts"
            className="animate-slide-down bg-terracotta-container border border-light-outline-variant border-l-4 border-l-terracotta-amber rounded-lg px-4 py-3 flex items-center justify-between gap-4 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px] text-on-terracotta-container shrink-0" aria-hidden="true">
                notifications_active
              </span>
              <p className="font-body text-body-md text-on-terracotta-container">
                <strong className="font-semibold">
                  {alerts.length} Recovery Alert{alerts.length > 1 ? "s" : ""}:
                </strong>{" "}
                {alerts[0].member_name} (Sleep {alerts[0].sleep_score}/5, Soreness{" "}
                {alerts[0].soreness_score}/5) — {alerts[0].ai_adjustment_note}
              </p>
            </div>
          </section>
        ) : null}

        {/* 1. Top KPI Row (4 cards) */}
        <section
          aria-label="Key studio metrics"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch"
        >
          <article className="h-full bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm hover:shadow-md transition-shadow duration-state-change flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Active Members
              </p>
              <span className="material-symbols-outlined text-[20px] text-sage-green" aria-hidden="true">
                groups
              </span>
            </div>
            <div>
              <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
                {members.length}
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                {members.filter((m) => m.injuries && m.injuries.toLowerCase() !== "none").length} with injury guardrails
              </p>
            </div>
          </article>

          <article className="h-full bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm hover:shadow-md transition-shadow duration-state-change flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Certified Trainers
              </p>
              <span className="material-symbols-outlined text-[20px] text-sage-green" aria-hidden="true">
                verified
              </span>
            </div>
            <div>
              <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
                {trainers.length}
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                Manager-verified coaching staff
              </p>
            </div>
          </article>

          <article className="h-full bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm hover:shadow-md transition-shadow duration-state-change flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="font-label text-label-md text-light-on-surface-variant">
                Scheduled Sessions
              </p>
              <span className="material-symbols-outlined text-[20px] text-sage-green" aria-hidden="true">
                event_available
              </span>
            </div>
            <div>
              <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
                {schedules.length}
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                {schedules.reduce((a, s) => a + s.waitlisted_count, 0)} waitlisted requests
              </p>
            </div>
          </article>

          <article className="h-full bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm hover:shadow-md transition-shadow duration-state-change flex items-center justify-between gap-4">
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant mb-1">
                Studio Utilization
              </p>
              <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
                {utilizationPct}%
              </p>
              <p className="font-label text-label-md text-light-on-primary-container mt-1">
                {utilizationPct >= 80 ? "High demand" : "Optimal capacity"}
              </p>
            </div>
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="#E5E7EB"
                  strokeWidth="6"
                />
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
        </section>

        {/* 2 & 3. Split Columns: Left 65% Master Studio Schedule | Right 35% Members & Trainers */}
        <div className="grid grid-cols-1 lg:grid-cols-[65fr_35fr] gap-6 items-start">
          {/* Left Column (65%): Master Studio Schedule */}
          <section className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-light-outline-variant">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Master Studio Schedule
                </h2>
                <div className="inline-flex items-center gap-1 px-2 py-1 rounded bg-light-surface-container-low border border-light-outline-variant">
                  <button
                    type="button"
                    aria-label="Previous day"
                    onClick={() => {
                      setShowAllDates(false);
                      setDateOffset((d) => d - 1);
                    }}
                    className="p-0.5 text-light-on-surface-variant hover:text-light-on-surface"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      chevron_left
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAllDates((prev) => !prev)}
                    className="font-label text-label-md text-light-on-surface tabular-nums px-1.5"
                    title="Click to toggle All Upcoming vs Day View"
                  >
                    {showAllDates ? "All Upcoming" : activeDateStr}
                  </button>
                  <button
                    type="button"
                    aria-label="Next day"
                    onClick={() => {
                      setShowAllDates(false);
                      setDateOffset((d) => d + 1);
                    }}
                    className="p-0.5 text-light-on-surface-variant hover:text-light-on-surface"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      chevron_right
                    </span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openDrawer("schedule")}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-sage-green text-light-on-primary shadow-sm transition-all duration-state-change hover:bg-sage-green-hover hover:scale-[1.02] active:scale-[0.98] self-start sm:self-auto"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  add
                </span>
                <span className="font-label text-label-lg">+ Add Schedule Slot</span>
              </button>
            </div>

            {schedMessage ? (
              <div className="p-3 rounded bg-light-primary-container text-light-on-primary-container font-body text-body-md">
                {schedMessage}
              </div>
            ) : null}

            <div className="flex flex-col gap-3">
              {visibleSchedules.length === 0 ? (
                <div className="p-6 text-center rounded-lg border border-dashed border-light-outline-variant text-light-on-surface-variant font-body text-body-md">
                  No sessions scheduled for this filter. Click &ldquo;All Upcoming&rdquo; or &ldquo;+ Add Schedule Slot&rdquo;.
                </div>
              ) : (
                visibleSchedules.map((slot) => {
                  const { time, period, dateLabel } = formatTimeParts(slot.start_time);
                  const mins = durationMinutes(slot.start_time, slot.end_time);
                  const capPct = Math.min(
                    100,
                    Math.round((slot.booked_count / slot.max_capacity) * 100)
                  );
                  const isFull = slot.is_full;
                  const isHigh = !isFull && capPct >= 80;

                  const zoneChipClass = isFull
                    ? "bg-terracotta-container text-on-terracotta-container"
                    : isHigh
                      ? "bg-amber-container text-on-amber-container"
                      : "bg-light-primary-container text-light-on-primary-container";

                  const barColor = isFull
                    ? "bg-terracotta-amber"
                    : isHigh
                      ? "bg-amber-mid"
                      : "bg-sage-green";

                  return (
                    <article
                      key={slot.id}
                      className="bg-light-surface border border-light-outline-variant rounded-lg p-4 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-state-change flex flex-col gap-2"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5">
                          <div className="px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-center shrink-0 min-w-[70px]">
                            <p className="font-title text-title-md text-light-on-surface tabular-nums">
                              {time}
                            </p>
                            <p className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                              {period} · {dateLabel}
                            </p>
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-title text-title-md text-light-on-surface">
                                {slot.title}
                              </h3>
                              <span
                                className={`px-2 py-0.5 rounded-full font-label text-label-md ${zoneChipClass}`}
                              >
                                {slot.zone} · {slot.category}
                              </span>
                            </div>
                            <p className="font-body text-body-md text-light-on-surface-variant">
                              {slot.trainer_name} · {mins} min
                              {slot.waitlisted_count > 0
                                ? ` · ${slot.waitlisted_count} waitlisted`
                                : ""}
                            </p>
                          </div>
                        </div>

                        <div className="w-40 shrink-0">
                          <div className="flex justify-between font-label text-label-md text-light-on-surface tabular-nums mb-1">
                            <span>Capacity</span>
                            <span>
                              {slot.booked_count}/{slot.max_capacity} Booked
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{
                                width: `${capPct}%`,
                                transition: "width 600ms ease",
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>

          {/* Right Column (35%): Members & Trainers Panel */}
          <aside className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
              <div
                role="tablist"
                aria-label="Roster view"
                className="relative inline-flex items-center p-1 rounded-lg bg-light-surface-container-low border border-light-outline-variant w-full"
              >
                <div
                  aria-hidden="true"
                  className="absolute top-1 bottom-1 left-1 rounded bg-light-surface shadow-sm border border-light-outline-variant transition-transform duration-tab-slide ease-tab-slide"
                  style={{
                    width: "calc(50% - 4px)",
                    transform:
                      rosterTab === "members"
                        ? "translateX(0%)"
                        : "translateX(100%)",
                  }}
                />
                <button
                  type="button"
                  role="tab"
                  aria-selected={rosterTab === "members"}
                  onClick={() => setRosterTab("members")}
                  className={`relative z-10 flex-1 py-1.5 rounded text-center font-label text-label-lg transition-colors duration-tab-slide ${
                    rosterTab === "members"
                      ? "text-light-on-surface font-semibold"
                      : "text-light-on-surface-variant hover:text-light-on-surface"
                  }`}
                >
                  Members ({members.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rosterTab === "trainers"}
                  onClick={() => setRosterTab("trainers")}
                  className={`relative z-10 flex-1 py-1.5 rounded text-center font-label text-label-lg transition-colors duration-tab-slide ${
                    rosterTab === "trainers"
                      ? "text-light-on-surface font-semibold"
                      : "text-light-on-surface-variant hover:text-light-on-surface"
                  }`}
                >
                  Trainers ({trainers.length})
                </button>
              </div>
            </div>

            {rosterTab === "members" ? (
              <div className="flex flex-col gap-3">
                {members.map((m) => {
                  const isExpanded = expandedMemberId === m.id;
                  const hasInjury =
                    Boolean(m.injuries) &&
                    m.injuries!.toLowerCase() !== "none";
                  return (
                    <div
                      key={m.id}
                      className={`rounded-lg border border-light-outline-variant overflow-hidden transition-shadow duration-state-change hover:shadow-md ${
                        isExpanded ? "bg-light-surface-container-low" : "bg-light-surface"
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedMemberId(isExpanded ? null : m.id)
                        }
                        className="w-full p-3.5 text-left flex items-start justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <UserAvatar
                            name={m.full_name}
                            variant={hasInjury ? "terracotta" : "sage"}
                          />
                          <div className="min-w-0">
                            <p className="font-title text-title-md text-light-on-surface truncate">
                              {m.full_name}
                            </p>
                            <p className="font-label text-label-md text-light-on-surface-variant truncate">
                              Goal: {m.fitness_goal || "General Fitness"}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full font-label text-label-md shrink-0 ${
                            hasInjury
                              ? "bg-terracotta-container text-on-terracotta-container"
                              : "bg-light-primary-container text-light-on-primary-container"
                          }`}
                        >
                          {hasInjury ? m.injuries : "Cleared"}
                        </span>
                      </button>
                      {isExpanded ? (
                        <div className="px-3.5 pb-3.5 pt-2.5 border-t border-light-outline-variant flex flex-col gap-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded bg-light-primary-container text-light-on-primary-container font-label text-label-md">
                              {m.assigned_trainer_name ?? "Unassigned"}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-label text-label-sm font-semibold ${
                                m.subscription_tier === "pro"
                                  ? "bg-sage-green text-light-on-primary"
                                  : m.subscription_tier === "plus"
                                    ? "bg-terracotta-container text-on-terracotta-container"
                                    : "bg-light-surface-container text-light-on-surface-variant"
                              }`}
                            >
                              {getTierLabel(m.subscription_tier)}
                            </span>
                          </div>
                          <span className="font-label text-label-md text-light-on-surface-variant truncate">
                            {m.email}
                          </span>
                          {trainers.length > 0 ? (
                            <label className="flex items-center justify-between gap-2 font-label text-label-md text-light-on-surface-variant">
                              <span>Assign coach:</span>
                              <select
                                value={m.assigned_trainer_id ?? ""}
                                disabled={memberMutating}
                                onChange={(e) => {
                                  if (!e.target.value) return;
                                  void assignMemberTrainer({
                                    member_id: m.id,
                                    trainer_id: e.target.value,
                                  });
                                }}
                                className="rounded border-light-outline-variant text-label-md text-light-on-surface py-1 px-2 focus:border-sage-green focus:ring-sage-green"
                              >
                                <option value="">Select coach...</option>
                                {trainers.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.full_name}
                                  </option>
                                ))}
                              </select>
                            </label>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {trainers.map((t) => (
                  <article
                    key={t.id}
                    className="p-3.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low flex items-center gap-3"
                  >
                    <UserAvatar name={t.full_name} size="lg" />
                    <div className="flex-1 min-w-0">
                      <p className="font-title text-title-md text-light-on-surface truncate">
                        {t.full_name}
                      </p>
                      <p className="font-label text-label-md text-light-on-surface-variant truncate">
                        {t.specialty || "Coach"} · {t.assigned_member_count} clients ·{" "}
                        {t.upcoming_session_count} sessions
                      </p>
                      <p className="font-label text-label-sm text-light-outline truncate">
                        {t.email}
                      </p>
                    </div>
                  </article>
                ))}
                <button
                  type="button"
                  onClick={() => openDrawer("trainer")}
                  className="mt-1 w-full py-2 px-3 rounded border border-dashed border-sage-green text-sage-green font-label text-label-md font-semibold hover:bg-light-primary-container transition-colors"
                >
                  + Create / Whitelist New Trainer
                </button>
              </div>
            )}
          </aside>
        </div>
          </>
        )}
      </main>

      {/* Slide-in Drawer Backdrop */}
      {drawerMode ? (
        <div
          onClick={closeDrawer}
          className="fixed inset-0 z-40 bg-light-on-surface/30 transition-opacity duration-surface-enter"
        />
      ) : null}

      {/* Slide-in Right Drawer */}
      <aside
        aria-label="Center Manager Drawer"
        className={`fixed top-0 right-0 bottom-0 z-50 w-full max-w-md bg-light-surface border-l border-light-outline-variant shadow-lg transition-transform duration-surface-enter ease-surface-enter p-6 flex flex-col justify-between overflow-y-auto ${
          drawerMode ? "translate-x-0" : "translate-x-full pointer-events-none"
        }`}
      >
        {drawerMode === "member" ? (
          <form onSubmit={handleOnboardMember} className="flex flex-col justify-between h-full gap-6">
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Onboard Member &amp; Assign Trainer
                </h2>
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="w-8 h-8 rounded bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
              {drawerError ? (
                <p className="p-3 rounded bg-terracotta-container text-on-terracotta-container text-body-md">
                  {drawerError}
                </p>
              ) : null}
              <div className="flex flex-col gap-3.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Member full name
                  </span>
                  <input
                    required
                    type="text"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="e.g. Aisha Kapoor"
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Email address
                  </span>
                  <input
                    required
                    type="email"
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    placeholder="aisha@example.com"
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Primary goal
                  </span>
                  <input
                    type="text"
                    value={memberGoal}
                    onChange={(e) => setMemberGoal(e.target.value)}
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Assign certified trainer
                  </span>
                  <select
                    value={memberTrainerId || trainers[0]?.id || ""}
                    onChange={(e) => setMemberTrainerId(e.target.value)}
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  >
                    {trainers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name} ({t.specialty})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Injury / soreness tag
                  </span>
                  <input
                    type="text"
                    value={memberInjury}
                    onChange={(e) => setMemberInjury(e.target.value)}
                    placeholder="None, Lower back pain, Left knee strain"
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Subscription Plan
                  </span>
                  <select
                    value={memberTier}
                    onChange={(e) => setMemberTier(e.target.value as SubscriptionTier)}
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  >
                    <option value="basic">Basic Training (₹299/mo · Normal Training)</option>
                    <option value="plus">Plus Recovery AI (₹1,000/mo · AI Rebalancer &amp; Alerts)</option>
                    <option value="pro">Pro Complete AI (₹2,000/mo · Full Gemini AI Suite)</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={closeDrawer}
                className="px-4 py-2 rounded bg-light-surface border border-light-outline-variant font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={memberMutating}
                className="px-4 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-lg hover:bg-sage-green-hover disabled:opacity-60"
              >
                {memberMutating ? "Saving..." : "Onboard Member"}
              </button>
            </div>
          </form>
        ) : drawerMode === "trainer" ? (
          <form onSubmit={handleCreateTrainer} className="flex flex-col justify-between h-full gap-6">
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Whitelist / Create Trainer
                </h2>
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="w-8 h-8 rounded bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Only the Owner/Center Manager can provision trainer access. Add a Gmail address for 1-click Google OAuth or include a temporary password.
              </p>
              {drawerError ? (
                <p className="p-3 rounded bg-terracotta-container text-on-terracotta-container text-body-md">
                  {drawerError}
                </p>
              ) : null}
              <div className="flex flex-col gap-3.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Trainer full name
                  </span>
                  <input
                    required
                    type="text"
                    value={trainerName}
                    onChange={(e) => setTrainerName(e.target.value)}
                    placeholder="e.g. Coach Ananya"
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Trainer email (Gmail or Studio email)
                  </span>
                  <input
                    required
                    type="email"
                    value={trainerEmail}
                    onChange={(e) => setTrainerEmail(e.target.value)}
                    placeholder="coach.ananya@gmail.com"
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Specialty
                  </span>
                  <input
                    required
                    type="text"
                    value={trainerSpecialty}
                    onChange={(e) => setTrainerSpecialty(e.target.value)}
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Certifications
                  </span>
                  <input
                    type="text"
                    value={trainerCerts}
                    onChange={(e) => setTrainerCerts(e.target.value)}
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Temporary password (optional if using Google OAuth)
                  </span>
                  <input
                    type="password"
                    minLength={6}
                    value={trainerPassword}
                    onChange={(e) => setTrainerPassword(e.target.value)}
                    placeholder="Leave blank for Google OAuth-only"
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={closeDrawer}
                className="px-4 py-2 rounded bg-light-surface border border-light-outline-variant font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={trainerMutating}
                className="px-4 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-lg hover:bg-sage-green-hover disabled:opacity-60"
              >
                {trainerMutating ? "Saving..." : "Create Trainer"}
              </button>
            </div>
          </form>
        ) : drawerMode === "schedule" ? (
          <form onSubmit={handleCreateSchedule} className="flex flex-col justify-between h-full gap-6">
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Add Schedule Slot (Conflict Guard)
                </h2>
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="w-8 h-8 rounded bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
              {(drawerError || schedError) ? (
                <p className="p-3 rounded bg-terracotta-container border border-terracotta-amber text-on-terracotta-container text-body-md">
                  {drawerError || schedError}
                </p>
              ) : null}
              <div className="flex flex-col gap-3.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Session title
                  </span>
                  <input
                    required
                    type="text"
                    value={schedTitle}
                    onChange={(e) => setSchedTitle(e.target.value)}
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Category
                  </span>
                  <select
                    value={schedCategory}
                    onChange={(e) =>
                      setSchedCategory(e.target.value as ScheduleCategory)
                    }
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  >
                    <option value="Group Class">Group Class</option>
                    <option value="1-on-1 Session">1-on-1 Session</option>
                    <option value="Rehab">Rehab</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Studio Zone
                  </span>
                  <input
                    required
                    type="text"
                    value={schedZone}
                    onChange={(e) => setSchedZone(e.target.value)}
                    placeholder="Studio A, Strength Floor, Recovery Pod"
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Coach
                  </span>
                  <select
                    value={schedTrainerId || trainers[0]?.id || ""}
                    onChange={(e) => setSchedTrainerId(e.target.value)}
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  >
                    {trainers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Start time (1-hour slot)
                  </span>
                  <input
                    required
                    type="datetime-local"
                    value={schedStart}
                    onChange={(e) => setSchedStart(e.target.value)}
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Max capacity
                  </span>
                  <input
                    required
                    type="number"
                    min={1}
                    max={100}
                    value={schedCapacity}
                    onChange={(e) => setSchedCapacity(Number(e.target.value))}
                    className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={closeDrawer}
                className="px-4 py-2 rounded bg-light-surface border border-light-outline-variant font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={schedMutating}
                className="px-4 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-lg hover:bg-sage-green-hover disabled:opacity-60"
              >
                {schedMutating ? "Checking..." : "Create Slot"}
              </button>
            </div>
          </form>
        ) : null}
      </aside>

      {/* Toast */}
      {toastMsg ? (
        <div className="animate-modal-in fixed bottom-6 right-6 z-40 bg-light-surface border border-sage-green rounded-lg p-4 shadow-lg flex items-center gap-3 max-w-sm">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-sage-green text-light-on-primary shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check
            </span>
          </span>
          <p className="font-body text-body-md text-light-on-surface">{toastMsg}</p>
        </div>
      ) : null}
    </div>
  );
}
