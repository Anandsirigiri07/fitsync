"use client";

import React, { useState } from "react";
import {
  useAuth,
  useMembers,
  useSchedules,
  useTrainers,
  useWorkoutPlan,
} from "@/hooks";

export function TrainerPortalView() {
  const { user, signOut } = useAuth();
  const { members } = useMembers();
  const { alerts } = useTrainers();
  const { schedules } = useSchedules({
    trainerId: user?.id,
    includeBookings: true,
  });

  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const targetMember =
    members.find((m) => m.id === selectedMemberId) ?? members[0];

  const {
    activePlan,
    stats,
    mutating,
    error,
    generatePlan,
    publishPlan,
  } = useWorkoutPlan(targetMember?.id);

  const [daysPerWeek, setDaysPerWeek] = useState(3);
  const [fitnessLevel, setFitnessLevel] = useState("Intermediate");

  const handleGenerate = async () => {
    if (!targetMember || !user?.id) return;
    await generatePlan({
      memberId: targetMember.id,
      trainerId: user.id,
      fitnessGoal: targetMember.fitness_goal || "General Fitness",
      injuries: targetMember.injuries || "None",
      fitnessLevel,
      daysPerWeek: Number(daysPerWeek),
    });
  };

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "system-ui, sans-serif" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0 }}>Trainer Co-Pilot Studio (/trainer)</h1>
          <p style={{ margin: "4px 0 0", color: "#4B5563" }}>
            Signed in as <strong>{user?.name}</strong> ({user?.email}) — Role:{" "}
            <code>{user?.role}</code>
          </p>
        </div>
        <button type="button" onClick={() => void signOut("/login")}>
          Sign Out
        </button>
      </header>

      <fieldset style={{ marginBottom: 16 }}>
        <legend>Needs Attention / Plan Auto-Adjusted Alerts ({alerts.length})</legend>
        <ul>
          {alerts.map((a) => (
            <li key={a.log_id}>
              <strong>{a.member_name}</strong> [{a.log_date}] (Sleep {a.sleep_score}/5,
              Soreness {a.soreness_score}/5): {a.ai_adjustment_note}
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset style={{ marginBottom: 16 }}>
        <legend>Gemini 3.5 Flash-Lite Adaptive Workout Generator</legend>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <select
            value={targetMember?.id ?? ""}
            onChange={(e) => setSelectedMemberId(e.target.value)}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name} (Injuries: {m.injuries})
              </option>
            ))}
          </select>
          <select
            value={fitnessLevel}
            onChange={(e) => setFitnessLevel(e.target.value)}
          >
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
          <input
            type="number"
            min={1}
            max={7}
            value={daysPerWeek}
            onChange={(e) => setDaysPerWeek(Number(e.target.value))}
            style={{ width: 60 }}
          />
          <button
            type="button"
            disabled={mutating || !targetMember}
            onClick={() => void handleGenerate()}
          >
            {mutating ? "Generating..." : "Generate Injury-Safe AI Plan"}
          </button>
          {activePlan?.status === "draft" ? (
            <button
              type="button"
              disabled={mutating}
              onClick={() => void publishPlan(activePlan.id)}
            >
              Publish Draft Plan
            </button>
          ) : null}
        </div>
        {error ? <p style={{ color: "crimson" }}>{error}</p> : null}
        {activePlan ? (
          <div style={{ marginTop: 12 }}>
            <strong>
              {activePlan.plan_title} [{activePlan.status}]
            </strong>{" "}
            {stats ? `— Adherence: ${stats.adherence_percentage}%` : ""}
            <ul>
              {activePlan.routines.map((r) => (
                <li key={r.day}>
                  <strong>{r.day}</strong>: {r.focus}{" "}
                  {r.is_recovery_adjusted ? "[RECOVERY ADJUSTED]" : ""} (
                  {r.exercises.length} exercises)
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </fieldset>

      <fieldset>
        <legend>My Coaching Schedule ({schedules.length})</legend>
        <ul>
          {schedules.map((s) => (
            <li key={s.id}>
              <strong>{s.title}</strong> ({s.category} · {s.zone}) — {s.booked_count}/
              {s.max_capacity} booked ({s.waitlisted_count} waitlisted)
            </li>
          ))}
        </ul>
      </fieldset>
    </main>
  );
}
