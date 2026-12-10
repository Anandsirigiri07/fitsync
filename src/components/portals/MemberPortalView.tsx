"use client";

import React, { useState } from "react";
import { useAuth, useSchedules, useWorkoutPlan } from "@/hooks";

export function MemberPortalView() {
  const { user, signOut } = useAuth();
  const {
    activePlan,
    stats,
    mutating: planMutating,
    error: planError,
    alertBanner,
    rebalance,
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

  const [sleepScore, setSleepScore] = useState(2);
  const [sorenessScore, setSorenessScore] = useState(4);

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "system-ui, sans-serif" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0 }}>Member Portal (/member)</h1>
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
        <legend>Pre-Workout Readiness Check-In (Fatigue Auto-Rebalancer)</legend>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <label>
            Sleep (1-5):{" "}
            <input
              type="number"
              min={1}
              max={5}
              value={sleepScore}
              onChange={(e) => setSleepScore(Number(e.target.value))}
              style={{ width: 55 }}
            />
          </label>
          <label>
            Soreness (1-5):{" "}
            <input
              type="number"
              min={1}
              max={5}
              value={sorenessScore}
              onChange={(e) => setSorenessScore(Number(e.target.value))}
              style={{ width: 55 }}
            />
          </label>
          <button
            type="button"
            disabled={planMutating || !user?.id}
            onClick={() =>
              void rebalance({
                memberId: user?.id,
                sleepScore: Number(sleepScore),
                sorenessScore: Number(sorenessScore),
              })
            }
          >
            {planMutating ? "Analyzing..." : "Submit Readiness Check-In"}
          </button>
        </div>
        {alertBanner ? (
          <p style={{ padding: 10, backgroundColor: "#FEF3C7", borderRadius: 8 }}>
            <strong>AI Coach Update:</strong> {alertBanner}
          </p>
        ) : null}
        {planError ? <p style={{ color: "crimson" }}>{planError}</p> : null}
      </fieldset>

      <fieldset style={{ marginBottom: 16 }}>
        <legend>My Adaptive Workout Plan</legend>
        {stats ? (
          <p>
            Weekly Adherence: <strong>{stats.adherence_percentage}%</strong> (
            {stats.completed_exercises}/{stats.total_exercises} exercises)
          </p>
        ) : null}
        {activePlan ? (
          <div>
            <h3>{activePlan.plan_title}</h3>
            {activePlan.routines.map((dayObj) => (
              <div key={dayObj.day} style={{ marginBottom: 12 }}>
                <strong>
                  {dayObj.day}: {dayObj.focus}
                </strong>{" "}
                {dayObj.is_recovery_adjusted ? "[RECOVERY ADJUSTED]" : ""}
                <ul>
                  {dayObj.exercises.map((ex) => (
                    <li key={ex.id}>
                      <label>
                        <input
                          type="checkbox"
                          checked={ex.completed}
                          onChange={() =>
                            void toggleExercise(
                              dayObj.day,
                              ex.id,
                              !ex.completed,
                              activePlan.id
                            )
                          }
                        />{" "}
                        {ex.name} — {ex.sets} x {ex.reps} (Rest {ex.rest_seconds}s) ·{" "}
                        <em>{ex.form_cue}</em>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p>No workout plan assigned yet. Ask your coach to generate one.</p>
        )}
      </fieldset>

      <fieldset>
        <legend>Upcoming Classes &amp; Sessions</legend>
        {schedError ? <p style={{ color: "crimson" }}>{schedError}</p> : null}
        {schedMessage ? <p style={{ color: "green" }}>{schedMessage}</p> : null}
        <ul>
          {schedules.map((s) => (
            <li key={s.id}>
              <strong>{s.title}</strong> ({s.category} · {s.zone}) with {s.trainer_name} —{" "}
              {s.booked_count}/{s.max_capacity} booked | Status:{" "}
              <strong>{s.my_booking_status ?? "not booked"}</strong>{" "}
              {!s.my_booking_id ? (
                <button
                  type="button"
                  disabled={schedMutating}
                  onClick={() => void bookSession(s.id)}
                >
                  {s.is_full ? "Join Waitlist" : "Book Spot"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={schedMutating}
                  onClick={() =>
                    void cancelBooking({ bookingId: s.my_booking_id! })
                  }
                >
                  Cancel
                </button>
              )}
            </li>
          ))}
        </ul>
      </fieldset>
    </main>
  );
}
