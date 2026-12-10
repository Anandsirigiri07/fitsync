"use client";

import React, { useEffect, useState } from "react";
import {
  useDemoRole,
  useMembers,
  useSchedules,
  useTrainers,
  useWorkoutPlan,
} from "@/hooks";
import type { ScheduleCategory, UserRole } from "@/types/fitsync";

interface HealthState {
  status: string;
  databaseConfigured: boolean;
  databaseConnected: boolean;
  databaseError: string | null;
  geminiConfigured: boolean;
}

export function WireframeVerifier() {
  const {
    activeProfile,
    activeRole,
    profiles,
    loading: roleLoading,
    error: roleError,
    switchRole,
    switchProfile,
  } = useDemoRole();

  const { members, refetch: refetchMembers, assignMemberTrainer } = useMembers();
  const { trainers, alerts, refetch: refetchTrainers } = useTrainers();

  const selectedMemberId =
    activeProfile?.role === "member"
      ? activeProfile.id
      : members[0]?.id;

  const {
    schedules,
    error: scheduleError,
    lastMessage: scheduleMessage,
    createSchedule,
    bookSession,
    cancelBooking,
  } = useSchedules({
    memberId: selectedMemberId,
    includeBookings: true,
  });

  const {
    activePlan,
    stats,
    mutating: planMutating,
    error: planError,
    alertBanner,
    generatePlan,
    rebalance,
    toggleExercise,
    publishPlan,
  } = useWorkoutPlan(selectedMemberId);

  const [health, setHealth] = useState<HealthState | null>(null);
  const [actionLog, setActionLog] = useState<string>("");

  // Minimal wireframe form states
  const [schedTitle, setSchedTitle] = useState("Evening Mobility Flow");
  const [schedCategory, setSchedCategory] =
    useState<ScheduleCategory>("Group Class");
  const [schedZone, setSchedZone] = useState("Studio A");
  const [schedCapacity, setSchedCapacity] = useState(5);
  const [schedTrainerId, setSchedTrainerId] = useState("");
  const [schedStart, setSchedStart] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    d.setMinutes(0, 0, 0);
    return d.toISOString().slice(0, 16);
  });

  const [sleepScore, setSleepScore] = useState(2);
  const [sorenessScore, setSorenessScore] = useState(4);
  const [daysPerWeek, setDaysPerWeek] = useState(3);
  const [fitnessLevel, setFitnessLevel] = useState("Intermediate");

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data: HealthState) => setHealth(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!schedTrainerId && trainers[0]?.id) {
      setSchedTrainerId(trainers[0].id);
    }
  }, [schedTrainerId, trainers]);

  const targetMember =
    members.find((m) => m.id === selectedMemberId) ?? members[0];

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedTrainerId) return;
    const startIso = new Date(schedStart).toISOString();
    const endIso = new Date(
      new Date(schedStart).getTime() + 60 * 60 * 1000
    ).toISOString();

    try {
      await createSchedule({
        trainer_id: schedTrainerId,
        title: schedTitle,
        category: schedCategory,
        zone: schedZone,
        start_time: startIso,
        end_time: endIso,
        max_capacity: Number(schedCapacity),
      });
      setActionLog("Created schedule slot.");
    } catch (err) {
      setActionLog(err instanceof Error ? err.message : "Conflict error");
    }
  };

  const handleGenerateAiPlan = async () => {
    if (!targetMember) return;
    const trainerId = targetMember.assigned_trainer_id || trainers[0]?.id;
    if (!trainerId) return;
    try {
      const created = await generatePlan({
        memberId: targetMember.id,
        trainerId,
        fitnessGoal: targetMember.fitness_goal || "General Fitness",
        injuries: targetMember.injuries || "None",
        fitnessLevel,
        daysPerWeek: Number(daysPerWeek),
      });
      setActionLog(`Generated draft plan "${created.plan_title}".`);
    } catch (err) {
      setActionLog(err instanceof Error ? err.message : "AI generation failed");
    }
  };

  const handleRebalance = async () => {
    if (!targetMember) return;
    try {
      const res = await rebalance({
        memberId: targetMember.id,
        sleepScore: Number(sleepScore),
        sorenessScore: Number(sorenessScore),
      });
      await refetchTrainers();
      setActionLog(res.alert_banner);
    } catch (err) {
      setActionLog(err instanceof Error ? err.message : "Rebalance failed");
    }
  };

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 16, fontFamily: "monospace" }}>
      <h1>FitSync AI — Backend &amp; Hook Wireframe Verifier</h1>
      <p>
        Unstyled verification harness for Neon Postgres, Gemini 3.5 Flash-Lite, and
        React data hooks. Replace this page with your Stitch UI components.
      </p>

      <fieldset>
        <legend>0. Environment &amp; Database Health (/api/health)</legend>
        <pre>{JSON.stringify(health, null, 2)}</pre>
      </fieldset>

      <fieldset>
        <legend>1. Instant Demo Role Switcher (useDemoRole)</legend>
        <div>
          {(["admin", "trainer", "member"] as UserRole[]).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => switchRole(role)}
              style={{ marginRight: 8, fontWeight: activeRole === role ? "bold" : "normal" }}
            >
              Switch to {role.toUpperCase()}
            </button>
          ))}
          <select
            value={activeProfile?.id ?? ""}
            onChange={(e) => switchProfile(e.target.value)}
            aria-label="Select exact demo profile"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                [{p.role}] {p.full_name}
              </option>
            ))}
          </select>
        </div>
        {roleLoading ? <p>Loading profiles...</p> : null}
        {roleError ? <p style={{ color: "red" }}>{roleError}</p> : null}
        <pre>{JSON.stringify(activeProfile, null, 2)}</pre>
      </fieldset>

      <fieldset>
        <legend>2. Trainer Attention Alerts &amp; Directory (useMembers / useTrainers)</legend>
        <p>
          <strong>Trainer Alerts ({alerts.length}):</strong>
        </p>
        <ul>
          {alerts.map((a) => (
            <li key={a.log_id}>
              [{a.log_date}] {a.member_name} — Sleep {a.sleep_score}/5, Soreness{" "}
              {a.soreness_score}/5: {a.ai_adjustment_note}
            </li>
          ))}
        </ul>
        <p>
          <strong>Members ({members.length}) &amp; Trainers ({trainers.length})</strong>{" "}
          <button
            type="button"
            onClick={() => {
              void refetchMembers();
              void refetchTrainers();
            }}
          >
            Refresh
          </button>
        </p>
        <ul>
          {members.map((m) => (
            <li key={m.id}>
              {m.full_name} | Goal: {m.fitness_goal} | Injuries: {m.injuries} | Trainer:{" "}
              {m.assigned_trainer_name ?? "Unassigned"}{" "}
              {trainers[0] ? (
                <button
                  type="button"
                  onClick={() =>
                    void assignMemberTrainer({
                      member_id: m.id,
                      trainer_id: trainers[0].id,
                    })
                  }
                >
                  Assign {trainers[0].full_name}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend>3. Smart Schedules &amp; Live Capacity Booking Engine (useSchedules)</legend>
        <form onSubmit={handleCreateSchedule}>
          <input
            value={schedTitle}
            onChange={(e) => setSchedTitle(e.target.value)}
            placeholder="Title"
          />
          <select
            value={schedCategory}
            onChange={(e) => setSchedCategory(e.target.value as ScheduleCategory)}
          >
            <option value="Group Class">Group Class</option>
            <option value="1-on-1 Session">1-on-1 Session</option>
            <option value="Rehab">Rehab</option>
          </select>
          <input
            value={schedZone}
            onChange={(e) => setSchedZone(e.target.value)}
            placeholder="Zone"
          />
          <select
            value={schedTrainerId}
            onChange={(e) => setSchedTrainerId(e.target.value)}
          >
            {trainers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </select>
          <input
            type="datetime-local"
            value={schedStart}
            onChange={(e) => setSchedStart(e.target.value)}
          />
          <input
            type="number"
            min={1}
            value={schedCapacity}
            onChange={(e) => setSchedCapacity(Number(e.target.value))}
            style={{ width: 60 }}
          />
          <button type="submit">Create Schedule (Conflict Check)</button>
        </form>
        {scheduleError ? <p style={{ color: "red" }}>Error: {scheduleError}</p> : null}
        {scheduleMessage ? <p style={{ color: "green" }}>{scheduleMessage}</p> : null}
        <ul>
          {schedules.map((s) => (
            <li key={s.id}>
              <strong>{s.title}</strong> ({s.category} @ {s.zone}) — {s.trainer_name} |{" "}
              {s.booked_count}/{s.max_capacity} booked ({s.waitlisted_count} waitlisted) |
              My status: {s.my_booking_status ?? "none"}{" "}
              {targetMember ? (
                <>
                  <button
                    type="button"
                    onClick={() => void bookSession(s.id, targetMember.id)}
                  >
                    Book as {targetMember.full_name}
                  </button>
                  {s.my_booking_id ? (
                    <button
                      type="button"
                      onClick={() =>
                        void cancelBooking({ bookingId: s.my_booking_id! })
                      }
                    >
                      Cancel Booking
                    </button>
                  ) : null}
                </>
              ) : null}
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend>
          4. Gemini AI Plan Generator, Auto-Rebalancer &amp; Progress Tracker (useWorkoutPlan)
        </legend>
        <p>
          Target Member: <strong>{targetMember?.full_name ?? "None"}</strong> (Injuries:{" "}
          {targetMember?.injuries ?? "None"})
        </p>
        <div>
          <label>
            Days/Week:{" "}
            <input
              type="number"
              min={1}
              max={7}
              value={daysPerWeek}
              onChange={(e) => setDaysPerWeek(Number(e.target.value))}
              style={{ width: 50 }}
            />
          </label>{" "}
          <label>
            Level:{" "}
            <select
              value={fitnessLevel}
              onChange={(e) => setFitnessLevel(e.target.value)}
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </label>{" "}
          <button
            type="button"
            disabled={planMutating || !targetMember}
            onClick={() => void handleGenerateAiPlan()}
          >
            Generate AI Workout Plan
          </button>{" "}
          {activePlan?.status === "draft" ? (
            <button
              type="button"
              disabled={planMutating}
              onClick={() => void publishPlan(activePlan.id)}
            >
              Publish Draft Plan
            </button>
          ) : null}
        </div>
        <hr />
        <div>
          <label>
            Sleep (1-5):{" "}
            <input
              type="number"
              min={1}
              max={5}
              value={sleepScore}
              onChange={(e) => setSleepScore(Number(e.target.value))}
              style={{ width: 50 }}
            />
          </label>{" "}
          <label>
            Soreness (1-5):{" "}
            <input
              type="number"
              min={1}
              max={5}
              value={sorenessScore}
              onChange={(e) => setSorenessScore(Number(e.target.value))}
              style={{ width: 50 }}
            />
          </label>{" "}
          <button
            type="button"
            disabled={planMutating || !targetMember}
            onClick={() => void handleRebalance()}
          >
            Submit Readiness Check-In (Auto-Rebalance if Fatigued)
          </button>
        </div>

        {alertBanner ? (
          <p style={{ border: "1px solid orange", padding: 8 }}>
            <strong>ALERT:</strong> {alertBanner}
          </p>
        ) : null}
        {planError ? <p style={{ color: "red" }}>Error: {planError}</p> : null}
        {actionLog ? <p>Last Action: {actionLog}</p> : null}

        {stats ? (
          <p>
            Adherence: <strong>{stats.adherence_percentage}%</strong> (
            {stats.completed_exercises}/{stats.total_exercises} exercises completed) |
            Recovery Adjusted Days: {stats.recovery_adjusted_days}
          </p>
        ) : null}

        {activePlan ? (
          <div>
            <h3>
              {activePlan.plan_title} [{activePlan.status}]
            </h3>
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
                        {ex.name} — {ex.sets} x {ex.reps} (Rest {ex.rest_seconds}s) —{" "}
                        <em>{ex.form_cue}</em>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p>No active workout plan found.</p>
        )}
      </fieldset>
    </main>
  );
}
