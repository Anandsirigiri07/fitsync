"use client";

import React, { useState } from "react";
import Link from "next/link";
import type {
  DietPlan,
  DietPreference,
  GenerateDietPlanInput,
} from "@/types/fitsync";

interface DietPlanSectionProps {
  dietPlan: DietPlan | null;
  hasAiAccess: boolean;
  mutating: boolean;
  medicalCondition?: string | null;
  issueDescription?: string | null;
  fitnessGoal?: string | null;
  isTrainerView?: boolean;
  onGenerateDiet: (
    input: Omit<GenerateDietPlanInput, "memberId">
  ) => Promise<DietPlan>;
}

const DIET_PREFERENCES: DietPreference[] = [
  "Balanced High-Protein",
  "Vegetarian",
  "Eggetarian",
  "Non-Vegetarian",
  "Vegan",
];

export function DietPlanSection({
  dietPlan,
  hasAiAccess,
  mutating,
  medicalCondition,
  issueDescription,
  fitnessGoal,
  isTrainerView = false,
  onGenerateDiet,
}: DietPlanSectionProps) {
  const [preference, setPreference] = useState<string>(
    dietPlan?.diet_preference || "Balanced High-Protein"
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGenerate = async () => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const updated = await onGenerateDiet({
        dietPreference: preference,
        medicalCondition: medicalCondition || undefined,
        issueDescription: issueDescription || undefined,
        fitnessGoal: fitnessGoal || undefined,
      });
      setStatusMsg(
        `AI diet plan tailored for "${updated.medical_condition || "your goal"}" (${updated.diet_preference} · ${updated.daily_calories} kcal).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to generate diet plan."
      );
    }
  };

  return (
    <section
      aria-label="Nutrition and Recovery Diet Plan"
      className="bg-light-surface border border-light-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-5"
    >
      {/* Header + Preference / AI Generate Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-light-outline-variant">
        <div className="flex items-center gap-3">
          <span
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary-container text-sage-green shrink-0"
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-[22px]">
              restaurant
            </span>
          </span>
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Nutrition &amp; Healing Diet Plan
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Condition-aware daily meals &amp; macros calibrated for injury healing and training recovery.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Dietary preference"
            value={preference}
            onChange={(e) => setPreference(e.target.value)}
            className="rounded border-light-outline-variant font-label text-label-md text-light-on-surface py-1.5 px-3 focus:border-sage-green focus:ring-sage-green"
          >
            {DIET_PREFERENCES.map((pref) => (
              <option key={pref} value={pref}>
                {pref}
              </option>
            ))}
          </select>

          {hasAiAccess || isTrainerView ? (
            <button
              type="button"
              disabled={mutating}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-sage-green text-light-on-primary font-label text-label-md font-semibold shadow-sm hover:bg-sage-green-hover disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                auto_awesome
              </span>
              <span>
                {mutating ? "Generating Diet..." : "✨ Adapt Diet with AI"}
              </span>
            </button>
          ) : (
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-surface-container border border-light-outline-variant text-light-on-surface font-label text-label-md font-semibold hover:border-sage-green"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                lock
              </span>
              <span>Upgrade (Plus/Pro) for AI Diet</span>
            </Link>
          )}
        </div>
      </div>

      {statusMsg ? (
        <div
          role="status"
          className="animate-slide-down p-3 rounded-lg bg-light-primary-container border border-sage-green text-light-on-primary-container font-body text-body-md"
        >
          {statusMsg}
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="p-3 rounded-lg bg-terracotta-container border border-terracotta-amber text-on-terracotta-container font-body text-body-md"
        >
          {errorMsg}
        </div>
      ) : null}

      {dietPlan ? (
        <>
          {/* Daily Macro & Hydration Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Daily Calories
              </p>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-0.5">
                {dietPlan.daily_calories} kcal
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-light-primary-container/50 border border-sage-green/30">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Protein
              </p>
              <p className="font-headline text-headline-md text-sage-green tabular-nums mt-0.5">
                {dietPlan.protein_g}g
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Carbs
              </p>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-0.5">
                {dietPlan.carbs_g}g
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Healthy Fats
              </p>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-0.5">
                {dietPlan.fats_g}g
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant col-span-2 sm:col-span-1">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Hydration Target
              </p>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-0.5">
                {dietPlan.hydration_liters} L / day
              </p>
            </div>
          </div>

          {dietPlan.condition_focus_note ? (
            <div className="p-3.5 rounded-lg bg-light-primary-container border border-sage-green/40 font-body text-body-md text-light-on-primary-container flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[18px] text-sage-green shrink-0 mt-0.5" aria-hidden="true">
                nutrition
              </span>
              <span>
                <strong>Condition Nutrition Focus ({dietPlan.medical_condition || "Active Recovery"}):</strong>{" "}
                {dietPlan.condition_focus_note}
              </span>
            </div>
          ) : null}

          {/* Meals Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dietPlan.meals.map((meal, idx) => (
              <article
                key={`${meal.meal_time}-${idx}`}
                className="p-4 rounded-lg border border-light-outline-variant bg-light-surface-container-low flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-label text-label-sm uppercase tracking-wider text-sage-green font-semibold">
                      {meal.meal_time}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-light-surface border border-light-outline-variant font-label text-label-sm tabular-nums text-light-on-surface">
                      {meal.calories} kcal · {meal.protein_g}g P
                    </span>
                  </div>
                  <h3 className="font-title text-title-md text-light-on-surface">
                    {meal.title}
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                    {meal.items}
                  </p>
                </div>
                <p className="pt-2 border-t border-light-outline-variant font-label text-label-sm text-sage-green">
                  ✓ Benefit: {meal.healing_benefit}
                </p>
              </article>
            ))}
          </div>

          {/* Prioritize vs Avoid Foods */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-light-primary-container/40 border border-sage-green/30 flex flex-col gap-2">
              <h3 className="font-title text-title-md text-light-on-primary-container">
                Key Healing Foods to Prioritize
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {dietPlan.foods_to_include.map((f) => (
                  <span
                    key={f}
                    className="px-2.5 py-1 rounded-full bg-light-surface border border-sage-green/40 font-label text-label-sm text-light-on-surface"
                  >
                    + {f}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-lg bg-terracotta-container/40 border border-terracotta-amber/40 flex flex-col gap-2">
              <h3 className="font-title text-title-md text-on-terracotta-container">
                Inflammatory Foods to Limit
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {dietPlan.foods_to_avoid.map((f) => (
                  <span
                    key={f}
                    className="px-2.5 py-1 rounded-full bg-light-surface border border-terracotta-amber/40 font-label text-label-sm text-on-terracotta-container"
                  >
                    − {f}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="p-6 text-center rounded-lg border border-dashed border-light-outline-variant text-light-on-surface-variant font-body text-body-md">
          Select your dietary preference above and click <strong>✨ Adapt Diet with AI</strong> to build a recovery meal plan.
        </div>
      )}
    </section>
  );
}
