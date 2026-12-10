"use client";

import React from "react";
import { resolveAvoidVisual } from "@/lib/avoidVisuals";
import type { AvoidedWorkoutItem } from "@/types/fitsync";

interface AvoidWorkoutsAndTipsPanelProps {
  avoidWorkouts: AvoidedWorkoutItem[];
  recoveryTips: string[];
  conditionLabel?: string | null;
  title?: string;
}

export function AvoidWorkoutsAndTipsPanel({
  avoidWorkouts,
  recoveryTips,
  conditionLabel,
  title = "AI Contraindications & Safety Guidance",
}: AvoidWorkoutsAndTipsPanelProps) {
  if (avoidWorkouts.length === 0 && recoveryTips.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Workouts to avoid and recovery tips"
      className="bg-light-surface border border-terracotta-amber/60 rounded-lg p-5 shadow-sm flex flex-col gap-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-terracotta-container text-on-terracotta-container shrink-0"
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-[20px]">
              health_and_safety
            </span>
          </span>
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {title}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {conditionLabel
                ? `Tailored around: ${conditionLabel}`
                : "Condition-specific movements to avoid and clinical safety tips."}
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-terracotta-container text-on-terracotta-container font-label text-label-sm font-semibold self-start sm:self-center">
          Trainer Notified · Strict Guardrails
        </span>
      </div>

      {/* Workouts to Avoid WITH Pictures */}
      {avoidWorkouts.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 className="font-title text-title-md text-on-terracotta-container flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              do_not_disturb_on
            </span>
            <span>Workouts Strictly to Avoid (Visual Guide)</span>
          </h3>
          <div
            className={`grid gap-4 ${
              avoidWorkouts.length <= 1
                ? "grid-cols-1"
                : avoidWorkouts.length === 2
                  ? "grid-cols-1 sm:grid-cols-2"
                  : avoidWorkouts.length === 3
                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
            }`}
          >
            {avoidWorkouts.map((item, idx) => {
              const visual = resolveAvoidVisual(item.picture_key);
              return (
                <article
                  key={`${item.name}-${idx}`}
                  className="rounded-lg border border-terracotta-amber/50 bg-[#FFF9F6] overflow-hidden flex flex-col shadow-sm"
                >
                  <div className="relative bg-terracotta-container/40 border-b border-terracotta-amber/30 p-2 flex items-center justify-center">
                    <img
                      src={visual.src}
                      alt={`${item.name} — ${visual.caption}`}
                      className="w-full h-32 object-contain rounded"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#B91C1C] text-white font-label text-label-sm font-semibold">
                      AVOID
                    </span>
                  </div>
                  <div className="p-3.5 flex flex-col gap-1.5 flex-1">
                    <h4 className="font-title text-title-md text-light-on-surface">
                      {item.name}
                    </h4>
                    <span className="inline-block self-start px-2 py-0.5 rounded-full bg-terracotta-container text-on-terracotta-container font-label text-label-sm font-medium">
                      Risk Area: {item.body_part}
                    </span>
                    <p className="font-body text-label-md text-light-on-surface-variant mt-1">
                      {item.reason}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Clinical & Self-Care Tips */}
      {recoveryTips.length > 0 ? (
        <div className="bg-light-primary-container/60 border border-sage-green/40 rounded-lg p-4 flex flex-col gap-2.5">
          <h3 className="font-title text-title-md text-light-on-primary-container flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[18px] text-sage-green" aria-hidden="true">
              tips_and_updates
            </span>
            <span>Safety, Posture &amp; Healing Tips for You</span>
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {recoveryTips.map((tip, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 bg-light-surface rounded-md p-3 border border-light-outline-variant font-body text-body-md text-light-on-surface"
              >
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-sage-green text-light-on-primary font-label text-label-sm font-bold shrink-0 mt-0.5 tabular-nums">
                  {idx + 1}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
