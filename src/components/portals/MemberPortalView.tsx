"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { StitchTopNav } from "@/components/StitchTopNav";
import { AvoidWorkoutsAndTipsPanel } from "@/components/portals/AvoidWorkoutsAndTipsPanel";
import { DietPlanSection } from "@/components/portals/DietPlanSection";
import { MemberIntakeCard } from "@/components/portals/MemberIntakeCard";
import {
  useAuth,
  useMembers,
  useSchedules,
  useSubscriptions,
  useTrainers,
  useWorkoutPlan,
} from "@/hooks";
import { formatRupees, SUBSCRIPTION_PLANS } from "@/lib/subscriptions";

const SLEEP_META: Record<
  number,
  { label: string; color: string; badgeClass: string }
> = {
  1: {
    label: "● 1 / 5 · Poor",
    color: "#D97757",
    badgeClass: "bg-terracotta-container text-on-terracotta-container",
  },
  2: {
    label: "● 2 / 5 · Low",
    color: "#D99B57",
    badgeClass: "bg-amber-container text-on-amber-container",
  },
  3: {
    label: "● 3 / 5 · Fair",
    color: "#D99B57",
    badgeClass: "bg-amber-container text-on-amber-container",
  },
  4: {
    label: "● 4 / 5 · Good",
    color: "#4A7C59",
    badgeClass: "bg-light-primary-container text-light-on-primary-container",
  },
  5: {
    label: "● 5 / 5 · Rested",
    color: "#4A7C59",
    badgeClass: "bg-light-primary-container text-light-on-primary-container",
  },
};

const SORENESS_META: Record<
  number,
  { label: string; color: string; badgeClass: string }
> = {
  1: {
    label: "● 1 / 5 · Fresh",
    color: "#4A7C59",
    badgeClass: "bg-light-primary-container text-light-on-primary-container",
  },
  2: {
    label: "● 2 / 5 · Light",
    color: "#4A7C59",
    badgeClass: "bg-light-primary-container text-light-on-primary-container",
  },
  3: {
    label: "● 3 / 5 · Moderate",
    color: "#D99B57",
    badgeClass: "bg-amber-container text-on-amber-container",
  },
  4: {
    label: "● 4 / 5 · High",
    color: "#D97757",
    badgeClass: "bg-terracotta-container text-on-terracotta-container",
  },
  5: {
    label: "● 5 / 5 · Severe",
    color: "#D97757",
    badgeClass: "bg-terracotta-container text-on-terracotta-container",
  },
};

function formatSlotTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function MemberPortalView() {
  const { user } = useAuth();
  const { currentTier, hasAiRebalance } = useSubscriptions();
  const {
    members: selfMembers,
    loading: memberLoading,
    mutating: memberMutating,
    editMember,
  } = useMembers();
  const { trainers } = useTrainers();
  const myProfile = selfMembers[0] ?? null;

  const {
    activePlan,
    notifications: trainerNotifications,
    stats,
    dietPlan,
    latestAvoidWorkouts,
    latestRecoveryTips,
    latestConditionNote,
    loading: planLoading,
    mutating: planMutating,
    syncing: planSyncing,
    syncNotice,
    error: planError,
    alertBanner,
    syncNow,
    dismissNotification,
    clearSyncNotice,
    rebalance,
    generateDiet,
    toggleExercise,
  } = useWorkoutPlan(user?.id);

  const {
    schedules,
    mutating: schedMutating,
    error: schedError,
    lastMessage: schedMessage,
    bookSession,
    cancelBooking,
  } = useSchedules({ memberId: user?.id });

  const [sleepScore, setSleepScore] = useState(4);
  const [sorenessScore, setSorenessScore] = useState(4);
  const [medicalCondition, setMedicalCondition] = useState(
    "None / Feeling Healthy"
  );
  const [issueDescription, setIssueDescription] = useState("");
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [rebalancingFade, setRebalancingFade] = useState(false);

  // Rest countdown timer (60s)
  const totalRest = 60;
  const [restSeconds, setRestSeconds] = useState(totalRest);
  const [restRunning, setRestRunning] = useState(false);
  const restIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Confetti canvas
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const celebratedRef = useRef(false);

  const routines = activePlan?.routines ?? [];
  const activeDay = routines[selectedDayIdx] ?? routines[0] ?? null;

  useEffect(() => {
    if (routines.length === 0 || selectedDayIdx >= routines.length) {
      setSelectedDayIdx(0);
    }
  }, [activePlan?.id, routines.length, selectedDayIdx]);

  const dayTotal = activeDay?.exercises.length ?? 0;
  const dayCompleted =
    activeDay?.exercises.filter((e) => e.completed).length ?? 0;
  const dayPct = dayTotal > 0 ? Math.round((dayCompleted / dayTotal) * 100) : 0;

  useEffect(() => {
    if (restRunning) {
      restIntervalRef.current = setInterval(() => {
        setRestSeconds((prev) => {
          if (prev <= 1) {
            if (restIntervalRef.current) clearInterval(restIntervalRef.current);
            setRestRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (restIntervalRef.current) clearInterval(restIntervalRef.current);
    };
  }, [restRunning]);

  useEffect(() => {
    if (dayTotal > 0 && dayPct === 100 && !celebratedRef.current) {
      celebratedRef.current = true;
      const canvas = confettiCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const colors = ["#4A7C59", "#D97757", "#83B790", "#D99B57", "#24472F"];
      const particles = Array.from({ length: 70 }, () => ({
        x: canvas.width * 0.5 + (Math.random() - 0.5) * 260,
        y: canvas.height * 0.35,
        vx: (Math.random() - 0.5) * 10,
        vy: Math.random() * -10 - 3,
        size: Math.random() * 6 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.2,
        life: 1,
      }));

      const frame = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let alive = false;
        particles.forEach((p) => {
          if (p.life <= 0) return;
          alive = true;
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.28;
          p.rot += p.vr;
          p.life -= 0.015;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          ctx.restore();
        });
        if (alive) requestAnimationFrame(frame);
        else ctx.clearRect(0, 0, canvas.width, canvas.height);
      };
      requestAnimationFrame(frame);
    } else if (dayPct < 100) {
      celebratedRef.current = false;
    }
  }, [dayPct, dayTotal]);

  const sleepInfo = SLEEP_META[sleepScore];
  const sorenessInfo = SORENESS_META[sorenessScore];
  const hasMedicalCondition =
    medicalCondition !== "None / Feeling Healthy" &&
    medicalCondition.trim().toLowerCase() !== "none";
  const hasIssueDescription = issueDescription.trim().length > 0;
  const needsRecovery =
    sorenessScore >= 4 ||
    sleepScore <= 2 ||
    hasMedicalCondition ||
    hasIssueDescription;

  const sleepPct = ((sleepScore - 1) / 4) * 100;
  const sorenessPct = ((sorenessScore - 1) / 4) * 100;

  const restMins = String(Math.floor(restSeconds / 60)).padStart(2, "0");
  const restSecs = String(restSeconds % 60).padStart(2, "0");
  const restRingOffset = (113.1 * (1 - restSeconds / totalRest)).toFixed(2);

  const weeklyBars = useMemo(() => {
    const logs = stats?.weekly_readiness ?? [];
    if (logs.length > 0) {
      return logs.slice(-7).map((l) => {
        const readinessScore = Math.round(
          ((l.sleep_score + (6 - l.soreness_score)) / 10) * 100
        );
        return {
          label: l.log_date.slice(5),
          pct: Math.max(20, Math.min(100, readinessScore)),
          tooltip: `${l.log_date} · Sleep ${l.sleep_score}/5 · Soreness ${l.soreness_score}/5`,
          highSoreness: l.soreness_score >= 4 || l.sleep_score <= 2,
        };
      });
    }
    return (stats?.day_breakdown ?? []).map((d) => ({
      label: d.day.slice(0, 3),
      pct: Math.max(15, d.adherence_percentage),
      tooltip: `${d.day} · ${d.adherence_percentage}% completed`,
      highSoreness: d.is_recovery_adjusted,
    }));
  }, [stats]);

  const handleCheckIn = async (forceLogOnly = false) => {
    if (!user?.id) return;
    setRebalancingFade(true);
    try {
      const res = await rebalance({
        memberId: user.id,
        sleepScore,
        sorenessScore,
        medicalCondition: hasMedicalCondition ? medicalCondition : undefined,
        issueDescription: hasIssueDescription ? issueDescription.trim() : undefined,
        dietPreference: dietPlan?.diet_preference,
        includeDietRefresh: true,
        dayName: activeDay?.day,
        mode: forceLogOnly || !hasAiRebalance ? "log_only" : "auto_rebalance",
      });
      if (res.rebalanced && res.adjusted_day && res.workout_plan) {
        const idx = res.workout_plan.routines.findIndex(
          (r) => r.day.toLowerCase() === res.adjusted_day!.day.toLowerCase()
        );
        if (idx >= 0) setSelectedDayIdx(idx);
      }
    } finally {
      setTimeout(() => setRebalancingFade(false), 200);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      <canvas
        ref={confettiCanvasRef}
        className="fixed inset-0 pointer-events-none z-50"
        aria-hidden="true"
      />

      <StitchTopNav
        activePortal="member"
        tooltipTitle="Member Portal"
        tooltipDescription="Live workout checklist, progress ring, class booking, and daily soreness check-in."
      />

      <main className="flex-1 p-6 max-w-7xl w-full mx-auto flex flex-col gap-6">
        {/* Persistent Trainer Plan / Diet Notifications (persisted in Neon + live-polled every 3s) */}
        {trainerNotifications.length > 0 ? (
          <section
            aria-label="Trainer notifications"
            className="flex flex-col gap-2.5"
          >
            {trainerNotifications.map((notif) => (
              <div
                key={notif.id}
                role="status"
                className="animate-slide-down bg-light-primary-container border border-sage-green border-l-4 border-l-sage-green rounded-lg px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <span
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-sage-green text-light-on-primary shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      notifications_active
                    </span>
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-sage-green text-light-on-primary font-label text-label-sm font-semibold">
                        Coach Notification
                      </span>
                      <span className="font-title text-title-md text-light-on-primary-container">
                        {notif.title}
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        ·{" "}
                        {new Date(notif.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-light-on-primary-container">
                      {notif.message}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => {
                      const targetSelector = notif.plan_id
                        ? 'section[aria-label="Guided Workout Plan"]'
                        : 'section[aria-label="Nutrition and Recovery Diet Plan"]';
                      document
                        .querySelector(targetSelector)
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="px-3 py-1.5 rounded bg-sage-green text-light-on-primary font-label text-label-sm font-semibold hover:bg-sage-green-hover"
                  >
                    {notif.plan_id ? "View Plan ↓" : "View Diet ↓"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void dismissNotification(notif.id)}
                    className="px-3 py-1.5 rounded bg-light-surface border border-light-outline-variant text-light-on-surface font-label text-label-sm font-semibold hover:bg-light-surface-container-low"
                  >
                    Mark Read ✓
                  </button>
                </div>
              </div>
            ))}
          </section>
        ) : null}

        {/* 0. Member Self-Service Injury, Goal & Training Intake */}
        <MemberIntakeCard
          member={myProfile}
          trainers={trainers}
          loading={memberLoading}
          saving={memberMutating}
          hasActivePlan={Boolean(activePlan)}
          planLoading={planLoading}
          onSaveIntake={editMember}
        />

        {/* 1. Daily Readiness Check-In Card */}
        <section
          aria-label="Daily Readiness Check-In"
          className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">
                Daily Readiness Check-In · Pre-Session
              </p>
              <h1 className="font-headline text-headline-lg text-light-on-surface">
                How is your body feeling before today&apos;s session?
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              <Link
                href="/pricing"
                className={`px-3 py-1 rounded-full font-label text-label-md font-semibold transition-colors ${
                  currentTier === "pro"
                    ? "bg-sage-green text-light-on-primary hover:bg-sage-green-hover"
                    : currentTier === "plus"
                      ? "bg-terracotta-container text-on-terracotta-container border border-terracotta-amber/40 hover:opacity-90"
                      : "bg-light-surface-container text-light-on-surface border border-light-outline-variant hover:border-sage-green"
                }`}
              >
                {currentTier === "pro"
                  ? `★ Pro AI (${formatRupees(SUBSCRIPTION_PLANS.pro.monthly_price)})`
                  : currentTier === "plus"
                    ? `⚡ Plus AI (${formatRupees(SUBSCRIPTION_PLANS.plus.monthly_price)})`
                    : `Basic (${formatRupees(SUBSCRIPTION_PLANS.basic.monthly_price)}) · Upgrade AI`}
              </Link>
              <span
                className={`px-3 py-1 rounded-full font-label text-label-md tabular-nums ${
                  needsRecovery
                    ? "bg-terracotta-container text-on-terracotta-container"
                    : "bg-light-primary-container text-light-on-primary-container"
                }`}
              >
                Readiness: {needsRecovery ? "Caution" : "Good"} · {sorenessScore}/5
                Soreness
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Sleep Slider */}
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sleep-slider"
                  className="font-title text-title-md text-light-on-surface"
                >
                  Sleep Quality (1–5)
                </label>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-md tabular-nums ${sleepInfo.badgeClass}`}
                >
                  {sleepInfo.label}
                </span>
              </div>
              <input
                id="sleep-slider"
                type="range"
                min={1}
                max={5}
                step={1}
                value={sleepScore}
                onChange={(e) => setSleepScore(Number(e.target.value))}
                className="soreness-range w-full cursor-pointer"
                style={
                  {
                    "--thumb-color": sleepInfo.color,
                    background: `linear-gradient(to right, ${sleepInfo.color} 0%, ${sleepInfo.color} ${sleepPct}%, #E5E7EB ${sleepPct}%, #E5E7EB 100%)`,
                  } as React.CSSProperties
                }
              />
              <div className="flex justify-between font-label text-label-md text-light-on-surface-variant tabular-nums">
                <span>1 · Poor</span>
                <span>3 · Fair</span>
                <span>5 · Rested</span>
              </div>
            </div>

            {/* Soreness Slider */}
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="soreness-slider"
                  className="font-title text-title-md text-light-on-surface"
                >
                  Muscle Soreness (1–5)
                </label>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-md tabular-nums ${sorenessInfo.badgeClass}`}
                >
                  {sorenessInfo.label}
                </span>
              </div>
              <input
                id="soreness-slider"
                type="range"
                min={1}
                max={5}
                step={1}
                value={sorenessScore}
                onChange={(e) => setSorenessScore(Number(e.target.value))}
                className="soreness-range w-full cursor-pointer"
                style={
                  {
                    "--thumb-color": sorenessInfo.color,
                    background: `linear-gradient(to right, ${sorenessInfo.color} 0%, ${sorenessInfo.color} ${sorenessPct}%, #E5E7EB ${sorenessPct}%, #E5E7EB 100%)`,
                  } as React.CSSProperties
                }
              />
              <div className="flex justify-between font-label text-label-md text-light-on-surface-variant tabular-nums">
                <span>1 · Fresh</span>
                <span>3 · Moderate</span>
                <span>5 · Severe</span>
              </div>
            </div>
          </div>

          {/* Medical Condition & Problem Description Box */}
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-title text-title-md text-light-on-surface">
                  Medical Condition, Fracture, Spinal Issue or Other Problem
                </p>
                <p className="font-body text-label-md text-light-on-surface-variant">
                  Select a condition or describe any pain/problem. Gemini AI adapts today&apos;s workout, alerts your coach, shows workouts to avoid with pictures, and gives healing tips + diet.
                </p>
              </div>
              {hasMedicalCondition ? (
                <span className="px-2.5 py-1 rounded-full bg-terracotta-container text-on-terracotta-container font-label text-label-sm font-semibold shrink-0 self-start">
                  Flagged: {medicalCondition}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                "None / Feeling Healthy",
                "Fracture / Healing Bone",
                "Spinal Injury / Disc Issue",
                "Lower Back Pain",
                "Knee / Ligament Strain",
                "Shoulder / Rotator Cuff",
                "Ankle / Wrist Sprain",
                "Hypertension / Cardiac Caution",
                "Joint Inflammation / Arthritis",
              ].map((cond) => {
                const selected = medicalCondition === cond;
                return (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => setMedicalCondition(cond)}
                    className={`px-3 py-1 rounded-full font-label text-label-sm border transition-colors ${
                      selected
                        ? cond.startsWith("None")
                          ? "bg-sage-green text-light-on-primary border-sage-green font-semibold"
                          : "bg-terracotta-amber text-on-warning border-terracotta-amber font-semibold"
                        : "bg-light-surface text-light-on-surface-variant border-light-outline-variant hover:border-sage-green"
                    }`}
                  >
                    {cond}
                  </button>
                );
              })}
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Describe Your Problem / Specific Issue (optional)
              </span>
              <textarea
                rows={2}
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
                placeholder="e.g. Recovering from left ankle hairline fracture in walking boot, or sharp lumbar spinal pain when bending forward..."
                className="rounded border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-sage-green focus:ring-sage-green"
              />
            </label>
          </div>

          {/* Alert or Check-in Action Banner */}
          {needsRecovery ? (
            hasAiRebalance ? (
              <div
                style={{ backgroundColor: "#FDF4F0", borderColor: "#D97757" }}
                className="animate-slide-down border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-terracotta-amber text-on-warning shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      warning
                    </span>
                  </span>
                  <p className="font-body text-body-md text-on-terracotta-container">
                    <strong className="font-semibold">
                      {hasMedicalCondition
                        ? `${medicalCondition} reported`
                        : hasIssueDescription
                          ? "Health issue described"
                          : `Fatigue / soreness detected`}{" "}
                      (Sleep {sleepScore}/5, Soreness {sorenessScore}/5).
                    </strong>{" "}
                    Gemini 3.5 Flash-Lite will adapt your workout, notify your trainer, show workouts to avoid with pictures, and update your healing diet &amp; tips.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={planMutating}
                  onClick={() => void handleCheckIn(false)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-lg shadow-sm hover:bg-sage-green-hover transition-all duration-state-change shrink-0 disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    auto_awesome
                  </span>
                  <span>
                    {planMutating
                      ? "Analyzing & Adapting..."
                      : "Analyze Issue & Adapt Plan (AI)"}
                  </span>
                </button>
              </div>
            ) : (
              <div className="animate-slide-down bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container text-light-on-surface-variant shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      lock
                    </span>
                  </span>
                  <p className="font-body text-body-md text-light-on-surface">
                    <strong className="font-semibold">
                      Medical / fatigue concern noted — AI Adaptation requires Plus (₹1,000/mo) or Pro (₹2,000/mo).
                    </strong>{" "}
                    Under Basic Training (₹299/mo) you can still log your issue to alert your coach or upgrade for instant AI workout adaptation, visual avoid cards &amp; diet plans.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={planMutating}
                    onClick={() => void handleCheckIn(true)}
                    className="px-3.5 py-2 rounded bg-light-surface border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-60"
                  >
                    {planMutating ? "Saving..." : "Log & Notify Coach"}
                  </button>
                  <Link
                    href="/pricing"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-md font-semibold hover:bg-sage-green-hover"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      workspace_premium
                    </span>
                    <span>Upgrade for AI</span>
                  </Link>
                </div>
              </div>
            )
          ) : (
            <div className="flex items-center justify-between gap-3 bg-light-primary-container border border-sage-green/40 rounded-lg p-3.5">
              <p className="font-body text-body-md text-light-on-primary-container">
                Readiness looks strong today. Log your pre-session check-in before training.
              </p>
              <button
                type="button"
                disabled={planMutating}
                onClick={() => void handleCheckIn(true)}
                className="px-4 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-md font-semibold hover:bg-sage-green-hover disabled:opacity-60 shrink-0"
              >
                {planMutating ? "Saving..." : "Log Readiness Check-In"}
              </button>
            </div>
          )}

          {alertBanner ? (
            <div className="p-3.5 rounded-lg bg-terracotta-container border border-terracotta-amber text-on-terracotta-container font-body text-body-md">
              <strong>AI Coach Update:</strong> {alertBanner}
            </div>
          ) : null}
          {planError ? (
            <div className="p-3 rounded bg-terracotta-container text-on-terracotta-container text-body-md">
              {planError}
            </div>
          ) : null}
        </section>

        {/* 1B. Workouts to Avoid (With Pictures) & Recovery Tips */}
        <AvoidWorkoutsAndTipsPanel
          avoidWorkouts={latestAvoidWorkouts}
          recoveryTips={latestRecoveryTips}
          conditionLabel={latestConditionNote}
        />

        {/* Celebratory Banner at 100% */}
        {dayTotal > 0 && dayPct === 100 ? (
          <section className="animate-slide-down bg-light-primary-container border border-sage-green rounded-lg p-5 flex items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-sage-green text-light-on-primary shrink-0">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  celebration
                </span>
              </span>
              <div>
                <h2 className="font-headline text-headline-md text-light-on-primary-container">
                  Session complete — 100% logged!
                </h2>
                <p className="font-body text-body-md text-light-on-primary-container">
                  Great consistency today. Your progress is synced to Neon Postgres.
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-sage-green text-light-on-primary font-label text-label-md tabular-nums">
              {dayCompleted} / {dayTotal} done
            </span>
          </section>
        ) : null}

        {/* 2 & 3. Split Columns: Left 60% Guided Workout Player | Right 40% Booking & Progress */}
        <div className="grid grid-cols-1 lg:grid-cols-[60fr_40fr] gap-6 items-start">
          {/* Left Column (60%): Guided Workout Player */}
          <section
            aria-label="Guided Workout Plan"
            className={`bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-5 transition-opacity duration-tab-slide ${
              rebalancingFade ? "opacity-30" : "opacity-100"
            }`}
          >
            {syncNotice ? (
              <div
                role="status"
                className="animate-slide-down p-3 rounded-lg bg-light-primary-container border border-sage-green text-light-on-primary-container flex items-center justify-between gap-3"
              >
                <span className="font-body text-body-md font-medium">
                  ✨ {syncNotice}
                </span>
                <button
                  type="button"
                  onClick={clearSyncNotice}
                  className="font-label text-label-sm text-sage-green font-semibold hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            ) : null}

            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-light-outline-variant">
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    {activeDay?.focus ?? activePlan?.plan_title ?? "Guided Workout"}
                  </h2>
                  {activePlan ? (
                    <span
                      aria-label="Published plan title"
                      className="px-2.5 py-0.5 rounded-full bg-light-primary-container border border-sage-green/40 text-sage-green font-label text-label-sm font-semibold"
                    >
                      Plan: {activePlan.plan_title}
                    </span>
                  ) : null}
                  {activeDay?.is_recovery_adjusted ? (
                    <span className="animate-badge-pulse px-2.5 py-0.5 rounded-full bg-terracotta-container text-on-terracotta-container font-label text-label-md">
                      Active Recovery Adjusted
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {activePlan
                      ? `Updated by ${activePlan.trainer_name ?? "your coach"} · Tap each exercise as you finish.`
                      : myProfile
                        ? `Waiting for ${myProfile.assigned_trainer_name ?? "your coach"} to publish a plan for "${myProfile.fitness_goal || "your goal"}" (Injuries: ${myProfile.injuries || "None"}).`
                        : "Enter your injuries & goal above so your coach and Gemini AI can build your plan."}
                  </p>
                  <button
                    type="button"
                    disabled={planSyncing || planLoading}
                    onClick={() => void syncNow()}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-sage-green hover:bg-light-primary-container disabled:opacity-60 shrink-0"
                    title="Auto-syncs every 4s or click to check coach updates now"
                  >
                    <span
                      className={`material-symbols-outlined text-[14px] ${
                        planSyncing ? "animate-spin" : ""
                      }`}
                      aria-hidden="true"
                    >
                      sync
                    </span>
                    <span>{planSyncing ? "Syncing..." : "Live Sync"}</span>
                  </button>
                </div>
              </div>

              {/* Rest Countdown Timer */}
              <div className="flex items-center gap-3 bg-light-surface-container-low border border-light-outline-variant rounded-lg px-3.5 py-2 shrink-0">
                <div className="relative w-11 h-11 flex items-center justify-center">
                  <svg className="w-11 h-11 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      fill="none"
                      stroke="#E5E7EB"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      fill="none"
                      stroke="#4A7C59"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray="113.10"
                      strokeDashoffset={restRingOffset}
                      style={{ transition: "stroke-dashoffset 250ms linear" }}
                    />
                  </svg>
                  <span className="absolute font-label text-label-md text-light-on-surface tabular-nums">
                    {restMins}:{restSecs}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!restRunning && restSeconds === 0) {
                        setRestSeconds(totalRest);
                      }
                      setRestRunning((r) => !r);
                    }}
                    className="px-2.5 py-1 rounded bg-sage-green text-light-on-primary font-label text-label-md hover:bg-sage-green-hover"
                  >
                    {restRunning ? "Pause" : "Start"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRestRunning(false);
                      setRestSeconds(totalRest);
                    }}
                    className="px-2.5 py-1 rounded bg-light-surface text-light-on-surface border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container-high"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>

            {/* Day Switcher */}
            {routines.length > 1 ? (
              <div className="flex flex-wrap gap-2">
                {routines.map((r, idx) => (
                  <button
                    key={r.day}
                    type="button"
                    onClick={() => setSelectedDayIdx(idx)}
                    className={`px-3 py-1.5 rounded-full font-label text-label-md border transition-colors ${
                      idx === selectedDayIdx
                        ? "bg-sage-green text-light-on-primary border-sage-green"
                        : "bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface"
                    }`}
                  >
                    {r.day}
                    {r.is_recovery_adjusted ? " · Recovery" : ""}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Progress Bar */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-title text-title-md text-light-on-surface tabular-nums">
                  {dayCompleted} of {dayTotal} Exercises Completed
                </span>
                <span className="font-label text-label-md text-sage-green tabular-nums">
                  {dayPct}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-light-surface-container-high overflow-hidden">
                <div
                  className="h-full rounded-full bg-sage-green"
                  style={{
                    width: `${dayPct}%`,
                    transition: "width 350ms cubic-bezier(0.2, 0, 0, 1)",
                  }}
                />
              </div>
            </div>

            {/* Exercise Checklist */}
            <div className="flex flex-col gap-3">
              {activeDay ? (
                activeDay.exercises.map((ex) => (
                  <label
                    key={ex.id}
                    className={`cursor-pointer flex items-center justify-between gap-4 p-4 rounded-lg border border-light-outline-variant transition-all duration-state-change hover:shadow-md ${
                      ex.completed ? "bg-light-surface-container-low" : "bg-light-surface"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={ex.completed}
                        onChange={() =>
                          void toggleExercise(
                            activeDay.day,
                            ex.id,
                            !ex.completed,
                            activePlan?.id
                          )
                        }
                        className="sr-only"
                      />
                      <span
                        className={`w-7 h-7 rounded-md border-2 flex items-center justify-center transition-transform duration-state-change shrink-0 ${
                          ex.completed
                            ? "border-sage-green bg-sage-green text-light-on-primary animate-check-bounce"
                            : "border-light-outline bg-light-surface text-light-on-primary"
                        }`}
                      >
                        <span
                          className={`material-symbols-outlined text-[18px] ${
                            ex.completed ? "opacity-100" : "opacity-0"
                          }`}
                          aria-hidden="true"
                        >
                          check
                        </span>
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`font-title text-title-md ${
                            ex.completed
                              ? "text-light-on-surface-variant line-through"
                              : "text-light-on-surface"
                          }`}
                        >
                          {ex.name}
                        </p>
                        <p className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                          {ex.sets} sets × {ex.reps} · {ex.rest_seconds}s rest
                        </p>
                        <p className="font-body text-body-md italic text-light-on-surface-variant mt-0.5">
                          {ex.form_cue}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full font-label text-label-md shrink-0 ${
                        ex.completed
                          ? "bg-light-primary-container text-light-on-primary-container"
                          : "bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant"
                      }`}
                    >
                      {ex.completed ? "Done" : `${ex.rest_seconds}s`}
                    </span>
                  </label>
                ))
              ) : (
                <div className="p-6 rounded-lg border border-dashed border-sage-green/50 bg-light-surface-container-low flex flex-col gap-2">
                  <p className="font-title text-title-md text-light-on-surface">
                    No published workout routine yet
                  </p>
                  <p className="text-light-on-surface-variant font-body text-body-md">
                    {myProfile
                      ? `Your profile is synced (${myProfile.fitness_goal || "General Fitness"} · Injuries: ${myProfile.injuries || "None"}). ${myProfile.assigned_trainer_name ?? "Your coach"} can now craft & publish your customized workout split in Trainer Studio.`
                      : "Fill in your fitness goal and any injuries above to notify your trainer."}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Right Column (40%): Upcoming Classes & Weekly Consistency */}
          <aside className="flex flex-col gap-5">
            {/* Upcoming Classes */}
            <section
              aria-label="Upcoming Classes"
              className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Upcoming Classes
                </h2>
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Live Capacity
                </span>
              </div>

              {schedError ? (
                <p className="text-on-terracotta-container bg-terracotta-container p-2.5 rounded text-body-md">
                  {schedError}
                </p>
              ) : null}
              {schedMessage ? (
                <p className="text-light-on-primary-container bg-light-primary-container p-2.5 rounded text-body-md">
                  {schedMessage}
                </p>
              ) : null}

              <div className="flex flex-col gap-3">
                {schedules.map((slot) => {
                  const isBooked = slot.my_booking_status === "booked";
                  const isWaitlisted = slot.my_booking_status === "waitlisted";
                  const hasActive = Boolean(slot.my_booking_id);

                  return (
                    <article
                      key={slot.id}
                      className="p-4 rounded-lg border border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-3 hover:shadow-md transition-shadow"
                    >
                      <div className="min-w-0">
                        <h3 className="font-title text-title-md text-light-on-surface truncate">
                          {slot.title}
                        </h3>
                        <p className="font-label text-label-md text-light-on-surface-variant tabular-nums mt-0.5">
                          {slot.trainer_name} · {formatSlotTime(slot.start_time)}
                        </p>
                        <span
                          className={`inline-block mt-1.5 px-2 py-0.5 rounded-full font-label text-label-md tabular-nums ${
                            slot.is_full
                              ? "bg-terracotta-container text-on-terracotta-container"
                              : slot.spots_remaining <= 2
                                ? "bg-amber-container text-on-amber-container"
                                : "bg-light-primary-container text-light-on-primary-container"
                          }`}
                        >
                          {slot.is_full
                            ? `Full (${slot.waitlisted_count} waitlisted)`
                            : `${slot.spots_remaining} spots left`}
                        </span>
                      </div>

                      {hasActive ? (
                        <button
                          type="button"
                          disabled={schedMutating}
                          onClick={() =>
                            void cancelBooking({ bookingId: slot.my_booking_id! })
                          }
                          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded border font-label text-label-md shadow-sm transition-all shrink-0 ${
                            isWaitlisted
                              ? "bg-amber-container text-on-amber-container border-amber-mid"
                              : "bg-light-primary-container text-light-on-primary-container border-sage-green"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            check
                          </span>
                          <span>
                            {isBooked ? "Joined ✓ (Cancel)" : "Waitlisted (Leave)"}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={schedMutating}
                          onClick={() => void bookSession(slot.id)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-md shadow-sm hover:bg-sage-green-hover transition-all shrink-0 disabled:opacity-60"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            add
                          </span>
                          <span>{slot.is_full ? "Join Waitlist" : "Book Slot"}</span>
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Weekly Consistency Card */}
            <section
              aria-label="Weekly Consistency"
              className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Weekly Consistency
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Readiness &amp; completion trend
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-md tabular-nums">
                  {stats?.adherence_percentage ?? 0}% adherence
                </span>
              </div>

              <div className="h-44 pt-6 pb-1 px-1 grid grid-cols-7 gap-2.5 items-end">
                {weeklyBars.map((bar, idx) => (
                  <div
                    key={`${bar.label}-${idx}`}
                    className="relative group flex flex-col items-center gap-2 h-full justify-end"
                  >
                    <div
                      role="tooltip"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-state-change absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 rounded bg-light-on-surface text-light-surface font-label text-label-md shadow-sm z-20 tabular-nums"
                    >
                      {bar.tooltip}
                    </div>
                    <div className="w-full max-w-[28px] h-28 rounded-t bg-light-surface-container-low flex items-end overflow-hidden">
                      <div
                        className={`w-full rounded-t transition-all duration-700 ease-out ${
                          bar.highSoreness ? "bg-terracotta-amber" : "bg-sage-green"
                        }`}
                        style={{ height: `${bar.pct}%` }}
                      />
                    </div>
                    <span className="font-label text-label-md text-light-on-surface-variant truncate max-w-full">
                      {bar.label}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>

        {/* 4. Personalized Nutrition & Recovery Diet Plan Section */}
        <DietPlanSection
          dietPlan={dietPlan}
          hasAiAccess={hasAiRebalance}
          mutating={planMutating}
          medicalCondition={
            hasMedicalCondition ? medicalCondition : myProfile?.injuries
          }
          issueDescription={
            issueDescription.trim() || myProfile?.health_notes || undefined
          }
          fitnessGoal={myProfile?.fitness_goal}
          onGenerateDiet={generateDiet}
        />
      </main>
    </div>
  );
}
