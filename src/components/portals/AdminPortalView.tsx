"use client";

import React, { useState } from "react";
import {
  useAuth,
  useMembers,
  useSchedules,
  useTrainers,
} from "@/hooks";
import type { ScheduleCategory } from "@/types/fitsync";

export function AdminPortalView() {
  const { user, signOut } = useAuth();
  const { trainers, alerts, addTrainer, assignMember, error: trainerError } =
    useTrainers();
  const { members, refetch: refetchMembers } = useMembers();
  const {
    schedules,
    error: scheduleError,
    lastMessage: scheduleMessage,
    createSchedule,
  } = useSchedules({ includeBookings: true });

  const [trainerName, setTrainerName] = useState("");
  const [trainerEmail, setTrainerEmail] = useState("");
  const [trainerSpecialty, setTrainerSpecialty] = useState("Strength & Conditioning");
  const [trainerCerts, setTrainerCerts] = useState("");
  const [trainerPassword, setTrainerPassword] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [schedTitle, setSchedTitle] = useState("Morning Mobility Flow");
  const [schedCategory, setSchedCategory] =
    useState<ScheduleCategory>("Group Class");
  const [schedZone, setSchedZone] = useState("Studio A");
  const [schedTrainerId, setSchedTrainerId] = useState("");
  const [schedCapacity, setSchedCapacity] = useState(10);
  const [schedStart, setSchedStart] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    d.setMinutes(0, 0, 0);
    return d.toISOString().slice(0, 16);
  });

  const handleCreateTrainer = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    try {
      const res = await addTrainer({
        full_name: trainerName,
        email: trainerEmail,
        specialty: trainerSpecialty,
        certifications: trainerCerts,
        password: trainerPassword || undefined,
      });
      setStatusMessage(res.message);
      setTrainerName("");
      setTrainerEmail("");
      setTrainerCerts("");
      setTrainerPassword("");
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : "Failed to create trainer."
      );
    }
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetTrainerId = schedTrainerId || trainers[0]?.id;
    if (!targetTrainerId) return;
    const startIso = new Date(schedStart).toISOString();
    const endIso = new Date(
      new Date(schedStart).getTime() + 60 * 60 * 1000
    ).toISOString();

    await createSchedule({
      trainer_id: targetTrainerId,
      title: schedTitle,
      category: schedCategory,
      zone: schedZone,
      start_time: startIso,
      end_time: endIso,
      max_capacity: Number(schedCapacity),
    });
  };

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "system-ui, sans-serif" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0 }}>Center Manager Portal (/admin)</h1>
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
        <legend>Create / Whitelist Trainer Account (POST /api/admin/create-trainer)</legend>
        <form onSubmit={handleCreateTrainer} style={{ display: "grid", gap: 8, maxWidth: 480 }}>
          <input
            required
            placeholder="Trainer Full Name"
            value={trainerName}
            onChange={(e) => setTrainerName(e.target.value)}
          />
          <input
            required
            type="email"
            placeholder="Trainer Email (Gmail for OAuth or Email login)"
            value={trainerEmail}
            onChange={(e) => setTrainerEmail(e.target.value)}
          />
          <input
            required
            placeholder="Specialty (e.g. Mobility & Rehab)"
            value={trainerSpecialty}
            onChange={(e) => setTrainerSpecialty(e.target.value)}
          />
          <input
            placeholder="Certifications (optional)"
            value={trainerCerts}
            onChange={(e) => setTrainerCerts(e.target.value)}
          />
          <input
            type="password"
            placeholder="Temporary Password (optional if using Google OAuth)"
            value={trainerPassword}
            onChange={(e) => setTrainerPassword(e.target.value)}
          />
          <button type="submit">Create / Whitelist Trainer</button>
        </form>
        {statusMessage ? <p>{statusMessage}</p> : null}
        {trainerError ? <p style={{ color: "crimson" }}>{trainerError}</p> : null}
      </fieldset>

      <fieldset style={{ marginBottom: 16 }}>
        <legend>Trainer Alerts ({alerts.length}) &amp; Coaches ({trainers.length})</legend>
        <ul>
          {trainers.map((t) => (
            <li key={t.id}>
              <strong>{t.full_name}</strong> ({t.email}) — {t.specialty} | Members:{" "}
              {t.assigned_member_count} | Upcoming: {t.upcoming_session_count}
            </li>
          ))}
        </ul>
        {alerts.length > 0 ? (
          <>
            <p><strong>Needs Attention / Auto-Adjusted Alerts:</strong></p>
            <ul>
              {alerts.map((a) => (
                <li key={a.log_id}>
                  [{a.log_date}] {a.member_name}: {a.ai_adjustment_note}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </fieldset>

      <fieldset style={{ marginBottom: 16 }}>
        <legend>Members ({members.length})</legend>
        <ul>
          {members.map((m) => (
            <li key={m.id}>
              <strong>{m.full_name}</strong> ({m.email}) — Goal: {m.fitness_goal} | Injuries:{" "}
              {m.injuries} | Trainer: {m.assigned_trainer_name ?? "Unassigned"}{" "}
              {trainers.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  style={{ marginLeft: 6 }}
                  onClick={async () => {
                    await assignMember({ member_id: m.id, trainer_id: t.id });
                    await refetchMembers();
                  }}
                >
                  Assign {t.full_name}
                </button>
              ))}
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend>Facility Schedules ({schedules.length})</legend>
        <form onSubmit={handleCreateSchedule} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <input value={schedTitle} onChange={(e) => setSchedTitle(e.target.value)} />
          <select
            value={schedCategory}
            onChange={(e) => setSchedCategory(e.target.value as ScheduleCategory)}
          >
            <option value="Group Class">Group Class</option>
            <option value="1-on-1 Session">1-on-1 Session</option>
            <option value="Rehab">Rehab</option>
          </select>
          <input value={schedZone} onChange={(e) => setSchedZone(e.target.value)} />
          <select
            value={schedTrainerId || trainers[0]?.id || ""}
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
          <button type="submit">Create Slot</button>
        </form>
        {scheduleError ? <p style={{ color: "crimson" }}>{scheduleError}</p> : null}
        {scheduleMessage ? <p style={{ color: "green" }}>{scheduleMessage}</p> : null}
        <ul>
          {schedules.map((s) => (
            <li key={s.id}>
              <strong>{s.title}</strong> ({s.category} · {s.zone}) — {s.trainer_name} |{" "}
              {s.booked_count}/{s.max_capacity} booked ({s.waitlisted_count} waitlisted)
            </li>
          ))}
        </ul>
      </fieldset>
    </main>
  );
}
