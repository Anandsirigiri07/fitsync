"use client";

import React, { useEffect, useState } from "react";
import type {
  FitnessLevel,
  MemberWithTrainer,
  TrainerWithStats,
  UpdateMemberInput,
} from "@/types/fitsync";

interface MemberIntakeCardProps {
  member: MemberWithTrainer | null;
  trainers: TrainerWithStats[];
  loading: boolean;
  saving: boolean;
  hasActivePlan: boolean;
  planLoading?: boolean;
  onSaveIntake: (input: UpdateMemberInput) => Promise<MemberWithTrainer>;
}

const GOAL_PRESETS = [
  "Post-Injury Rehab & Core Stability",
  "Fat Loss & Conditioning",
  "Muscle Gain & Strength",
  "Mobility & Joint Health",
];

const INJURY_PRESETS = [
  "None",
  "Lower back pain",
  "Left knee strain",
  "Right knee pain",
  "Shoulder / rotator cuff",
  "Neck stiffness",
  "Ankle sprain",
];

function toggleInjuryTag(current: string, tag: string): string {
  if (tag === "None") return "None";
  const parts = current
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && p.toLowerCase() !== "none");

  const existsIdx = parts.findIndex(
    (p) => p.toLowerCase() === tag.toLowerCase()
  );
  if (existsIdx >= 0) {
    parts.splice(existsIdx, 1);
  } else {
    parts.push(tag);
  }
  return parts.length > 0 ? parts.join(", ") : "None";
}

export function MemberIntakeCard({
  member,
  trainers,
  loading,
  saving,
  hasActivePlan,
  planLoading = false,
  onSaveIntake,
}: MemberIntakeCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [autoOpenedOnce, setAutoOpenedOnce] = useState(false);

  const [fullName, setFullName] = useState("");
  const [fitnessGoal, setFitnessGoal] = useState("General Fitness");
  const [injuries, setInjuries] = useState("None");
  const [experienceLevel, setExperienceLevel] =
    useState<FitnessLevel>("Intermediate");
  const [preferredDays, setPreferredDays] = useState<number>(3);
  const [healthNotes, setHealthNotes] = useState("");
  const [preferredTrainerId, setPreferredTrainerId] = useState("");

  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!member) return;
    setFullName(member.full_name || "");
    setFitnessGoal(member.fitness_goal || "General Fitness");
    setInjuries(member.injuries || "None");
    setExperienceLevel(member.experience_level ?? "Intermediate");
    setPreferredDays(member.preferred_days ?? 3);
    setHealthNotes(member.health_notes ?? "");
    setPreferredTrainerId(member.assigned_trainer_id ?? trainers[0]?.id ?? "");

    if (!autoOpenedOnce && !planLoading) {
      setAutoOpenedOnce(true);
      if (!hasActivePlan) {
        setExpanded(true);
      }
    }
  }, [member, trainers, hasActivePlan, planLoading, autoOpenedOnce]);

  if (loading && !member) {
    return (
      <section className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm animate-pulse h-24" />
    );
  }

  if (!member) return null;

  const hasInjury =
    Boolean(member.injuries) &&
    member.injuries!.trim().toLowerCase() !== "none";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSuccess(null);
    setSaveError(null);
    try {
      const updated = await onSaveIntake({
        id: member.id,
        full_name: fullName.trim() || member.full_name,
        fitness_goal: fitnessGoal.trim() || "General Fitness",
        injuries: injuries.trim() || "None",
        experience_level: experienceLevel,
        preferred_days: Number(preferredDays),
        health_notes: healthNotes.trim() || null,
        preferred_trainer_id: preferredTrainerId || undefined,
        notify_trainer: true,
      });
      setSaveSuccess(
        `Details saved! ${updated.assigned_trainer_name ?? "Your coach"} & Gemini AI can now see your goal (${updated.fitness_goal}) and injury profile (${updated.injuries}).`
      );
      setExpanded(false);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not save your profile details."
      );
    }
  };

  return (
    <section
      aria-label="My Fitness Profile and Injuries"
      className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
              My Fitness &amp; Injury Intake
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm font-semibold ${
                hasInjury
                  ? "bg-terracotta-container text-on-terracotta-container"
                  : "bg-light-primary-container text-light-on-primary-container"
              }`}
            >
              {hasInjury ? `Injury: ${member.injuries}` : "No Injuries Reported"}
            </span>
            {member.assigned_trainer_name ? (
              <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container text-light-on-surface font-label text-label-sm">
                Coach: {member.assigned_trainer_name}
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-container text-on-amber-container font-label text-label-sm">
                Coach Pending Assignment
              </span>
            )}
          </div>

          <p className="font-body text-body-md text-light-on-surface">
            <strong>Goal:</strong> {member.fitness_goal || "General Fitness"} ·{" "}
            <strong>Level:</strong> {member.experience_level ?? "Intermediate"} ·{" "}
            <strong>Schedule:</strong> {member.preferred_days ?? 3} days/week
            {member.health_notes ? ` · Notes: "${member.health_notes}"` : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSaveSuccess(null);
            setExpanded((prev) => !prev);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-light-primary-container text-light-on-primary-container border border-sage-green font-label text-label-md font-semibold hover:bg-sage-green hover:text-light-on-primary transition-colors shrink-0 self-start sm:self-center"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {expanded ? "expand_less" : "edit_note"}
          </span>
          <span>{expanded ? "Hide Details Form" : "Enter / Update Injuries & Goal"}</span>
        </button>
      </div>

      {saveSuccess ? (
        <div
          role="status"
          className="animate-slide-down p-3.5 rounded-lg bg-light-primary-container border border-sage-green text-light-on-primary-container font-body text-body-md flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span>{saveSuccess}</span>
        </div>
      ) : null}

      {expanded ? (
        <form
          onSubmit={handleSubmit}
          className="pt-4 border-t border-light-outline-variant flex flex-col gap-4"
        >
          {saveError ? (
            <div
              role="alert"
              className="p-3 rounded bg-terracotta-container text-on-terracotta-container font-body text-body-md"
            >
              {saveError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface font-semibold">
                Full Name
              </span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface font-semibold">
                Assigned Coach / Trainer
              </span>
              <select
                value={preferredTrainerId}
                onChange={(e) => setPreferredTrainerId(e.target.value)}
                className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
              >
                <option value="">Auto-assign best coach</option>
                {trainers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name} ({t.specialty || "General Coaching"})
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Primary Fitness Goal */}
          <div className="flex flex-col gap-1.5">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface font-semibold">
                Primary Fitness Goal
              </span>
              <input
                type="text"
                required
                value={fitnessGoal}
                onChange={(e) => setFitnessGoal(e.target.value)}
                placeholder="e.g. Post-Injury Rehab, Fat Loss, Muscle Gain..."
                className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {GOAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFitnessGoal(preset)}
                  className={`px-2.5 py-1 rounded-full font-label text-label-sm border transition-colors ${
                    fitnessGoal === preset
                      ? "bg-sage-green text-light-on-primary border-sage-green"
                      : "bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:border-sage-green"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Injuries / Pain Areas */}
          <div className="flex flex-col gap-1.5">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface font-semibold">
                Injuries, Pain Areas, or Contraindications
              </span>
              <input
                type="text"
                required
                value={injuries}
                onChange={(e) => setInjuries(e.target.value)}
                placeholder="None, Lower back pain, Left knee strain, Shoulder pain..."
                className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {INJURY_PRESETS.map((tag) => {
                const selected =
                  tag === "None"
                    ? injuries.trim().toLowerCase() === "none"
                    : injuries.toLowerCase().includes(tag.toLowerCase());
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setInjuries((prev) => toggleInjuryTag(prev, tag))}
                    className={`px-2.5 py-1 rounded-full font-label text-label-sm border transition-colors ${
                      selected
                        ? tag === "None"
                          ? "bg-sage-green text-light-on-primary border-sage-green"
                          : "bg-terracotta-amber text-on-warning border-terracotta-amber"
                        : "bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:border-terracotta-amber"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Level + Days/Week */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface font-semibold">
                Experience Level
              </span>
              <select
                value={experienceLevel}
                onChange={(e) =>
                  setExperienceLevel(e.target.value as FitnessLevel)
                }
                className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface font-semibold">
                Preferred Workout Days / Week
              </span>
              <input
                type="number"
                min={1}
                max={7}
                value={preferredDays}
                onChange={(e) => setPreferredDays(Number(e.target.value))}
                className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface font-semibold">
              Specific Movements to Avoid &amp; Medical / Equipment Notes
            </span>
            <textarea
              rows={2}
              value={healthNotes}
              onChange={(e) => setHealthNotes(e.target.value)}
              placeholder="e.g. Avoid deep lunges and jumping; knee clicks when flexing past 90 degrees; dumbbells + resistance bands available."
              className="rounded border-light-outline-variant font-body text-body-md focus:border-sage-green focus:ring-sage-green"
            />
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="px-4 py-2 rounded border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-lg font-semibold shadow-sm hover:bg-sage-green-hover disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                send
              </span>
              <span>{saving ? "Saving Details..." : "Save Details & Send to Coach"}</span>
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
