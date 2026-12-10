"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { StitchTopNav } from "@/components/StitchTopNav";
import { AvoidWorkoutsAndTipsPanel } from "@/components/portals/AvoidWorkoutsAndTipsPanel";
import { DietPlanSection } from "@/components/portals/DietPlanSection";
import { UserAvatar } from "@/components/UserAvatar";
import { useAuth, useMembers, useTrainers, useWorkoutPlan } from "@/hooks";
import { getTierLabel, hasAiPlanGeneratorAccess } from "@/lib/subscriptions";
import type {
  FitnessLevel,
  MemberWithTrainer,
  WorkoutExercise,
  WorkoutRoutineDay,
} from "@/types/fitsync";

function parseNumericRep(reps: string): number | null {
  const m = reps.trim().match(/^(\d+)$/);
  return m ? Number(m[1]) : null;
}

const WEEK_DAYS = [
  "Monday",
  "Wednesday",
  "Friday",
  "Tuesday",
  "Thursday",
  "Saturday",
  "Sunday",
];

function buildStarterRoutinesForMember(
  member: MemberWithTrainer,
  injuriesText: string,
  daysCount: number
): WorkoutRoutineDay[] {
  const lower = injuriesText.toLowerCase();
  const hasBack = lower.includes("back") || lower.includes("lumbar") || lower.includes("spine");
  const hasKnee = lower.includes("knee") || lower.includes("acl") || lower.includes("patella");

  const count = Math.max(1, Math.min(7, daysCount || 3));
  const routines: WorkoutRoutineDay[] = [];

  for (let i = 0; i < count; i++) {
    const dayName = WEEK_DAYS[i] ?? `Day ${i + 1}`;
    const focus = hasBack
      ? i % 2 === 0
        ? "Spine-Neutral Upper & Core Stability"
        : "Low-Load Lower & Posture Mobility"
      : hasKnee
        ? i % 2 === 0
          ? "Knee-Friendly Glute & Posterior Chain"
          : "Upper Strength & Low-Impact Conditioning"
        : i % 2 === 0
          ? "Full Body Foundation Strength"
          : "Conditioning & Mobility";

    const exercises: WorkoutExercise[] = hasBack
      ? [
          {
            id: `manual-${i + 1}-1`,
            name: "McGill Bird-Dog",
            sets: 3,
            reps: "8 per side",
            rest_seconds: 45,
            form_cue: "Brace ribs gently; keep lower back level without arching.",
            completed: false,
          },
          {
            id: `manual-${i + 1}-2`,
            name: "Chest-Supported Dumbbell Row",
            sets: 3,
            reps: "12",
            rest_seconds: 60,
            form_cue: "Support chest on incline bench so lumbar spine carries zero load.",
            completed: false,
          },
          {
            id: `manual-${i + 1}-3`,
            name: "Bodyweight Glute Bridge",
            sets: 3,
            reps: "15",
            rest_seconds: 45,
            form_cue: "Drive through heels and squeeze glutes at the top without hyperextending.",
            completed: false,
          },
        ]
      : hasKnee
        ? [
            {
              id: `manual-${i + 1}-1`,
              name: "Seated Terminal Knee Extension",
              sets: 3,
              reps: "15",
              rest_seconds: 45,
              form_cue: "Slow controlled quad squeeze through comfortable pain-free range.",
              completed: false,
            },
            {
              id: `manual-${i + 1}-2`,
              name: "Supine Glute Bridge Hold",
              sets: 3,
              reps: "12",
              rest_seconds: 60,
              form_cue: "Keep shins vertical to minimize knee shear force.",
              completed: false,
            },
            {
              id: `manual-${i + 1}-3`,
              name: "Incline Dumbbell Bench Press",
              sets: 3,
              reps: "10",
              rest_seconds: 60,
              form_cue: "Feet flat, shoulders retracted cleanly into bench.",
              completed: false,
            },
          ]
        : [
            {
              id: `manual-${i + 1}-1`,
              name: "Goblet Box Squat",
              sets: 3,
              reps: "10",
              rest_seconds: 60,
              form_cue: "Tall chest and controlled tempo; tap box lightly before driving up.",
              completed: false,
            },
            {
              id: `manual-${i + 1}-2`,
              name: "One-Arm Dumbbell Row",
              sets: 3,
              reps: "12",
              rest_seconds: 60,
              form_cue: "Pull elbow toward hip while keeping torso steady.",
              completed: false,
            },
            {
              id: `manual-${i + 1}-3`,
              name: "Dead Bug Core Bracing",
              sets: 3,
              reps: "10 per side",
              rest_seconds: 45,
              form_cue: "Press lower back flush into floor throughout extension.",
              completed: false,
            },
          ];

    routines.push({
      day: dayName,
      focus,
      is_recovery_adjusted: false,
      exercises,
    });
  }

  return routines;
}

export function TrainerPortalView() {
  const { user } = useAuth();
  const { members, loading: membersLoading, editMember } = useMembers();
  const { alerts, trainers } = useTrainers();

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

  const effectiveTrainerId =
    user?.role === "trainer"
      ? user.id
      : targetMember?.assigned_trainer_id || trainers[0]?.id || user?.id || "";

  const {
    activePlan,
    stats,
    dietPlan,
    latestAvoidWorkouts,
    latestRecoveryTips,
    latestConditionNote,
    loading: planLoading,
    mutating,
    error,
    createPlan,
    generatePlan,
    generateDiet,
    updatePlan,
  } = useWorkoutPlan(targetMember?.id);

  const [draftTitle, setDraftTitle] = useState("");
  const [draftRoutines, setDraftRoutines] = useState<WorkoutRoutineDay[]>([]);
  const [hasUnsavedLocalDraft, setHasUnsavedLocalDraft] = useState(false);
  const [hasDirtyEdits, setHasDirtyEdits] = useState(false);
  const hasDirtyEditsRef = useRef(false);
  const hasUnsavedLocalDraftRef = useRef(false);
  const lastMemberIdRef = useRef<string | undefined>(undefined);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);

  const markDirty = (unsavedLocal = false) => {
    hasDirtyEditsRef.current = true;
    setHasDirtyEdits(true);
    if (unsavedLocal) {
      hasUnsavedLocalDraftRef.current = true;
      setHasUnsavedLocalDraft(true);
    }
  };

  const clearDirty = () => {
    hasDirtyEditsRef.current = false;
    hasUnsavedLocalDraftRef.current = false;
    setHasDirtyEdits(false);
    setHasUnsavedLocalDraft(false);
  };
  const [alertDismissed, setAlertDismissed] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);

  // Synced Client Intake Inputs for AI / Manual Crafting
  const [goalInput, setGoalInput] = useState("General Fitness");
  const [injuriesInput, setInjuriesInput] = useState("None");
  const [healthNotesInput, setHealthNotesInput] = useState("");
  const [fitnessLevel, setFitnessLevel] = useState<FitnessLevel>("Intermediate");
  const [daysPerWeek, setDaysPerWeek] = useState(3);

  const [publishToast, setPublishToast] = useState<string | null>(null);
  const [restPreviewMap, setRestPreviewMap] = useState<Record<string, number>>(
    {}
  );
  const restTimerRefs = useRef<Record<string, ReturnType<typeof setInterval>>>(
    {}
  );

  // Sync builder intake inputs whenever switching clients or member updates intake
  useEffect(() => {
    if (!targetMember) return;
    setGoalInput(targetMember.fitness_goal || "General Fitness");
    setInjuriesInput(targetMember.injuries || "None");
    setHealthNotesInput(targetMember.health_notes ?? "");
    setFitnessLevel(targetMember.experience_level ?? "Intermediate");
    setDaysPerWeek(targetMember.preferred_days ?? 3);
  }, [
    targetMember?.id,
    targetMember?.fitness_goal,
    targetMember?.injuries,
    targetMember?.health_notes,
    targetMember?.experience_level,
    targetMember?.preferred_days,
  ]);

  // Sync active plan into editor (without overwriting in-progress trainer edits on background polls)
  useEffect(() => {
    const memberChanged = lastMemberIdRef.current !== targetMember?.id;
    lastMemberIdRef.current = targetMember?.id;

    if (!memberChanged && (hasDirtyEditsRef.current || hasUnsavedLocalDraftRef.current)) {
      return;
    }

    if (activePlan) {
      setDraftTitle(activePlan.plan_title);
      setDraftRoutines(activePlan.routines);
      clearDirty();
      setSelectedDayIdx((idx) =>
        memberChanged || idx >= activePlan.routines.length ? 0 : idx
      );
    } else {
      setDraftTitle(
        targetMember
          ? `${targetMember.full_name} — Injury-Safe Split`
          : "Adaptive Workout Plan"
      );
      setDraftRoutines([]);
      clearDirty();
      setSelectedDayIdx(0);
    }
  }, [activePlan?.id, activePlan?.updated_at, targetMember?.id]);

  useEffect(() => {
    return () => {
      Object.values(restTimerRefs.current).forEach(clearInterval);
    };
  }, []);

  useEffect(() => {
    if (!publishToast) return;
    const t = setTimeout(() => setPublishToast(null), 4000);
    return () => clearTimeout(t);
  }, [publishToast]);

  const currentDayRoutine = draftRoutines[selectedDayIdx] ?? null;

  const adjustStepper = (
    exerciseId: string,
    field: "sets" | "reps",
    delta: number
  ) => {
    markDirty();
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

  const updateExerciseField = (
    exerciseId: string,
    patch: Partial<WorkoutExercise>
  ) => {
    markDirty();
    setDraftRoutines((prev) =>
      prev.map((day, idx) => {
        if (idx !== selectedDayIdx) return day;
        return {
          ...day,
          exercises: day.exercises.map((ex) =>
            ex.id === exerciseId ? { ...ex, ...patch } : ex
          ),
        };
      })
    );
  };

  const removeExercise = (exerciseId: string) => {
    markDirty();
    setDraftRoutines((prev) =>
      prev.map((day, idx) => {
        if (idx !== selectedDayIdx) return day;
        if (day.exercises.length <= 1) return day;
        return {
          ...day,
          exercises: day.exercises.filter((ex) => ex.id !== exerciseId),
        };
      })
    );
  };

  const handleAddExercise = () => {
    markDirty();
    setDraftRoutines((prev) =>
      prev.map((day, idx) => {
        if (idx !== selectedDayIdx) return day;
        const nextNum = day.exercises.length + 1;
        return {
          ...day,
          exercises: [
            ...day.exercises,
            {
              id: `custom-d${idx + 1}-${Date.now()}-${nextNum}`,
              name: "Custom Movement",
              sets: 3,
              reps: "12",
              rest_seconds: 60,
              form_cue: "Controlled tempo within pain-free range.",
              completed: false,
            },
          ],
        };
      })
    );
  };

  const handleAddDay = () => {
    markDirty();
    const nextIdx = draftRoutines.length;
    const nextDayName = WEEK_DAYS[nextIdx] ?? `Day ${nextIdx + 1}`;
    setDraftRoutines((prev) => [
      ...prev,
      {
        day: nextDayName,
        focus: "Custom Training Session",
        is_recovery_adjusted: false,
        exercises: [
          {
            id: `custom-d${nextIdx + 1}-${Date.now()}`,
            name: "Warm-up & Joint Mobility Drill",
            sets: 2,
            reps: "10",
            rest_seconds: 45,
            form_cue: "Move smoothly through controlled range without pain.",
            completed: false,
          },
        ],
      },
    ]);
    setSelectedDayIdx(nextIdx);
  };

  const updateDayFocus = (focusText: string) => {
    markDirty();
    setDraftRoutines((prev) =>
      prev.map((day, idx) =>
        idx === selectedDayIdx ? { ...day, focus: focusText } : day
      )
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

  const handleSaveClientIntakeUpdates = async () => {
    if (!targetMember) return;
    await editMember({
      id: targetMember.id,
      fitness_goal: goalInput.trim() || "General Fitness",
      injuries: injuriesInput.trim() || "None",
      experience_level: fitnessLevel,
      preferred_days: Number(daysPerWeek),
      health_notes: healthNotesInput.trim() || null,
    });
    setPublishToast(`Updated ${targetMember.full_name}'s injury & goal profile.`);
  };

  const handleCreateManualStarter = () => {
    if (!targetMember) return;
    const starter = buildStarterRoutinesForMember(
      targetMember,
      injuriesInput,
      daysPerWeek
    );
    setDraftTitle(
      `${targetMember.full_name} — ${injuriesInput !== "None" ? "Injury-Safe Coach Split" : goalInput}`
    );
    setDraftRoutines(starter);
    markDirty(true);
    setSelectedDayIdx(0);
    setPublishToast(
      `Loaded injury-aware manual template for ${targetMember.full_name}. Customize exercises below and click Publish!`
    );
  };

  const handleGenerateAiPlan = async () => {
    if (!targetMember || !effectiveTrainerId) return;
    setGeneratingAi(true);
    try {
      // Save any tweaked client notes/injuries cleanly alongside AI generation
      const plan = await generatePlan({
        memberId: targetMember.id,
        trainerId: effectiveTrainerId,
        fitnessGoal: goalInput.trim() || targetMember.fitness_goal || "General Fitness",
        injuries: injuriesInput.trim() || targetMember.injuries || "None",
        fitnessLevel,
        daysPerWeek,
        healthNotes: healthNotesInput.trim() || undefined,
        status: "draft",
      });
      setDraftTitle(plan.plan_title);
      setDraftRoutines(plan.routines);
      clearDirty();
      setSelectedDayIdx(0);
      setPublishToast(
        `AI draft "${plan.plan_title}" generated around "${injuriesInput}". Review & click Publish Plan to Member!`
      );
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleSaveOrPublish = async (status: "draft" | "published") => {
    if (!targetMember || draftRoutines.length === 0) return;
    const cleanTitle =
      draftTitle.trim() || `${targetMember.full_name} — Adaptive Split`;
    const sanitizedRoutines: WorkoutRoutineDay[] = draftRoutines.map(
      (d, dIdx) => ({
        ...d,
        day: d.day.trim() || WEEK_DAYS[dIdx] || `Day ${dIdx + 1}`,
        focus: d.focus.trim() || "Guided Training Session",
        exercises: d.exercises.map((ex, eIdx) => ({
          ...ex,
          id: ex.id.trim() || `ex-${dIdx + 1}-${eIdx + 1}`,
          name: ex.name.trim() || `Exercise ${eIdx + 1}`,
          sets: Math.max(1, Math.min(20, Math.round(ex.sets || 3))),
          reps: ex.reps.trim() || "10",
          rest_seconds: Math.max(
            0,
            Math.min(600, Math.round(ex.rest_seconds || 45))
          ),
          form_cue:
            ex.form_cue.trim() || "Move steadily through a pain-free range.",
        })),
      })
    );

    try {
      const saved =
        activePlan && !hasUnsavedLocalDraft
          ? await updatePlan({
              planId: activePlan.id,
              plan_title: cleanTitle,
              routines: sanitizedRoutines,
              status,
            })
          : await createPlan({
              memberId: targetMember.id,
              trainerId: effectiveTrainerId,
              planTitle: cleanTitle,
              routines: sanitizedRoutines,
              status,
            });

      setDraftTitle(saved.plan_title);
      setDraftRoutines(saved.routines);
      clearDirty();

      setPublishToast(
        status === "published"
          ? `Plan "${saved.plan_title}" is PUBLISHED · LIVE — notification & routine sent to ${targetMember.full_name}'s Member Portal!`
          : "Draft saved to Neon Postgres (hidden from member until published)."
      );
    } catch {
      // Error surfaced cleanly via hook `error` banner in builder header
    }
  };

  const isClientPlanLoading =
    membersLoading ||
    !targetMember ||
    (planLoading && !activePlan && !hasUnsavedLocalDraft);
  const topAlert = alerts[0];
  const hasProAi = Boolean(
    targetMember && hasAiPlanGeneratorAccess(targetMember.subscription_tier)
  );
  const canPersistPlan = draftRoutines.length > 0 && Boolean(targetMember);

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-background">
      <StitchTopNav
        activePortal="trainer"
        tooltipTitle="Trainer Studio"
        tooltipDescription="Review member injuries & details, generate with Gemini AI or craft manually, and publish live plans."
      />

      <main className="flex-1 p-6 pb-24 max-w-7xl w-full mx-auto flex flex-col gap-5">
        {/* 1. Top Alert Strip */}
        {topAlert && !alertDismissed ? (
          <section
            aria-label="Recovery alert"
            className="animate-slide-down bg-terracotta-container border border-light-outline-variant border-l-4 border-l-terracotta-amber rounded-lg px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <span
                className="material-symbols-outlined text-[20px] text-on-terracotta-container shrink-0 mt-0.5"
                aria-hidden="true"
              >
                notifications_active
              </span>
              <div className="flex flex-col gap-1">
                <p className="font-body text-body-md text-on-terracotta-container">
                  <strong className="font-semibold">Medical / Readiness Alert:</strong>{" "}
                  {topAlert.member_name} ({topAlert.log_date}) · Sleep{" "}
                  {topAlert.sleep_score}/5 · Soreness {topAlert.soreness_score}/5
                  {topAlert.medical_condition ? ` · Condition: ${topAlert.medical_condition}` : ""}
                </p>
                {topAlert.issue_description ? (
                  <p className="font-body text-label-md text-on-terracotta-container italic">
                    Member note: &ldquo;{topAlert.issue_description}&rdquo;
                  </p>
                ) : null}
                <p className="font-body text-label-md text-on-terracotta-container">
                  {topAlert.ai_adjustment_note}
                  {topAlert.avoid_workouts?.length
                    ? ` · Flagged ${topAlert.avoid_workouts.length} exercises to avoid.`
                    : ""}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => setSelectedMemberId(topAlert.member_id)}
                className="px-3 py-1.5 rounded bg-sage-green text-light-on-primary font-label text-label-sm font-semibold hover:bg-sage-green-hover"
              >
                Open Client Plan →
              </button>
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
            </div>
          </section>
        ) : null}

        {/* 2 & 3. Split Columns: Left 30% Assigned Clients | Right 70% AI + Manual Plan Builder */}
        <div className="grid grid-cols-1 lg:grid-cols-[30fr_70fr] gap-6 items-start">
          {/* Left Sidebar (30%): Studio Clients */}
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
                  client.injuries!.trim().toLowerCase() !== "none";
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
                    <div className="flex items-center justify-between gap-2 mt-2 flex-wrap">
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
                    {client.health_notes ? (
                      <p className="mt-1.5 font-body text-label-sm text-light-on-surface-variant line-clamp-2">
                        &ldquo;{client.health_notes}&rdquo;
                      </p>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Panel (70%): Client Intake + Adaptive Plan Builder */}
          <section className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-5">
            {/* Builder Header + Action Buttons */}
            <div className="flex flex-col gap-4 pb-4 border-b border-light-outline-variant">
              <div className="flex flex-col gap-3">
                <div className="min-w-0">
                  <p className="font-label text-label-md text-light-on-surface-variant">
                    {targetMember
                      ? `${targetMember.full_name} · Injuries: ${injuriesInput || "None"}`
                      : "Select a client"}
                    {stats ? ` · ${stats.adherence_percentage}% adherence` : ""}
                  </p>
                  <div className="flex items-center gap-2.5 flex-wrap mt-1">
                    <input
                      type="text"
                      aria-label="Workout Plan Title"
                      disabled={isClientPlanLoading}
                      value={isClientPlanLoading ? "Loading client plan..." : draftTitle}
                      onChange={(e) => {
                        markDirty();
                        setDraftTitle(e.target.value);
                      }}
                      className="font-headline text-headline-lg text-light-on-surface bg-transparent border-0 border-b border-transparent hover:border-light-outline-variant focus:border-sage-green focus:ring-0 px-0 py-0.5 flex-1 min-w-[260px] disabled:opacity-60"
                    />
                    {hasDirtyEdits || hasUnsavedLocalDraft ? (
                      <span className="px-2.5 py-0.5 rounded-full text-label-sm font-semibold uppercase bg-amber-container text-on-amber-container">
                        Unsaved Changes · Click Publish
                      </span>
                    ) : activePlan ? (
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-label-sm font-semibold uppercase ${
                          activePlan.status === "published"
                            ? "bg-light-primary-container text-sage-green border border-sage-green/40"
                            : "bg-amber-container text-on-amber-container"
                        }`}
                      >
                        {activePlan.status === "published"
                          ? "Published · Live"
                          : "Draft · Review & Publish"}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={generatingAi || mutating || !targetMember || !hasProAi}
                    onClick={() => void handleGenerateAiPlan()}
                    title={
                      targetMember && !hasProAi
                        ? "Requires member to hold Pro Complete AI (₹2,000/mo) subscription"
                        : "Generate injury-safe split with Gemini AI"
                    }
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-light-primary-container text-light-on-primary-container border border-sage-green shadow-sm transition-transform duration-state-change hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {targetMember && !hasProAi ? "lock" : "auto_awesome"}
                    </span>
                    <span className="font-label text-label-lg">
                      {generatingAi ? "Generating..." : "✨ Generate AI Plan"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={mutating || generatingAi || !targetMember}
                    onClick={handleCreateManualStarter}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-light-surface text-light-on-surface border border-light-outline-variant shadow-sm hover:bg-light-surface-container-low disabled:opacity-50 font-label text-label-md"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      edit_calendar
                    </span>
                    <span>{draftRoutines.length > 0 ? "Reset Manual Template" : "+ Create Manual Plan"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={mutating || !canPersistPlan}
                    onClick={() => void handleSaveOrPublish("draft")}
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded bg-light-surface text-light-on-surface border border-light-outline-variant shadow-sm hover:bg-light-surface-container-low disabled:opacity-50"
                  >
                    <span className="font-label text-label-lg">Save Draft</span>
                  </button>

                  <button
                    type="button"
                    disabled={mutating || !canPersistPlan}
                    onClick={() => void handleSaveOrPublish("published")}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-sage-green text-light-on-primary shadow-sm hover:bg-sage-green-hover disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      publish
                    </span>
                    <span className="font-label text-label-lg">
                      {mutating ? "Saving..." : "Publish Plan to Member"}
                    </span>
                  </button>
                </div>

                {error ? (
                  <div
                    role="alert"
                    className="p-3 rounded bg-terracotta-container border border-terracotta-amber text-on-terracotta-container font-body text-body-md"
                  >
                    {error}
                  </div>
                ) : null}

                {publishToast ? (
                  <div
                    role="status"
                    className="p-3 rounded bg-light-primary-container border border-sage-green/50 text-light-on-primary-container font-body text-body-md flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px] text-sage-green shrink-0" aria-hidden="true">
                      notifications_active
                    </span>
                    <span>{publishToast}</span>
                  </div>
                ) : null}
              </div>

              {/* Client Intake & AI Guardrail Parameter Box */}
              {targetMember ? (
                <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] text-sage-green" aria-hidden="true">
                        medical_information
                      </span>
                      <span className="font-label text-label-md text-light-on-surface font-semibold">
                        Member Intake Details &amp; AI Guardrail Parameters
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {targetMember.intake_updated_at ? (
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Updated {new Date(targetMember.intake_updated_at).toLocaleDateString()}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => void handleSaveClientIntakeUpdates()}
                        className="px-2.5 py-1 rounded bg-light-surface border border-light-outline-variant font-label text-label-sm font-semibold text-sage-green hover:bg-light-primary-container"
                      >
                        Save Intake Notes
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-label-md">
                    <label className="flex flex-col gap-1">
                      <span className="text-light-on-surface-variant">Goal</span>
                      <input
                        type="text"
                        value={goalInput}
                        onChange={(e) => setGoalInput(e.target.value)}
                        className="rounded border-light-outline-variant text-label-md py-1 px-2 text-light-on-surface focus:border-sage-green focus:ring-sage-green"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-light-on-surface-variant">
                        Reported Injuries (Excluded by AI)
                      </span>
                      <input
                        type="text"
                        value={injuriesInput}
                        onChange={(e) => setInjuriesInput(e.target.value)}
                        className="rounded border-light-outline-variant text-label-md py-1 px-2 text-light-on-surface focus:border-sage-green focus:ring-sage-green"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-light-on-surface-variant">Level</span>
                      <select
                        value={fitnessLevel}
                        onChange={(e) =>
                          setFitnessLevel(e.target.value as FitnessLevel)
                        }
                        className="rounded border-light-outline-variant text-label-md py-1 px-2 text-light-on-surface focus:border-sage-green focus:ring-sage-green"
                      >
                        <option value="Beginner">Beginner</option>
                        <option value="Intermediate">Intermediate</option>
                        <option value="Advanced">Advanced</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-light-on-surface-variant">Days/Week</span>
                      <input
                        type="number"
                        min={1}
                        max={7}
                        value={daysPerWeek}
                        onChange={(e) => setDaysPerWeek(Number(e.target.value))}
                        className="rounded border-light-outline-variant text-label-md py-1 px-2 text-light-on-surface focus:border-sage-green focus:ring-sage-green"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1 text-label-md">
                    <span className="text-light-on-surface-variant">
                      Member Health Notes &amp; Pain Triggers
                    </span>
                    <input
                      type="text"
                      value={healthNotesInput}
                      onChange={(e) => setHealthNotesInput(e.target.value)}
                      placeholder="Specific restrictions or equipment preferences entered by member..."
                      className="rounded border-light-outline-variant text-label-md py-1.5 px-2.5 text-light-on-surface focus:border-sage-green focus:ring-sage-green"
                    />
                  </label>
                </div>
              ) : null}

              {targetMember && !hasProAi ? (
                <div className="p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface-variant flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-terracotta-amber shrink-0" aria-hidden="true">
                    lock
                  </span>
                  <span>
                    <strong className="text-light-on-surface">{targetMember.full_name}</strong> is on{" "}
                    <strong className="text-light-on-surface">
                      {getTierLabel(targetMember.subscription_tier)}
                    </strong>
                    . Automated Gemini AI plan generation requires{" "}
                    <strong className="text-sage-green">Pro Complete AI (₹2,000/mo)</strong>, or you can craft &amp; publish a personalized injury-safe routine using{" "}
                    <strong className="text-light-on-surface">+ Create Manual Plan</strong> above.
                  </span>
                </div>
              ) : null}
            </div>

            {/* Day Tabs + Add Day */}
            {draftRoutines.length > 0 ? (
              <div className="flex items-center justify-between gap-3 border-b border-light-outline-variant pb-1 overflow-x-auto">
                <div className="relative flex-1 overflow-x-auto">
                  <div
                    role="tablist"
                    aria-label="Training days"
                    className="relative inline-flex items-center gap-2"
                  >
                    {draftRoutines.map((r, idx) => {
                      const active = idx === selectedDayIdx;
                      return (
                        <button
                          key={`${r.day}-${idx}`}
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
                <button
                  type="button"
                  onClick={handleAddDay}
                  className="px-2.5 py-1 rounded border border-light-outline-variant font-label text-label-sm text-sage-green hover:bg-light-primary-container shrink-0"
                >
                  + Add Day
                </button>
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
                    {targetMember?.full_name} (avoiding {injuriesInput})...
                  </span>
                </div>
                <div className="h-24 rounded-lg bg-light-surface-container-low border border-light-outline-variant animate-pulse" />
                <div className="h-24 rounded-lg bg-light-surface-container-low border border-light-outline-variant animate-pulse" />
                <div className="h-24 rounded-lg bg-light-surface-container-low border border-light-outline-variant animate-pulse" />
              </div>
            ) : currentDayRoutine ? (
              <div className="flex flex-col gap-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="flex items-center gap-2 flex-1 min-w-[220px]">
                    <span className="font-label text-label-md text-light-on-surface-variant">
                      Day Focus:
                    </span>
                    <input
                      type="text"
                      value={currentDayRoutine.focus}
                      onChange={(e) => updateDayFocus(e.target.value)}
                      className="flex-1 rounded border-light-outline-variant font-title text-title-md text-light-on-surface py-1 px-2 focus:border-sage-green focus:ring-sage-green"
                    />
                  </label>
                  <div className="flex items-center gap-2">
                    {currentDayRoutine.is_recovery_adjusted ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-terracotta-container text-on-terracotta-container font-label text-label-md">
                        Recovery Auto-Adjusted
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleAddExercise}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-light-primary-container text-sage-green border border-sage-green/40 font-label text-label-md font-semibold hover:bg-sage-green hover:text-light-on-primary transition-colors"
                    >
                      + Add Exercise
                    </button>
                  </div>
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
                      className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 hover:shadow-md transition-shadow duration-state-change flex flex-col gap-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <input
                              type="text"
                              aria-label="Exercise name"
                              value={ex.name}
                              onChange={(e) =>
                                updateExerciseField(ex.id, { name: e.target.value })
                              }
                              className="font-title text-title-md text-light-on-surface bg-light-surface rounded border-light-outline-variant py-1 px-2 flex-1 min-w-[200px] focus:border-sage-green focus:ring-sage-green"
                            />
                            {currentDayRoutine.is_recovery_adjusted ? (
                              <span className="px-2 py-0.5 rounded-full bg-terracotta-container text-on-terracotta-container font-label text-label-md">
                                Auto-swapped
                              </span>
                            ) : null}
                          </div>
                          <input
                            type="text"
                            aria-label="Exercise form cue"
                            value={ex.form_cue}
                            onChange={(e) =>
                              updateExerciseField(ex.id, { form_cue: e.target.value })
                            }
                            placeholder="Coach safety & form cue..."
                            className="font-body text-body-md italic text-light-on-surface-variant bg-light-surface rounded border-light-outline-variant py-1 px-2 w-full focus:border-sage-green focus:ring-sage-green"
                          />
                        </div>

                        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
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

                          {/* Reps Stepper or Text Input */}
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
                            <input
                              type="text"
                              aria-label="Reps"
                              value={ex.reps}
                              onChange={(e) =>
                                updateExerciseField(ex.id, { reps: e.target.value })
                              }
                              className="w-28 bg-light-surface border border-light-outline-variant rounded px-2.5 py-1 font-label text-label-md text-light-on-surface focus:border-sage-green focus:ring-sage-green"
                            />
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

                          {currentDayRoutine.exercises.length > 1 ? (
                            <button
                              type="button"
                              aria-label={`Remove ${ex.name}`}
                              onClick={() => removeExercise(ex.id)}
                              className="w-8 h-8 rounded bg-light-surface border border-light-outline-variant text-light-on-surface-variant hover:text-on-terracotta-container hover:bg-terracotta-container flex items-center justify-center"
                            >
                              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                                delete
                              </span>
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 text-center rounded-lg border border-dashed border-light-outline-variant flex flex-col items-center gap-3 text-light-on-surface-variant font-body text-body-md">
                <p>
                  No workout plan assigned to {targetMember?.full_name ?? "this member"} yet.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {hasProAi ? (
                    <button
                      type="button"
                      disabled={generatingAi || mutating || !targetMember}
                      onClick={() => void handleGenerateAiPlan()}
                      className="px-4 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-md font-semibold hover:bg-sage-green-hover"
                    >
                      ✨ Generate AI Plan Around &ldquo;{injuriesInput}&rdquo;
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={mutating || !targetMember}
                    onClick={handleCreateManualStarter}
                    className="px-4 py-2 rounded bg-light-surface border border-sage-green text-sage-green font-label text-label-md font-semibold hover:bg-light-primary-container"
                  >
                    + Create Injury-Safe Manual Plan
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Selected Client Contraindications & Diet Alignment */}
        {targetMember ? (
          <div className="flex flex-col gap-5">
            <AvoidWorkoutsAndTipsPanel
              avoidWorkouts={latestAvoidWorkouts}
              recoveryTips={latestRecoveryTips}
              conditionLabel={latestConditionNote}
              title={`Workouts ${targetMember.full_name} Must Avoid (With Pictures) & Safety Tips`}
            />
            <DietPlanSection
              dietPlan={dietPlan}
              hasAiAccess={true}
              isTrainerView={true}
              mutating={mutating}
              medicalCondition={injuriesInput}
              issueDescription={healthNotesInput}
              fitnessGoal={goalInput}
              onGenerateDiet={generateDiet}
            />
          </div>
        ) : null}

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
