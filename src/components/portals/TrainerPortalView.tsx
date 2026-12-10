"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { StitchTopNav } from "@/components/StitchTopNav";
import { UserAvatar } from "@/components/UserAvatar";
import { useAuth, useMembers, useTrainers, useWorkoutPlan } from "@/hooks";
import { getTierLabel, hasAiPlanGeneratorAccess } from "@/lib/subscriptions";
import type { WorkoutRoutineDay } from "@/types/fitsync";

function parseNumericRep(reps: string): number | null {
  const m = reps.trim().match(/^(\d+)$/);
  return m ? Number(m[1]) : null;
}

export function TrainerPortalView() {
  const { user } = useAuth();
  const { members } = useMembers();
  const { alerts } = useTrainers();

  const sortedMembers = useMemo(() => {
    if (!user?.id) return members;
    return [...members].sort((a, b) => {
      const aAssigned = a.assigned_trainer_id === user.id ? 0 : 1;
      const bAssigned = b.assigned_trainer_id === user.id ? 0 : 1;
      return aAssigned - bAssigned;
    });
  }, [members, user?.id]);

  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const targetMember = useMemo(
    () =>
      sortedMembers.find((m) => m.id === selectedMemberId) ??
      sortedMembers[0] ??
      null,
    [selectedMemberId, sortedMembers]
  );

  const {
    activePlan,
    stats,
    mutating,
    error,
    generatePlan,
    updatePlan,
  } = useWorkoutPlan(targetMember?.id);

  const [draftRoutines, setDraftRoutines] = useState<WorkoutRoutineDay[]>([]);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [alertDismissed, setAlertDismissed] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [fitnessLevel, setFitnessLevel] = useState("Intermediate");
  const [daysPerWeek, setDaysPerWeek] = useState(3);
  const [publishToast, setPublishToast] = useState<string | null>(null);
  const [restPreviewMap, setRestPreviewMap] = useState<Record<string, number>>(
    {}
  );
  const restTimerRefs = useRef<Record<string, ReturnType<typeof setInterval>>>(
    {}
  );

  useEffect(() => {
    setDraftRoutines(activePlan?.routines ?? []);
    setSelectedDayIdx(0);
  }, [activePlan?.id, activePlan?.updated_at]);

  useEffect(() => {
    return () => {
      Object.values(restTimerRefs.current).forEach(clearInterval);
    };
  }, []);

  useEffect(() => {
    if (!publishToast) return;
    const t = setTimeout(() => setPublishToast(null), 3500);
    return () => clearTimeout(t);
  }, [publishToast]);

  const currentDayRoutine = draftRoutines[selectedDayIdx] ?? null;

  const adjustStepper = (
    exerciseId: string,
    field: "sets" | "reps",
    delta: number
  ) => {
    setDraftRoutines((prev) =>
      prev.map((day, idx) => {
        if (idx !== selectedDayIdx) return day;
        return {
          ...day,
          exercises: day.exercises.map((ex) => {
            if (ex.id !== exerciseId) return ex;
            if (field === "sets") {
              const nextSets = Math.max(1, Math.min(12, ex.sets + delta));
              return { ...ex, sets: nextSets };
            }
            const parsed = parseNumericRep(ex.reps);
            const base = parsed ?? 10;
            const nextReps = Math.max(1, Math.min(30, base + delta));
            return { ...ex, reps: String(nextReps) };
          }),
        };
      })
    );
  };

  const handlePreviewRest = (exerciseId: string, restSeconds: number) => {
    if (restTimerRefs.current[exerciseId]) {
      clearInterval(restTimerRefs.current[exerciseId]);
      delete restTimerRefs.current[exerciseId];
      setRestPreviewMap((m) => {
        const copy = { ...m };
        delete copy[exerciseId];
        return copy;
      });
      return;
    }

    let sec = restSeconds || 60;
    setRestPreviewMap((m) => ({ ...m, [exerciseId]: sec }));
    restTimerRefs.current[exerciseId] = setInterval(() => {
      sec -= 5;
      if (sec <= 0) {
        clearInterval(restTimerRefs.current[exerciseId]);
        delete restTimerRefs.current[exerciseId];
        setRestPreviewMap((m) => {
          const copy = { ...m };
          delete copy[exerciseId];
          return copy;
        });
      } else {
        setRestPreviewMap((m) => ({ ...m, [exerciseId]: sec }));
      }
    }, 150);
  };

  const handleGenerateAiPlan = async () => {
    if (!targetMember || !user?.id) return;
    setGeneratingAi(true);
    try {
      const plan = await generatePlan({
        memberId: targetMember.id,
        trainerId: user.id,
        fitnessGoal: targetMember.fitness_goal || "General Fitness",
        injuries: targetMember.injuries || "None",
        fitnessLevel,
        daysPerWeek,
        status: "draft",
      });
      setDraftRoutines(plan.routines);
      setSelectedDayIdx(0);
      setPublishToast(`AI draft "${plan.plan_title}" generated with injury guardrails.`);
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleSaveOrPublish = async (status: "draft" | "published") => {
    if (!activePlan) return;
    await updatePlan({
      planId: activePlan.id,
      routines: draftRoutines,
      status,
    });
    setPublishToast(
      status === "published"
        ? "Plan published to member — live in their Workout Tracker!"
        : "Draft saved to Neon Postgres."
    );
  };

  const topAlert = alerts[0];

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      <StitchTopNav
        activePortal="trainer"
        tooltipTitle="Trainer Studio"
        tooltipDescription="Build adaptive plans, review AI soreness guardrails, and publish updates."
      />

      <main className="flex-1 p-6 pb-24 max-w-7xl w-full mx-auto flex flex-col gap-5">
        {/* 1. Top Alert Strip */}
        {topAlert && !alertDismissed ? (
          <section
            aria-label="Recovery alert"
            className="animate-slide-down bg-terracotta-container border border-light-outline-variant border-l-4 border-l-terracotta-amber rounded-lg px-4 py-3.5 flex items-center justify-between gap-4 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <span
                className="material-symbols-outlined text-[20px] text-on-terracotta-container shrink-0"
                aria-hidden="true"
              >
                notifications_active
              </span>
              <p className="font-body text-body-md text-on-terracotta-container">
                <strong className="font-semibold">Attention Needed:</strong>{" "}
                {topAlert.member_name} logged {topAlert.soreness_score}/5 soreness &amp;{" "}
                {topAlert.sleep_score}/5 sleep ({topAlert.log_date}).{" "}
                {topAlert.ai_adjustment_note}
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss alert"
              onClick={() => setAlertDismissed(true)}
              className="w-8 h-8 rounded bg-light-surface text-on-terracotta-container border border-light-outline-variant hover:bg-light-surface-container-low flex items-center justify-center shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          </section>
        ) : null}

        {/* 2 & 3. Split Columns: Left 30% Assigned Clients | Right 70% AI Workout Plan Builder */}
        <div className="grid grid-cols-1 lg:grid-cols-[30fr_70fr] gap-6 items-start">
          {/* Left Sidebar (30%): Assigned Clients */}
          <aside
            aria-label="Assigned Clients"
            className="bg-light-surface border border-light-outline-variant rounded-lg p-4 shadow-sm flex flex-col gap-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-light-outline-variant">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Studio Clients
              </h2>
              <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                {sortedMembers.length} active
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {sortedMembers.map((client) => {
                const isSelected = targetMember?.id === client.id;
                const hasInjury =
                  Boolean(client.injuries) &&
                  client.injuries!.toLowerCase() !== "none";
                const isAssignedToMe = client.assigned_trainer_id === user?.id;
                return (
                  <button
                    key={client.id}
                    type="button"
                    onClick={() => setSelectedMemberId(client.id)}
                    className={`text-left w-full p-3.5 rounded-lg border border-light-outline-variant transition-all duration-state-change hover:shadow-md ${
                      isSelected
                        ? "border-l-4 border-l-sage-green bg-light-primary-container"
                        : "bg-light-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar
                          name={client.full_name}
                          variant={hasInjury ? "terracotta" : "sage"}
                        />
                        <div className="min-w-0">
                          <p
                            className={`font-title text-title-md truncate ${
                              isSelected
                                ? "text-light-on-primary-container"
                                : "text-light-on-surface"
                            }`}
                          >
                            {client.full_name}
                          </p>
                          <p
                            className={`font-label text-label-md truncate ${
                              isSelected
                                ? "text-light-on-primary-container"
                                : "text-light-on-surface-variant"
                            }`}
                          >
                            {client.fitness_goal || "General Fitness"}
                          </p>
                        </div>
                      </div>
                      {isAssignedToMe ? (
                        <span className="font-label text-label-sm px-2 py-0.5 rounded bg-light-surface border border-light-outline-variant text-sage-green shrink-0">
                          Yours
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2">
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-md ${
                          hasInjury
                            ? "bg-terracotta-container text-on-terracotta-container"
                            : "bg-light-primary-container text-light-on-primary-container"
                        }`}
                      >
                        {hasInjury ? client.injuries : "Cleared"}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-sm font-semibold ${
                          client.subscription_tier === "pro"
                            ? "bg-sage-green text-light-on-primary"
                            : client.subscription_tier === "plus"
                              ? "bg-terracotta-container text-on-terracotta-container"
                              : "bg-light-surface-container text-light-on-surface-variant"
                        }`}
                      >
                        {getTierLabel(client.subscription_tier)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Panel (70%): AI Workout Plan Builder */}
          <section className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-5">
            {/* Builder Header */}
            <div className="flex flex-col gap-4 pb-4 border-b border-light-outline-variant">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-label text-label-md text-light-on-surface-variant">
                    {targetMember
                      ? `${targetMember.full_name} · Injuries: ${targetMember.injuries || "None"}`
                      : "Select a client"}
                    {stats ? ` · ${stats.adherence_percentage}% adherence` : ""}
                  </p>
                  <h1 className="font-headline text-headline-lg text-light-on-surface">
                    {activePlan?.plan_title ?? "Adaptive Workout Plan Builder"}
                    {activePlan ? (
                      <span className="ml-2.5 align-middle px-2.5 py-0.5 rounded-full text-label-md bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant">
                        {activePlan.status}
                      </span>
                    ) : null}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                      disabled={
                      generatingAi ||
                      mutating ||
                      !targetMember ||
                      !hasAiPlanGeneratorAccess(targetMember.subscription_tier)
                    }
                    onClick={() => void handleGenerateAiPlan()}
                    title={
                      targetMember && !hasAiPlanGeneratorAccess(targetMember.subscription_tier)
                        ? "Requires member to hold Pro Complete AI (₹2,000/mo) subscription"
                        : "Generate injury-safe split with Gemini AI"
                    }
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-light-primary-container text-light-on-primary-container border border-sage-green shadow-sm transition-transform duration-state-change hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {targetMember && !hasAiPlanGeneratorAccess(targetMember.subscription_tier)
                        ? "lock"
                        : "auto_awesome"}
                    </span>
                    <span className="font-label text-label-lg">
                      {generatingAi ? "Generating..." : "✨ Generate AI Plan"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={mutating || !activePlan}
                    onClick={() => void handleSaveOrPublish("draft")}
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded bg-light-surface text-light-on-surface border border-light-outline-variant shadow-sm hover:bg-light-surface-container-low disabled:opacity-50"
                  >
                    <span className="font-label text-label-lg">Save Draft</span>
                  </button>

                  <button
                    type="button"
                    disabled={mutating || !activePlan}
                    onClick={() => void handleSaveOrPublish("published")}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-sage-green text-light-on-primary shadow-sm hover:bg-sage-green-hover disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      publish
                    </span>
                    <span className="font-label text-label-lg">
                      Publish Plan to Member
                    </span>
                  </button>
                </div>
              </div>

              {/* AI Parameter Controls */}
              <div className="flex flex-wrap items-center gap-4 text-label-md text-light-on-surface-variant bg-light-surface-container-low px-3.5 py-2 rounded-md border border-light-outline-variant">
                <span className="font-semibold text-light-on-surface">AI Parameters:</span>
                <label className="inline-flex items-center gap-2">
                  <span>Level</span>
                  <select
                    value={fitnessLevel}
                    onChange={(e) => setFitnessLevel(e.target.value)}
                    className="rounded border-light-outline-variant text-label-md py-1 px-2 text-light-on-surface focus:border-sage-green focus:ring-sage-green"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </label>
                <label className="inline-flex items-center gap-2">
                  <span>Days/Week</span>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={daysPerWeek}
                    onChange={(e) => setDaysPerWeek(Number(e.target.value))}
                    className="w-16 rounded border-light-outline-variant text-label-md py-1 px-2 text-light-on-surface focus:border-sage-green focus:ring-sage-green"
                  />
                </label>
              </div>
              {targetMember && !hasAiPlanGeneratorAccess(targetMember.subscription_tier) ? (
                <div className="p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface-variant flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-terracotta-amber shrink-0" aria-hidden="true">
                    lock
                  </span>
                  <span>
                    <strong className="text-light-on-surface">{targetMember.full_name}</strong> is on <strong className="text-light-on-surface">{getTierLabel(targetMember.subscription_tier)}</strong>. Gemini AI plan generation requires the <strong className="text-sage-green">Pro Complete AI (₹2,000/mo)</strong> subscription (you can still manually edit &amp; publish sets/reps below).
                  </span>
                </div>
              ) : null}
            </div>

            {error ? (
              <div className="p-3 rounded bg-terracotta-container border border-terracotta-amber text-on-terracotta-container font-body text-body-md">
                {error}
              </div>
            ) : null}

            {/* Day Tabs with Animated Underline */}
            {draftRoutines.length > 0 ? (
              <div className="relative border-b border-light-outline-variant overflow-x-auto">
                <div role="tablist" aria-label="Training days" className="relative inline-flex items-center gap-2">
                  {draftRoutines.map((r, idx) => {
                    const active = idx === selectedDayIdx;
                    return (
                      <button
                        key={r.day}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedDayIdx(idx)}
                        className={`w-28 pb-3 text-center font-label text-label-lg transition-colors duration-tab-slide whitespace-nowrap ${
                          active
                            ? "text-sage-green font-semibold"
                            : "text-light-on-surface-variant hover:text-light-on-surface"
                        }`}
                      >
                        {r.day}
                      </button>
                    );
                  })}
                  <div
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 h-0.5 w-28 bg-sage-green transition-transform duration-tab-slide ease-tab-slide"
                    style={{ transform: `translateX(${selectedDayIdx * 120}px)` }}
                  />
                </div>
              </div>
            ) : null}

            {/* AI Loading Skeleton */}
            {generatingAi ? (
              <div className="flex flex-col gap-3 py-4">
                <div className="flex items-center gap-2 text-sage-green">
                  <span
                    className="material-symbols-outlined text-[18px] animate-spin"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                  <span className="font-label text-label-md">
                    Gemini 3.5 Flash-Lite is crafting a safe, injury-adjusted split for{" "}
                    {targetMember?.full_name}...
                  </span>
                </div>
                <div className="h-24 rounded-lg bg-light-surface-container-low border border-light-outline-variant animate-pulse" />
                <div className="h-24 rounded-lg bg-light-surface-container-low border border-light-outline-variant animate-pulse" />
                <div className="h-24 rounded-lg bg-light-surface-container-low border border-light-outline-variant animate-pulse" />
              </div>
            ) : currentDayRoutine ? (
              <div className="flex flex-col gap-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <p className="font-title text-title-md text-light-on-surface">
                    Focus: {currentDayRoutine.focus}
                  </p>
                  {currentDayRoutine.is_recovery_adjusted ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-terracotta-container text-on-terracotta-container font-label text-label-md">
                      Recovery Auto-Adjusted
                    </span>
                  ) : null}
                </div>

                {currentDayRoutine.exercises.map((ex) => {
                  const previewSec = restPreviewMap[ex.id] ?? ex.rest_seconds;
                  const totalSec = ex.rest_seconds || 60;
                  const ringOffset = (
                    56.55 *
                    (1 - previewSec / totalSec)
                  ).toFixed(2);
                  const numericReps = parseNumericRep(ex.reps);

                  return (
                    <article
                      key={ex.id}
                      className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 hover:shadow-md transition-shadow duration-state-change flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-title text-title-md text-light-on-surface">
                            {ex.name}
                          </h3>
                          {currentDayRoutine.is_recovery_adjusted ? (
                            <span className="px-2 py-0.5 rounded-full bg-terracotta-container text-on-terracotta-container font-label text-label-md">
                              Auto-swapped
                            </span>
                          ) : null}
                        </div>
                        <p className="font-body text-body-md italic text-light-on-surface-variant">
                          Cue: {ex.form_cue}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 flex-wrap shrink-0">
                        {/* Sets Stepper */}
                        <div className="flex items-center gap-1.5 bg-light-surface border border-light-outline-variant rounded px-2 py-1">
                          <span className="font-label text-label-md text-light-on-surface-variant mr-1">
                            Sets
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustStepper(ex.id, "sets", -1)}
                            className="w-6 h-6 rounded bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container-high font-label text-label-md"
                          >
                            −
                          </button>
                          <span className="w-6 text-center font-title text-title-md text-light-on-surface tabular-nums">
                            {ex.sets}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustStepper(ex.id, "sets", 1)}
                            className="w-6 h-6 rounded bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container-high font-label text-label-md"
                          >
                            +
                          </button>
                        </div>

                        {/* Reps Stepper or Text Pill */}
                        {numericReps !== null ? (
                          <div className="flex items-center gap-1.5 bg-light-surface border border-light-outline-variant rounded px-2 py-1">
                            <span className="font-label text-label-md text-light-on-surface-variant mr-1">
                              Reps
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustStepper(ex.id, "reps", -1)}
                              className="w-6 h-6 rounded bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container-high font-label text-label-md"
                            >
                              −
                            </button>
                            <span className="w-6 text-center font-title text-title-md text-light-on-surface tabular-nums">
                              {numericReps}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustStepper(ex.id, "reps", 1)}
                              className="w-6 h-6 rounded bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container-high font-label text-label-md"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <div className="bg-light-surface border border-light-outline-variant rounded px-2.5 py-1 font-label text-label-md text-light-on-surface">
                            {ex.reps}
                          </div>
                        )}

                        {/* Rest Timer Preview */}
                        <button
                          type="button"
                          onClick={() =>
                            handlePreviewRest(ex.id, ex.rest_seconds)
                          }
                          className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-light-surface border border-light-outline-variant hover:border-sage-green transition-colors"
                          title="Click to preview rest timer"
                        >
                          <svg
                            className="w-6 h-6 -rotate-90"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <circle
                              cx="12"
                              cy="12"
                              r="9"
                              fill="none"
                              stroke="#E5E7EB"
                              strokeWidth="2.5"
                            />
                            <circle
                              cx="12"
                              cy="12"
                              r="9"
                              fill="none"
                              stroke="#4A7C59"
                              strokeWidth="2.5"
                              strokeDasharray="56.55"
                              strokeDashoffset={ringOffset}
                            />
                          </svg>
                          <span className="font-label text-label-md text-light-on-surface tabular-nums">
                            {previewSec}s
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 text-center rounded-lg border border-dashed border-light-outline-variant text-light-on-surface-variant font-body text-body-md">
                No workout plan assigned to {targetMember?.full_name ?? "this member"} yet. Click &ldquo;✨ Generate AI Plan&rdquo; above to build one with Gemini 3.5 Flash-Lite.
              </div>
            )}
          </section>
        </div>

        {/* Published / Draft Toast */}
        {publishToast ? (
          <div className="animate-modal-in fixed bottom-6 right-6 z-40 bg-light-surface border border-sage-green rounded-lg p-4 shadow-lg flex items-center gap-3 max-w-sm">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-sage-green text-light-on-primary shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                check
              </span>
            </span>
            <p className="font-body text-body-md text-light-on-surface">
              {publishToast}
            </p>
          </div>
        ) : null}
      </main>
    </div>
  );
}
