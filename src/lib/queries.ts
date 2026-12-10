import { getSql, withTransaction } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { getPlanPrice, SUBSCRIPTION_PLAN_LIST } from "@/lib/subscriptions";
import type {
  AssignTrainerInput,
  AvoidedWorkoutItem,
  Booking,
  BookSessionResult,
  CancelBookingResult,
  CreateMemberInput,
  CreateScheduleInput,
  CreateTrainerInput,
  DietMealItem,
  DietPlan,
  MemberNotification,
  MemberSubscriptionRecord,
  MemberWithTrainer,
  MySubscriptionResponse,
  Profile,
  ReadinessLog,
  ScheduleBookingDetail,
  ScheduleWithDetails,
  SubscriptionMemberRow,
  SubscriptionsOverviewResponse,
  SubscriptionStatus,
  SubscriptionTier,
  SubscriptionTrendPoint,
  TrainerAssignment,
  TrainerWithStats,
  UpdateMemberInput,
  UpdateWorkoutPlanInput,
  UserRole,
  WorkoutPlan,
  WorkoutPlanStatus,
  WorkoutRoutineDay,
  WorkoutStats,
} from "@/types/fitsync";

function formatConflictWindow(startIso: string | Date, endIso: string | Date): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  return `${start.toISOString().slice(0, 16).replace("T", " ")}–${end
    .toISOString()
    .slice(11, 16)} UTC`;
}

function normalizeRoutines(raw: unknown): WorkoutRoutineDay[] {
  if (Array.isArray(raw)) return raw as WorkoutRoutineDay[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as WorkoutRoutineDay[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapWorkoutPlanRow(row: Record<string, unknown>): WorkoutPlan {
  return {
    id: String(row.id),
    member_id: String(row.member_id),
    trainer_id: String(row.trainer_id),
    plan_title: String(row.plan_title),
    week_number: Number(row.week_number ?? 1),
    routines: normalizeRoutines(row.routines),
    status: (row.status as WorkoutPlanStatus) ?? "published",
    updated_at: new Date(String(row.updated_at)).toISOString(),
    member_name: row.member_name ? String(row.member_name) : undefined,
    trainer_name: row.trainer_name ? String(row.trainer_name) : undefined,
  };
}

export async function listProfiles(role?: UserRole): Promise<Profile[]> {
  const sql = getSql();
  const rows = role
    ? await sql`
        SELECT id, full_name, email, role, specialty, certifications, fitness_goal, injuries, experience_level, preferred_days, health_notes, intake_updated_at, subscription_tier, subscription_status, subscription_updated_at, created_at
        FROM profiles
        WHERE role = ${role}
        ORDER BY created_at ASC, full_name ASC
      `
    : await sql`
        SELECT id, full_name, email, role, specialty, certifications, fitness_goal, injuries, experience_level, preferred_days, health_notes, intake_updated_at, subscription_tier, subscription_status, subscription_updated_at, created_at
        FROM profiles
        ORDER BY
          CASE role WHEN 'admin' THEN 1 WHEN 'trainer' THEN 2 ELSE 3 END,
          created_at ASC,
          full_name ASC
      `;

  return rows as Profile[];
}

export async function getProfileById(id: string): Promise<Profile | null> {
  const sql = getSql();
  const rows = (await sql`
    SELECT id, full_name, email, role, specialty, certifications, fitness_goal, injuries, experience_level, preferred_days, health_notes, intake_updated_at, subscription_tier, subscription_status, subscription_updated_at, created_at
    FROM profiles
    WHERE id = ${id}
    LIMIT 1
  `) as Profile[];
  return rows[0] ?? null;
}

export async function listMembers(): Promise<MemberWithTrainer[]> {
  const sql = getSql();
  const rows = await sql`
    SELECT
      m.id,
      m.full_name,
      m.email,
      m.role,
      m.specialty,
      m.certifications,
      m.fitness_goal,
      m.injuries,
      m.experience_level,
      m.preferred_days,
      m.health_notes,
      m.intake_updated_at,
      m.subscription_tier,
      m.subscription_status,
      m.subscription_updated_at,
      m.created_at,
      assigned.trainer_id AS assigned_trainer_id,
      assigned.trainer_name AS assigned_trainer_name,
      assigned.trainer_specialty AS assigned_trainer_specialty
    FROM profiles m
    LEFT JOIN LATERAL (
      SELECT
        ta.trainer_id,
        t.full_name AS trainer_name,
        t.specialty AS trainer_specialty
      FROM trainer_assignments ta
      JOIN profiles t ON t.id = ta.trainer_id
      WHERE ta.member_id = m.id
      ORDER BY ta.assigned_at DESC
      LIMIT 1
    ) assigned ON TRUE
    WHERE m.role = 'member'
    ORDER BY m.created_at ASC, m.full_name ASC
  `;
  return rows as MemberWithTrainer[];
}

export async function getMemberWithTrainerById(
  memberId: string
): Promise<MemberWithTrainer | null> {
  const sql = getSql();
  const rows = (await sql`
    SELECT
      m.id,
      m.full_name,
      m.email,
      m.role,
      m.specialty,
      m.certifications,
      m.fitness_goal,
      m.injuries,
      m.experience_level,
      m.preferred_days,
      m.health_notes,
      m.intake_updated_at,
      m.subscription_tier,
      m.subscription_status,
      m.subscription_updated_at,
      m.created_at,
      assigned.trainer_id AS assigned_trainer_id,
      assigned.trainer_name AS assigned_trainer_name,
      assigned.trainer_specialty AS assigned_trainer_specialty
    FROM profiles m
    LEFT JOIN LATERAL (
      SELECT
        ta.trainer_id,
        t.full_name AS trainer_name,
        t.specialty AS trainer_specialty
      FROM trainer_assignments ta
      JOIN profiles t ON t.id = ta.trainer_id
      WHERE ta.member_id = m.id
      ORDER BY ta.assigned_at DESC
      LIMIT 1
    ) assigned ON TRUE
    WHERE m.id = ${memberId} AND m.role = 'member'
    LIMIT 1
  `) as MemberWithTrainer[];

  return rows[0] ?? null;
}

export async function createMember(
  input: CreateMemberInput
): Promise<MemberWithTrainer> {
  const tier: SubscriptionTier = input.subscription_tier ?? "basic";
  const amount = getPlanPrice(tier);

  const memberId = await withTransaction(async (client) => {
    if (input.trainer_id) {
      const trainerCheck = await client.query(
        `SELECT id FROM profiles WHERE id = $1 AND role = 'trainer'`,
        [input.trainer_id]
      );
      if (trainerCheck.rowCount === 0) {
        throw new HttpError(404, "Assigned trainer profile not found.");
      }
    }

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO profiles (full_name, email, role, fitness_goal, injuries, subscription_tier, subscription_status)
       VALUES ($1, $2, 'member', $3, $4, $5, 'active')
       RETURNING id`,
      [
        input.full_name,
        input.email.toLowerCase(),
        input.fitness_goal ?? "General Fitness",
        input.injuries ?? "None",
        tier,
      ]
    );
    const newId = inserted.rows[0].id;

    await client.query(
      `INSERT INTO subscriptions (member_id, plan_tier, status, monthly_amount, ai_credits_used)
       VALUES ($1, $2, 'active', $3, 0)`,
      [newId, tier, amount]
    );

    if (input.trainer_id) {
      await client.query(
        `INSERT INTO trainer_assignments (member_id, trainer_id)
         VALUES ($1, $2)
         ON CONFLICT (member_id, trainer_id) DO NOTHING`,
        [newId, input.trainer_id]
      );
    }

    return newId;
  });

  const member = await getMemberWithTrainerById(memberId);
  if (!member) {
    throw new HttpError(500, "Failed to retrieve created member.");
  }
  return member;
}

export async function updateMember(
  input: UpdateMemberInput
): Promise<MemberWithTrainer> {
  const sql = getSql();
  const existing = await getMemberWithTrainerById(input.id);
  if (!existing) {
    throw new HttpError(404, "Member not found.");
  }

  const nextInjuries = input.injuries ?? existing.injuries;
  const nextGoal = input.fitness_goal ?? existing.fitness_goal;
  const nextLevel =
    input.experience_level ?? existing.experience_level ?? "Intermediate";
  const nextDays = input.preferred_days ?? existing.preferred_days ?? 3;
  const nextHealthNotes =
    input.health_notes !== undefined
      ? input.health_notes
      : existing.health_notes ?? null;

  const intakeChanged =
    Boolean(input.notify_trainer) ||
    input.injuries !== undefined ||
    input.fitness_goal !== undefined ||
    input.experience_level !== undefined ||
    input.preferred_days !== undefined ||
    input.health_notes !== undefined;

  await sql`
    UPDATE profiles
    SET
      full_name = ${input.full_name ?? existing.full_name},
      email = ${(input.email ?? existing.email ?? "").toLowerCase() || null},
      fitness_goal = ${nextGoal},
      injuries = ${nextInjuries},
      experience_level = ${nextLevel},
      preferred_days = ${nextDays},
      health_notes = ${nextHealthNotes},
      intake_updated_at = ${
        intakeChanged ? new Date().toISOString() : existing.intake_updated_at ?? null
      }
    WHERE id = ${input.id} AND role = 'member'
  `;

  if (input.preferred_trainer_id) {
    await assignTrainerToMember({
      member_id: input.id,
      trainer_id: input.preferred_trainer_id,
      replace_existing: true,
    });
  } else if (!existing.assigned_trainer_id) {
    const hasInjury =
      Boolean(nextInjuries) && nextInjuries!.trim().toLowerCase() !== "none";
    const trainerRows = (await sql`
      SELECT id, specialty
      FROM profiles
      WHERE role = 'trainer'
      ORDER BY created_at ASC, full_name ASC
    `) as Array<{ id: string; specialty: string | null }>;

    if (trainerRows.length > 0) {
      const matched = hasInjury
        ? trainerRows.find((t) =>
            /(mobility|rehab)/i.test(t.specialty ?? "")
          ) ?? trainerRows[0]
        : trainerRows[0];
      await assignTrainerToMember({
        member_id: input.id,
        trainer_id: matched.id,
        replace_existing: false,
      });
    }
  }

  const updated = await getMemberWithTrainerById(input.id);
  if (!updated) {
    throw new HttpError(404, "Member not found after update.");
  }
  return updated;
}

export async function deleteMember(memberId: string): Promise<boolean> {
  const sql = getSql();
  const rows = await sql`
    DELETE FROM profiles
    WHERE id = ${memberId} AND role = 'member'
    RETURNING id
  `;
  return rows.length > 0;
}

export async function listTrainers(): Promise<TrainerWithStats[]> {
  const sql = getSql();
  const rows = await sql`
    SELECT
      t.id,
      t.full_name,
      t.email,
      t.role,
      t.specialty,
      t.certifications,
      t.fitness_goal,
      t.injuries,
      t.created_at,
      COALESCE(mc.member_count, 0)::int AS assigned_member_count,
      COALESCE(sc.session_count, 0)::int AS upcoming_session_count
    FROM profiles t
    LEFT JOIN (
      SELECT trainer_id, COUNT(DISTINCT member_id) AS member_count
      FROM trainer_assignments
      GROUP BY trainer_id
    ) mc ON mc.trainer_id = t.id
    LEFT JOIN (
      SELECT trainer_id, COUNT(*) AS session_count
      FROM schedules
      WHERE end_time >= NOW()
      GROUP BY trainer_id
    ) sc ON sc.trainer_id = t.id
    WHERE t.role = 'trainer'
    ORDER BY t.created_at ASC, t.full_name ASC
  `;

  return rows as TrainerWithStats[];
}

export async function createTrainer(
  input: CreateTrainerInput
): Promise<TrainerWithStats> {
  const sql = getSql();
  const rows = (await sql`
    INSERT INTO profiles (full_name, email, role, specialty, certifications)
    VALUES (
      ${input.full_name},
      ${input.email.toLowerCase()},
      'trainer',
      ${input.specialty},
      ${input.certifications ?? ""}
    )
    RETURNING
      id,
      full_name,
      email,
      role,
      specialty,
      certifications,
      fitness_goal,
      injuries,
      created_at
  `) as Profile[];

  return {
    ...rows[0],
    assigned_member_count: 0,
    upcoming_session_count: 0,
  };
}

export async function assignTrainerToMember(
  input: AssignTrainerInput
): Promise<TrainerAssignment> {
  return withTransaction(async (client) => {
    const memberCheck = await client.query(
      `SELECT id FROM profiles WHERE id = $1 AND role = 'member'`,
      [input.member_id]
    );
    if (memberCheck.rowCount === 0) {
      throw new HttpError(404, "Member profile not found.");
    }

    const trainerCheck = await client.query(
      `SELECT id FROM profiles WHERE id = $1 AND role = 'trainer'`,
      [input.trainer_id]
    );
    if (trainerCheck.rowCount === 0) {
      throw new HttpError(404, "Trainer profile not found.");
    }

    if (input.replace_existing !== false) {
      await client.query(
        `DELETE FROM trainer_assignments WHERE member_id = $1 AND trainer_id <> $2`,
        [input.member_id, input.trainer_id]
      );
    }

    const result = await client.query<TrainerAssignment>(
      `INSERT INTO trainer_assignments (member_id, trainer_id)
       VALUES ($1, $2)
       ON CONFLICT (member_id, trainer_id) DO UPDATE SET assigned_at = NOW()
       RETURNING id, member_id, trainer_id, assigned_at`,
      [input.member_id, input.trainer_id]
    );

    return result.rows[0];
  });
}

export async function listSchedules(params: {
  memberId?: string;
  trainerId?: string;
  includeBookings?: boolean;
}): Promise<ScheduleWithDetails[]> {
  const sql = getSql();

  const scheduleRows = (params.trainerId
    ? await sql`
        SELECT
          s.id,
          s.trainer_id,
          s.title,
          s.category,
          s.zone,
          s.start_time,
          s.end_time,
          s.max_capacity,
          t.full_name AS trainer_name,
          t.specialty AS trainer_specialty,
          COUNT(b.id) FILTER (WHERE b.status = 'booked')::int AS booked_count,
          COUNT(b.id) FILTER (WHERE b.status = 'waitlisted')::int AS waitlisted_count
        FROM schedules s
        JOIN profiles t ON t.id = s.trainer_id
        LEFT JOIN bookings b ON b.schedule_id = s.id
        WHERE s.trainer_id = ${params.trainerId}
        GROUP BY s.id, t.full_name, t.specialty
        ORDER BY s.start_time ASC
      `
    : await sql`
        SELECT
          s.id,
          s.trainer_id,
          s.title,
          s.category,
          s.zone,
          s.start_time,
          s.end_time,
          s.max_capacity,
          t.full_name AS trainer_name,
          t.specialty AS trainer_specialty,
          COUNT(b.id) FILTER (WHERE b.status = 'booked')::int AS booked_count,
          COUNT(b.id) FILTER (WHERE b.status = 'waitlisted')::int AS waitlisted_count
        FROM schedules s
        JOIN profiles t ON t.id = s.trainer_id
        LEFT JOIN bookings b ON b.schedule_id = s.id
        GROUP BY s.id, t.full_name, t.specialty
        ORDER BY s.start_time ASC
      `) as Array<Record<string, unknown>>;

  if (scheduleRows.length === 0) {
    return [];
  }

  const scheduleIds = scheduleRows.map((r) => String(r.id));
  const bookingMap = new Map<string, ScheduleBookingDetail[]>();

  if (params.includeBookings || params.memberId) {
    const bookingRows = (await sql`
      SELECT
        b.id AS booking_id,
        b.schedule_id,
        b.member_id,
        p.full_name AS member_name,
        p.injuries AS member_injuries,
        b.status,
        b.created_at
      FROM bookings b
      JOIN profiles p ON p.id = b.member_id
      WHERE b.schedule_id = ANY(${scheduleIds}::uuid[])
        AND b.status IN ('booked', 'waitlisted')
      ORDER BY
        CASE b.status WHEN 'booked' THEN 1 ELSE 2 END,
        b.created_at ASC
    `) as Array<Record<string, unknown>>;

    for (const row of bookingRows) {
      const sid = String(row.schedule_id);
      const list = bookingMap.get(sid) ?? [];
      list.push({
        booking_id: String(row.booking_id),
        member_id: String(row.member_id),
        member_name: String(row.member_name),
        member_injuries: row.member_injuries ? String(row.member_injuries) : null,
        status: row.status as ScheduleBookingDetail["status"],
        created_at: new Date(String(row.created_at)).toISOString(),
      });
      bookingMap.set(sid, list);
    }
  }

  return scheduleRows.map((row) => {
    const id = String(row.id);
    const maxCapacity = Number(row.max_capacity);
    const bookedCount = Number(row.booked_count ?? 0);
    const waitlistedCount = Number(row.waitlisted_count ?? 0);
    const details = bookingMap.get(id) ?? [];
    const myBooking = params.memberId
      ? details.find((d) => d.member_id === params.memberId)
      : undefined;

    return {
      id,
      trainer_id: String(row.trainer_id),
      title: String(row.title),
      category: row.category as ScheduleWithDetails["category"],
      zone: String(row.zone),
      start_time: new Date(String(row.start_time)).toISOString(),
      end_time: new Date(String(row.end_time)).toISOString(),
      max_capacity: maxCapacity,
      trainer_name: String(row.trainer_name),
      trainer_specialty: row.trainer_specialty ? String(row.trainer_specialty) : null,
      booked_count: bookedCount,
      waitlisted_count: waitlistedCount,
      spots_remaining: Math.max(0, maxCapacity - bookedCount),
      is_full: bookedCount >= maxCapacity,
      my_booking_status: myBooking?.status ?? null,
      my_booking_id: myBooking?.booking_id ?? null,
      ...(params.includeBookings ? { bookings: details } : {}),
    };
  });
}

export async function createScheduleWithConflictCheck(
  input: CreateScheduleInput
): Promise<ScheduleWithDetails> {
  const createdId = await withTransaction(async (client) => {
    const trainerRes = await client.query<{ full_name: string; specialty: string | null }>(
      `SELECT full_name, specialty FROM profiles WHERE id = $1 AND role = 'trainer'`,
      [input.trainer_id]
    );
    if (trainerRes.rowCount === 0) {
      throw new HttpError(404, "Trainer profile not found.");
    }
    const trainerName = trainerRes.rows[0].full_name;

    // Check overlapping schedules for the same trainer OR same zone
    const conflictsRes = await client.query<{
      id: string;
      trainer_id: string;
      title: string;
      zone: string;
      start_time: Date;
      end_time: Date;
      trainer_name: string;
    }>(
      `SELECT
         s.id,
         s.trainer_id,
         s.title,
         s.zone,
         s.start_time,
         s.end_time,
         p.full_name AS trainer_name
       FROM schedules s
       JOIN profiles p ON p.id = s.trainer_id
       WHERE (s.trainer_id = $1 OR LOWER(s.zone) = LOWER($2))
         AND s.start_time < $4::timestamptz
         AND s.end_time > $3::timestamptz
       ORDER BY s.start_time ASC`,
      [input.trainer_id, input.zone.trim(), input.start_time, input.end_time]
    );

    if (conflictsRes.rows.length > 0) {
      const c = conflictsRes.rows[0];
      const trainerConflict = c.trainer_id === input.trainer_id;
      const zoneConflict = c.zone.toLowerCase() === input.zone.trim().toLowerCase();
      const windowStr = formatConflictWindow(c.start_time, c.end_time);

      let reason: string;
      if (trainerConflict && zoneConflict) {
        reason = `Schedule conflict: ${trainerName} and ${c.zone} are both already booked for "${c.title}" (${windowStr}).`;
      } else if (trainerConflict) {
        reason = `Trainer conflict: ${trainerName} is already coaching "${c.title}" in ${c.zone} during ${windowStr}.`;
      } else {
        reason = `Zone conflict: ${c.zone} is already reserved by ${c.trainer_name} for "${c.title}" (${windowStr}).`;
      }

      throw new HttpError(409, reason, "SCHEDULE_CONFLICT", {
        conflicting_schedule_id: c.id,
        conflicting_title: c.title,
        trainer_conflict: trainerConflict,
        zone_conflict: zoneConflict,
      });
    }

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO schedules (trainer_id, title, category, zone, start_time, end_time, max_capacity)
       VALUES ($1, $2, $3, $4, $5::timestamptz, $6::timestamptz, $7)
       RETURNING id`,
      [
        input.trainer_id,
        input.title,
        input.category,
        input.zone.trim(),
        input.start_time,
        input.end_time,
        input.max_capacity,
      ]
    );

    return inserted.rows[0].id;
  });

  const all = await listSchedules({ includeBookings: true });
  const created = all.find((s) => s.id === createdId);
  if (!created) {
    throw new HttpError(500, "Failed to retrieve created schedule.");
  }
  return created;
}

export async function bookSessionTransactional(
  scheduleId: string,
  memberId: string
): Promise<BookSessionResult> {
  return withTransaction(async (client) => {
    const scheduleRes = await client.query<{
      id: string;
      title: string;
      max_capacity: number;
    }>(
      `SELECT id, title, max_capacity
       FROM schedules
       WHERE id = $1
       FOR UPDATE`,
      [scheduleId]
    );
    if (scheduleRes.rowCount === 0) {
      throw new HttpError(404, "Schedule slot not found.");
    }
    const schedule = scheduleRes.rows[0];

    const memberRes = await client.query<{ full_name: string }>(
      `SELECT full_name FROM profiles WHERE id = $1 AND role = 'member'`,
      [memberId]
    );
    if (memberRes.rowCount === 0) {
      throw new HttpError(404, "Member profile not found.");
    }

    const existingBookingRes = await client.query<{ status: string }>(
      `SELECT status
       FROM bookings
       WHERE schedule_id = $1
         AND member_id = $2
         AND status IN ('booked', 'waitlisted')
       LIMIT 1`,
      [scheduleId, memberId]
    );
    if (existingBookingRes.rowCount && existingBookingRes.rowCount > 0) {
      const currentStatus = existingBookingRes.rows[0].status;
      throw new HttpError(
        409,
        `You are already ${currentStatus} for "${schedule.title}".`,
        "ALREADY_BOOKED"
      );
    }

    const countRes = await client.query<{ booked_count: number }>(
      `SELECT COUNT(*)::int AS booked_count
       FROM bookings
       WHERE schedule_id = $1 AND status = 'booked'`,
      [scheduleId]
    );
    const bookedCount = countRes.rows[0]?.booked_count ?? 0;

    const status =
      bookedCount < schedule.max_capacity ? "booked" : "waitlisted";

    const insertRes = await client.query<Booking>(
      `INSERT INTO bookings (schedule_id, member_id, status)
       VALUES ($1, $2, $3)
       RETURNING id, schedule_id, member_id, status, created_at`,
      [scheduleId, memberId, status]
    );

    const booking = insertRes.rows[0];
    const wasWaitlisted = status === "waitlisted";
    const message = wasWaitlisted
      ? `"${schedule.title}" is currently full (${bookedCount}/${schedule.max_capacity}). Added to waitlist.`
      : `Spot confirmed for "${schedule.title}" (${bookedCount + 1}/${schedule.max_capacity} booked).`;

    return {
      booking,
      was_waitlisted: wasWaitlisted,
      message,
    };
  });
}

export async function cancelBookingTransactional(params: {
  bookingId?: string;
  scheduleId?: string;
  memberId?: string;
}): Promise<CancelBookingResult> {
  return withTransaction(async (client) => {
    const targetRes = params.bookingId
      ? await client.query<Booking>(
          `SELECT id, schedule_id, member_id, status, created_at
           FROM bookings
           WHERE id = $1 AND status IN ('booked', 'waitlisted')
           FOR UPDATE`,
          [params.bookingId]
        )
      : await client.query<Booking>(
          `SELECT id, schedule_id, member_id, status, created_at
           FROM bookings
           WHERE schedule_id = $1
             AND member_id = $2
             AND status IN ('booked', 'waitlisted')
           FOR UPDATE`,
          [params.scheduleId, params.memberId]
        );

    if (targetRes.rowCount === 0) {
      throw new HttpError(
        404,
        "Active booking not found or already cancelled."
      );
    }

    const target = targetRes.rows[0];
    const wasBooked = target.status === "booked";

    // Lock the parent schedule row to serialize concurrent cancellations/promotions
    await client.query(`SELECT id FROM schedules WHERE id = $1 FOR UPDATE`, [
      target.schedule_id,
    ]);

    const cancelledRes = await client.query<Booking>(
      `UPDATE bookings
       SET status = 'cancelled'
       WHERE id = $1
       RETURNING id, schedule_id, member_id, status, created_at`,
      [target.id]
    );

    let promotedBooking: Booking | null = null;
    let promotedMemberName: string | null = null;

    if (wasBooked) {
      const waitlistRes = await client.query<
        Booking & { member_name: string }
      >(
        `SELECT b.id, b.schedule_id, b.member_id, b.status, b.created_at, p.full_name AS member_name
         FROM bookings b
         JOIN profiles p ON p.id = b.member_id
         WHERE b.schedule_id = $1 AND b.status = 'waitlisted'
         ORDER BY b.created_at ASC
         LIMIT 1
         FOR UPDATE OF b`,
        [target.schedule_id]
      );

      if (waitlistRes.rows.length > 0) {
        const nextInLine = waitlistRes.rows[0];
        const promotedRes = await client.query<Booking>(
          `UPDATE bookings
           SET status = 'booked'
           WHERE id = $1
           RETURNING id, schedule_id, member_id, status, created_at`,
          [nextInLine.id]
        );
        promotedBooking = promotedRes.rows[0];
        promotedMemberName = nextInLine.member_name;
      }
    }

    const message = promotedBooking
      ? `Booking cancelled. Promoted ${promotedMemberName} from the waitlist to booked.`
      : "Booking cancelled successfully.";

    return {
      cancelled_booking: cancelledRes.rows[0],
      promoted_booking: promotedBooking,
      promoted_member_name: promotedMemberName,
      message,
    };
  });
}

export async function listWorkoutPlans(params?: {
  memberId?: string;
  trainerId?: string;
  publishedOnly?: boolean;
}): Promise<WorkoutPlan[]> {
  const sql = getSql();

  const rows = params?.memberId
    ? await sql`
        SELECT
          wp.*,
          m.full_name AS member_name,
          t.full_name AS trainer_name
        FROM workout_plans wp
        JOIN profiles m ON m.id = wp.member_id
        JOIN profiles t ON t.id = wp.trainer_id
        WHERE wp.member_id = ${params.memberId}
        ORDER BY wp.updated_at DESC
      `
    : params?.trainerId
      ? await sql`
          SELECT
            wp.*,
            m.full_name AS member_name,
            t.full_name AS trainer_name
          FROM workout_plans wp
          JOIN profiles m ON m.id = wp.member_id
          JOIN profiles t ON t.id = wp.trainer_id
          WHERE wp.trainer_id = ${params.trainerId}
          ORDER BY wp.updated_at DESC
        `
      : await sql`
          SELECT
            wp.*,
            m.full_name AS member_name,
            t.full_name AS trainer_name
          FROM workout_plans wp
          JOIN profiles m ON m.id = wp.member_id
          JOIN profiles t ON t.id = wp.trainer_id
          ORDER BY wp.updated_at DESC
        `;

  const mapped = (rows as Array<Record<string, unknown>>).map(mapWorkoutPlanRow);
  return params?.publishedOnly
    ? mapped.filter((p) => p.status === "published")
    : mapped;
}

export async function getActiveWorkoutPlanForMember(
  memberId: string,
  publishedOnly = false
): Promise<WorkoutPlan | null> {
  const plans = await listWorkoutPlans({ memberId, publishedOnly });
  if (plans.length === 0) return null;
  if (publishedOnly) return plans[0] ?? null;
  return plans.find((p) => p.status === "published") ?? plans[0];
}

export async function saveGeneratedWorkoutPlan(params: {
  memberId: string;
  trainerId: string;
  planTitle: string;
  weekNumber?: number;
  routines: WorkoutRoutineDay[];
  status?: WorkoutPlanStatus;
}): Promise<WorkoutPlan> {
  const sql = getSql();
  const weekNumber = params.weekNumber ?? 1;
  const status = params.status ?? "draft";

  // Upsert logic: if a plan for this (member_id, week_number) already exists, update it cleanly; otherwise insert
  const existing = (await sql`
    SELECT id FROM workout_plans
    WHERE member_id = ${params.memberId} AND week_number = ${weekNumber}
    ORDER BY updated_at DESC
    LIMIT 1
  `) as Array<{ id: string }>;

  let planId: string;
  if (existing.length > 0) {
    const updated = (await sql`
      UPDATE workout_plans
      SET
        trainer_id = ${params.trainerId},
        plan_title = ${params.planTitle},
        routines = ${JSON.stringify(params.routines)}::jsonb,
        status = ${status},
        updated_at = NOW()
      WHERE id = ${existing[0].id}
      RETURNING id
    `) as Array<{ id: string }>;
    planId = updated[0].id;
  } else {
    const inserted = (await sql`
      INSERT INTO workout_plans (member_id, trainer_id, plan_title, week_number, routines, status)
      VALUES (
        ${params.memberId},
        ${params.trainerId},
        ${params.planTitle},
        ${weekNumber},
        ${JSON.stringify(params.routines)}::jsonb,
        ${status}
      )
      RETURNING id
    `) as Array<{ id: string }>;
    planId = inserted[0].id;
  }

  const rows = (await sql`
    SELECT wp.*, m.full_name AS member_name, t.full_name AS trainer_name
    FROM workout_plans wp
    JOIN profiles m ON m.id = wp.member_id
    JOIN profiles t ON t.id = wp.trainer_id
    WHERE wp.id = ${planId}
    LIMIT 1
  `) as Array<Record<string, unknown>>;

  return mapWorkoutPlanRow(rows[0]);
}

export async function updateWorkoutPlan(
  input: UpdateWorkoutPlanInput
): Promise<WorkoutPlan> {
  const sql = getSql();
  const existingRows = (await sql`
    SELECT * FROM workout_plans WHERE id = ${input.planId} LIMIT 1
  `) as Array<Record<string, unknown>>;

  if (existingRows.length === 0) {
    throw new HttpError(404, "Workout plan not found.");
  }

  const current = mapWorkoutPlanRow(existingRows[0]);

  await sql`
    UPDATE workout_plans
    SET
      plan_title = ${input.plan_title ?? current.plan_title},
      week_number = ${input.week_number ?? current.week_number},
      routines = ${JSON.stringify(input.routines ?? current.routines)}::jsonb,
      status = ${input.status ?? current.status},
      updated_at = NOW()
    WHERE id = ${input.planId}
  `;

  const updatedRows = (await sql`
    SELECT wp.*, m.full_name AS member_name, t.full_name AS trainer_name
    FROM workout_plans wp
    JOIN profiles m ON m.id = wp.member_id
    JOIN profiles t ON t.id = wp.trainer_id
    WHERE wp.id = ${input.planId}
    LIMIT 1
  `) as Array<Record<string, unknown>>;

  return mapWorkoutPlanRow(updatedRows[0]);
}

export async function toggleExerciseCompletion(params: {
  planId: string;
  day: string;
  exerciseId: string;
  completed?: boolean;
}): Promise<WorkoutPlan> {
  const sql = getSql();
  const rows = (await sql`
    SELECT * FROM workout_plans WHERE id = ${params.planId} LIMIT 1
  `) as Array<Record<string, unknown>>;

  if (rows.length === 0) {
    throw new HttpError(404, "Workout plan not found.");
  }

  const plan = mapWorkoutPlanRow(rows[0]);
  let foundDay = false;
  let foundExercise = false;

  const updatedRoutines = plan.routines.map((routine) => {
    if (routine.day.toLowerCase() !== params.day.toLowerCase()) {
      return routine;
    }
    foundDay = true;
    return {
      ...routine,
      exercises: routine.exercises.map((exercise) => {
        if (exercise.id !== params.exerciseId) {
          return exercise;
        }
        foundExercise = true;
        return {
          ...exercise,
          completed:
            typeof params.completed === "boolean"
              ? params.completed
              : !exercise.completed,
        };
      }),
    };
  });

  if (!foundDay) {
    throw new HttpError(404, `Workout day "${params.day}" not found in plan.`);
  }
  if (!foundExercise) {
    throw new HttpError(
      404,
      `Exercise "${params.exerciseId}" not found under "${params.day}".`
    );
  }

  return updateWorkoutPlan({
    planId: params.planId,
    routines: updatedRoutines,
  });
}

function parseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapDietPlanRow(row: Record<string, unknown>): DietPlan {
  return {
    id: String(row.id),
    member_id: String(row.member_id),
    medical_condition: row.medical_condition ? String(row.medical_condition) : null,
    diet_preference: String(row.diet_preference ?? "Balanced High-Protein"),
    daily_calories: Number(row.daily_calories ?? 2000),
    protein_g: Number(row.protein_g ?? 120),
    carbs_g: Number(row.carbs_g ?? 210),
    fats_g: Number(row.fats_g ?? 65),
    hydration_liters: Number(row.hydration_liters ?? 3.0),
    condition_focus_note: row.condition_focus_note
      ? String(row.condition_focus_note)
      : null,
    meals: parseJsonArray<DietMealItem>(row.meals),
    foods_to_include: parseJsonArray<string>(row.foods_to_include),
    foods_to_avoid: parseJsonArray<string>(row.foods_to_avoid),
    updated_at: new Date(String(row.updated_at)).toISOString(),
  };
}

export async function insertReadinessLog(params: {
  memberId: string;
  sleepScore: number;
  sorenessScore: number;
  trainerNotified: boolean;
  medicalCondition?: string | null;
  issueDescription?: string | null;
  avoidWorkouts?: AvoidedWorkoutItem[];
  recoveryTips?: string[];
  aiAdjustmentNote: string;
}): Promise<ReadinessLog> {
  const sql = getSql();
  const rows = (await sql`
    INSERT INTO readiness_logs (
      member_id,
      log_date,
      sleep_score,
      soreness_score,
      trainer_notified,
      medical_condition,
      issue_description,
      avoid_workouts,
      recovery_tips,
      ai_adjustment_note,
      created_at
    )
    VALUES (
      ${params.memberId},
      CURRENT_DATE,
      ${params.sleepScore},
      ${params.sorenessScore},
      ${params.trainerNotified},
      ${params.medicalCondition ?? null},
      ${params.issueDescription ?? null},
      ${JSON.stringify(params.avoidWorkouts ?? [])}::jsonb,
      ${JSON.stringify(params.recoveryTips ?? [])}::jsonb,
      ${params.aiAdjustmentNote},
      NOW()
    )
    RETURNING
      id,
      member_id,
      log_date::text AS log_date,
      sleep_score,
      soreness_score,
      trainer_notified,
      medical_condition,
      issue_description,
      avoid_workouts,
      recovery_tips,
      ai_adjustment_note,
      created_at
  `) as Array<Record<string, unknown>>;

  const row = rows[0];
  return {
    id: String(row.id),
    member_id: String(row.member_id),
    log_date: String(row.log_date),
    sleep_score: Number(row.sleep_score),
    soreness_score: Number(row.soreness_score),
    trainer_notified: Boolean(row.trainer_notified),
    medical_condition: row.medical_condition ? String(row.medical_condition) : null,
    issue_description: row.issue_description ? String(row.issue_description) : null,
    avoid_workouts: parseJsonArray<AvoidedWorkoutItem>(row.avoid_workouts),
    recovery_tips: parseJsonArray<string>(row.recovery_tips),
    ai_adjustment_note: row.ai_adjustment_note ? String(row.ai_adjustment_note) : null,
    created_at: row.created_at ? new Date(String(row.created_at)).toISOString() : undefined,
  };
}

export async function getWorkoutStats(
  memberId?: string,
  publishedOnly = false
): Promise<WorkoutStats> {
  const sql = getSql();

  const plan = memberId
    ? await getActiveWorkoutPlanForMember(memberId, publishedOnly)
    : null;
  const routines = plan?.routines ?? [];

  let totalExercises = 0;
  let completedExercises = 0;
  let recoveryAdjustedDays = 0;

  const dayBreakdown = routines.map((dayObj) => {
    const total = dayObj.exercises.length;
    const completed = dayObj.exercises.filter((e) => e.completed).length;
    totalExercises += total;
    completedExercises += completed;
    if (dayObj.is_recovery_adjusted) {
      recoveryAdjustedDays += 1;
    }
    return {
      day: dayObj.day,
      focus: dayObj.focus,
      is_recovery_adjusted: dayObj.is_recovery_adjusted,
      total,
      completed,
      adherence_percentage:
        total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  });

  const adherencePercentage =
    totalExercises > 0
      ? Math.round((completedExercises / totalExercises) * 100)
      : 0;

  const rawReadinessRows = (memberId
    ? await sql`
        SELECT
          id,
          log_date::text AS log_date,
          sleep_score,
          soreness_score,
          trainer_notified,
          medical_condition,
          issue_description,
          avoid_workouts,
          recovery_tips,
          ai_adjustment_note
        FROM readiness_logs
        WHERE member_id = ${memberId}
        ORDER BY log_date ASC, created_at ASC, id ASC
        LIMIT 14
      `
    : await sql`
        SELECT
          id,
          log_date::text AS log_date,
          sleep_score,
          soreness_score,
          trainer_notified,
          medical_condition,
          issue_description,
          avoid_workouts,
          recovery_tips,
          ai_adjustment_note
        FROM readiness_logs
        ORDER BY log_date DESC, created_at DESC, id DESC
        LIMIT 14
      `) as Array<Record<string, unknown>>;

  const weeklyReadinessRows: WorkoutStats["weekly_readiness"] = rawReadinessRows.map(
    (r) => ({
      id: String(r.id),
      log_date: String(r.log_date),
      sleep_score: Number(r.sleep_score),
      soreness_score: Number(r.soreness_score),
      trainer_notified: Boolean(r.trainer_notified),
      medical_condition: r.medical_condition ? String(r.medical_condition) : null,
      issue_description: r.issue_description ? String(r.issue_description) : null,
      avoid_workouts: parseJsonArray<AvoidedWorkoutItem>(r.avoid_workouts),
      recovery_tips: parseJsonArray<string>(r.recovery_tips),
      ai_adjustment_note: r.ai_adjustment_note ? String(r.ai_adjustment_note) : null,
    })
  );

  const rawTrainerAlertRows = (await sql`
    SELECT
      r.id AS log_id,
      r.member_id,
      p.full_name AS member_name,
      r.log_date::text AS log_date,
      r.sleep_score,
      r.soreness_score,
      r.medical_condition,
      r.issue_description,
      r.avoid_workouts,
      r.recovery_tips,
      r.ai_adjustment_note
    FROM readiness_logs r
    JOIN profiles p ON p.id = r.member_id
    WHERE r.trainer_notified = TRUE
    ORDER BY r.log_date DESC, r.created_at DESC, r.id DESC
    LIMIT 20
  `) as Array<Record<string, unknown>>;

  const trainerAlertRows: WorkoutStats["trainer_alerts"] = rawTrainerAlertRows.map(
    (r) => ({
      log_id: String(r.log_id),
      member_id: String(r.member_id),
      member_name: String(r.member_name),
      log_date: String(r.log_date),
      sleep_score: Number(r.sleep_score),
      soreness_score: Number(r.soreness_score),
      medical_condition: r.medical_condition ? String(r.medical_condition) : null,
      issue_description: r.issue_description ? String(r.issue_description) : null,
      avoid_workouts: parseJsonArray<AvoidedWorkoutItem>(r.avoid_workouts),
      recovery_tips: parseJsonArray<string>(r.recovery_tips),
      ai_adjustment_note: r.ai_adjustment_note ? String(r.ai_adjustment_note) : null,
    })
  );

  return {
    member_id: memberId ?? "",
    plan_id: plan?.id ?? null,
    plan_title: plan?.plan_title ?? null,
    total_exercises: totalExercises,
    completed_exercises: completedExercises,
    adherence_percentage: adherencePercentage,
    recovery_adjusted_days: recoveryAdjustedDays,
    day_breakdown: dayBreakdown,
    weekly_readiness: weeklyReadinessRows,
    trainer_alerts: trainerAlertRows,
  };
}

export async function getDietPlanForMember(
  memberId: string
): Promise<DietPlan | null> {
  const sql = getSql();
  const rows = (await sql`
    SELECT *
    FROM diet_plans
    WHERE member_id = ${memberId}
    LIMIT 1
  `) as Array<Record<string, unknown>>;

  if (rows.length === 0) return null;
  return mapDietPlanRow(rows[0]);
}

export async function upsertDietPlan(params: {
  memberId: string;
  medicalCondition?: string | null;
  dietPreference: string;
  dailyCalories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  hydrationLiters: number;
  conditionFocusNote: string;
  meals: DietMealItem[];
  foodsToInclude: string[];
  foodsToAvoid: string[];
}): Promise<DietPlan> {
  const sql = getSql();
  const rows = (await sql`
    INSERT INTO diet_plans (
      member_id,
      medical_condition,
      diet_preference,
      daily_calories,
      protein_g,
      carbs_g,
      fats_g,
      hydration_liters,
      condition_focus_note,
      meals,
      foods_to_include,
      foods_to_avoid,
      updated_at
    )
    VALUES (
      ${params.memberId},
      ${params.medicalCondition ?? null},
      ${params.dietPreference},
      ${params.dailyCalories},
      ${params.proteinG},
      ${params.carbsG},
      ${params.fatsG},
      ${params.hydrationLiters},
      ${params.conditionFocusNote},
      ${JSON.stringify(params.meals)}::jsonb,
      ${JSON.stringify(params.foodsToInclude)}::jsonb,
      ${JSON.stringify(params.foodsToAvoid)}::jsonb,
      NOW()
    )
    ON CONFLICT (member_id) DO UPDATE SET
      medical_condition = EXCLUDED.medical_condition,
      diet_preference = EXCLUDED.diet_preference,
      daily_calories = EXCLUDED.daily_calories,
      protein_g = EXCLUDED.protein_g,
      carbs_g = EXCLUDED.carbs_g,
      fats_g = EXCLUDED.fats_g,
      hydration_liters = EXCLUDED.hydration_liters,
      condition_focus_note = EXCLUDED.condition_focus_note,
      meals = EXCLUDED.meals,
      foods_to_include = EXCLUDED.foods_to_include,
      foods_to_avoid = EXCLUDED.foods_to_avoid,
      updated_at = NOW()
    RETURNING *
  `) as Array<Record<string, unknown>>;

  return mapDietPlanRow(rows[0]);
}

export async function getBookingMemberId(bookingId: string): Promise<string | null> {
  const sql = getSql();
  const rows = (await sql`
    SELECT member_id FROM bookings WHERE id = ${bookingId} LIMIT 1
  `) as Array<{ member_id: string }>;
  return rows[0]?.member_id ?? null;
}

export async function getWorkoutPlanMemberId(planId: string): Promise<string | null> {
  const sql = getSql();
  const rows = (await sql`
    SELECT member_id FROM workout_plans WHERE id = ${planId} LIMIT 1
  `) as Array<{ member_id: string }>;
  return rows[0]?.member_id ?? null;
}

export async function getMemberSubscriptionStatus(
  memberId: string
): Promise<MySubscriptionResponse> {
  const sql = getSql();
  const profileRows = (await sql`
    SELECT subscription_tier, subscription_status
    FROM profiles
    WHERE id = ${memberId}
    LIMIT 1
  `) as Array<{ subscription_tier?: SubscriptionTier; subscription_status?: SubscriptionStatus }>;

  const subRows = (await sql`
    SELECT id, member_id, plan_tier, status, monthly_amount, ai_credits_used, started_at, updated_at
    FROM subscriptions
    WHERE member_id = ${memberId} AND status = 'active'
    ORDER BY started_at DESC
    LIMIT 1
  `) as Array<Record<string, unknown>>;

  const active = subRows[0]
    ? {
        id: String(subRows[0].id),
        member_id: String(subRows[0].member_id),
        plan_tier: (subRows[0].plan_tier as SubscriptionTier) ?? "basic",
        status: (subRows[0].status as "active" | "cancelled") ?? "active",
        monthly_amount: Number(subRows[0].monthly_amount ?? 299),
        ai_credits_used: Number(subRows[0].ai_credits_used ?? 0),
        started_at: new Date(String(subRows[0].started_at)).toISOString(),
        updated_at: new Date(String(subRows[0].updated_at)).toISOString(),
      }
    : null;

  return {
    current_tier:
      profileRows[0]?.subscription_tier ?? active?.plan_tier ?? "basic",
    subscription_status: profileRows[0]?.subscription_status ?? "active",
    active_subscription: active,
    plans: SUBSCRIPTION_PLAN_LIST,
  };
}

export async function switchMemberSubscription(params: {
  memberId: string;
  planTier: SubscriptionTier;
}): Promise<MemberSubscriptionRecord> {
  const amount = getPlanPrice(params.planTier);

  return withTransaction(async (client) => {
    const memberCheck = await client.query<{ id: string }>(
      `SELECT id FROM profiles WHERE id = $1 AND role = 'member' FOR UPDATE`,
      [params.memberId]
    );
    if (memberCheck.rowCount === 0) {
      throw new HttpError(404, "Member profile not found.");
    }

    const existingActive = await client.query<{ ai_credits_used: number }>(
      `SELECT ai_credits_used FROM subscriptions WHERE member_id = $1 AND status = 'active' LIMIT 1`,
      [params.memberId]
    );
    const preservedCredits = existingActive.rows[0]?.ai_credits_used ?? 0;

    await client.query(
      `UPDATE profiles
       SET subscription_tier = $2,
           subscription_status = 'active',
           subscription_updated_at = NOW()
       WHERE id = $1`,
      [params.memberId, params.planTier]
    );

    await client.query(
      `UPDATE subscriptions
       SET status = 'cancelled', updated_at = NOW()
       WHERE member_id = $1 AND status = 'active'`,
      [params.memberId]
    );

    const inserted = await client.query<Record<string, unknown>>(
      `INSERT INTO subscriptions (member_id, plan_tier, status, monthly_amount, ai_credits_used)
       VALUES ($1, $2, 'active', $3, $4)
       RETURNING id, member_id, plan_tier, status, monthly_amount, ai_credits_used, started_at, updated_at`,
      [params.memberId, params.planTier, amount, preservedCredits]
    );

    const r = inserted.rows[0];
    return {
      id: String(r.id),
      member_id: String(r.member_id),
      plan_tier: r.plan_tier as SubscriptionTier,
      status: r.status as "active" | "cancelled",
      monthly_amount: Number(r.monthly_amount),
      ai_credits_used: Number(r.ai_credits_used),
      started_at: new Date(String(r.started_at)).toISOString(),
      updated_at: new Date(String(r.updated_at)).toISOString(),
    };
  });
}

export async function incrementSubscriptionAiUsage(memberId: string): Promise<void> {
  const sql = getSql();
  await sql`
    UPDATE subscriptions
    SET ai_credits_used = ai_credits_used + 1, updated_at = NOW()
    WHERE member_id = ${memberId} AND status = 'active'
  `;
}

export async function getSubscriptionsOverview(): Promise<SubscriptionsOverviewResponse> {
  const sql = getSql();

  const [memberProfiles, allSubRows, readinessAgg, planAgg, readinessGlobal] =
    await Promise.all([
      sql`
        SELECT id, full_name, email, injuries, fitness_goal, subscription_tier, subscription_status, subscription_updated_at, created_at
        FROM profiles
        WHERE role = 'member'
        ORDER BY created_at ASC, full_name ASC
      `,
      sql`
        SELECT id, member_id, plan_tier, status, monthly_amount, ai_credits_used, started_at, updated_at
        FROM subscriptions
        ORDER BY started_at ASC
      `,
      sql`
        SELECT
          member_id,
          COUNT(*)::int AS logs_count,
          COUNT(*) FILTER (WHERE trainer_notified = TRUE)::int AS ai_adjusted_count
        FROM readiness_logs
        GROUP BY member_id
      `,
      sql`
        SELECT COUNT(*)::int AS total_plans
        FROM workout_plans
      `,
      sql`
        SELECT
          COUNT(*)::int AS total_logs,
          COUNT(*) FILTER (WHERE trainer_notified = TRUE)::int AS total_rebalances,
          COALESCE(AVG((sleep_score + (6 - soreness_score))::numeric / 2.0), 0)::float AS avg_readiness
        FROM readiness_logs
      `,
    ]);

  const activeSubByMember = new Map<string, Record<string, unknown>>();
  for (const s of allSubRows as Array<Record<string, unknown>>) {
    if (s.status === "active") {
      activeSubByMember.set(String(s.member_id), s);
    }
  }

  const readinessByMember = new Map<string, { logs: number; aiAdjusted: number }>();
  for (const r of readinessAgg as Array<Record<string, unknown>>) {
    readinessByMember.set(String(r.member_id), {
      logs: Number(r.logs_count ?? 0),
      aiAdjusted: Number(r.ai_adjusted_count ?? 0),
    });
  }

  const members: SubscriptionMemberRow[] = (
    memberProfiles as Array<Record<string, unknown>>
  ).map((m) => {
    const id = String(m.id);
    const tier = ((m.subscription_tier as SubscriptionTier) ?? "basic");
    const subRow = activeSubByMember.get(id);
    const readiness = readinessByMember.get(id) ?? { logs: 0, aiAdjusted: 0 };

    return {
      member_id: id,
      full_name: String(m.full_name),
      email: m.email ? String(m.email) : null,
      injuries: m.injuries ? String(m.injuries) : null,
      fitness_goal: m.fitness_goal ? String(m.fitness_goal) : null,
      subscription_tier: tier,
      subscription_status: (m.subscription_status as SubscriptionStatus) ?? "active",
      monthly_amount: subRow ? Number(subRow.monthly_amount) : getPlanPrice(tier),
      ai_credits_used: subRow ? Number(subRow.ai_credits_used ?? 0) : 0,
      readiness_logs_count: readiness.logs,
      ai_adjusted_logs_count: readiness.aiAdjusted,
      started_at: new Date(
        String(subRow?.started_at ?? m.subscription_updated_at ?? m.created_at)
      ).toISOString(),
    };
  });

  const basicCount = members.filter((m) => m.subscription_tier === "basic").length;
  const plusCount = members.filter((m) => m.subscription_tier === "plus").length;
  const proCount = members.filter((m) => m.subscription_tier === "pro").length;
  const totalMembers = members.length;
  const mrr = members.reduce((sum, m) => sum + m.monthly_amount, 0);
  const totalCredits = members.reduce((sum, m) => sum + m.ai_credits_used, 0);

  const globalRow = (readinessGlobal as Array<Record<string, unknown>>)[0] ?? {};
  const totalLogs = Number(globalRow.total_logs ?? 0);
  const totalRebalances = Number(globalRow.total_rebalances ?? 0);
  const totalPlans = Number(
    ((planAgg as Array<Record<string, unknown>>)[0]?.total_plans) ?? 0
  );
  const totalBasicCheckins = Math.max(0, totalLogs - totalRebalances);
  const totalAiAnalyses = Math.max(totalCredits, totalPlans + totalRebalances);

  // Build a 6-month subscription & MRR trend series from subscription timestamps
  const now = new Date();
  const trends: SubscriptionTrendPoint[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    const refEnd = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset + 1, 0, 23, 59, 59)
    );
    const label = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1)
    ).toLocaleDateString("en-US", { month: "short" });

    let mBasic = 0;
    let mPlus = 0;
    let mPro = 0;
    let mMrr = 0;
    let mAi = 0;

    for (const s of allSubRows as Array<Record<string, unknown>>) {
      const startedAt = new Date(String(s.started_at));
      const updatedAt = new Date(String(s.updated_at));
      const activeAtMonthEnd =
        startedAt <= refEnd && (s.status === "active" || updatedAt > refEnd);

      if (activeAtMonthEnd) {
        if (s.plan_tier === "pro") {
          mPro += 1;
        } else if (s.plan_tier === "plus") {
          mPlus += 1;
        } else {
          mBasic += 1;
        }
        mMrr += Number(
          s.monthly_amount ?? getPlanPrice((s.plan_tier as SubscriptionTier) ?? "basic")
        );
        mAi += Math.round((Number(s.ai_credits_used ?? 0) * (6 - offset)) / 6);
      }
    }

    // Include members lacking explicit subscription rows in current month
    if (offset === 0 && mBasic + mPlus + mPro < totalMembers) {
      mBasic = basicCount;
      mPlus = plusCount;
      mPro = proCount;
      mMrr = mrr;
      mAi = totalAiAnalyses;
    }

    trends.push({
      month: label,
      basic_count: mBasic,
      plus_count: mPlus,
      pro_count: mPro,
      mrr: mMrr,
      ai_analyses: offset === 0 ? totalAiAnalyses : mAi,
    });
  }

  return {
    plans: SUBSCRIPTION_PLAN_LIST,
    summary: {
      total_members: totalMembers,
      basic_count: basicCount,
      plus_count: plusCount,
      pro_count: proCount,
      ai_adoption_pct:
        totalMembers > 0
          ? Math.round(((plusCount + proCount) / totalMembers) * 100)
          : 0,
      monthly_recurring_revenue: mrr,
      total_ai_analyses_run: totalAiAnalyses,
      total_ai_plans_generated: totalPlans,
      total_ai_rebalances_run: totalRebalances,
      total_basic_checkins: totalBasicCheckins,
      avg_readiness_score: Number(Number(globalRow.avg_readiness ?? 0).toFixed(1)),
    },
    members,
    trends,
  };
}

let ensureNotificationsPromise: Promise<void> | null = null;

async function ensureMemberNotificationsTable(): Promise<void> {
  if (!ensureNotificationsPromise) {
    const sql = getSql();
    ensureNotificationsPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS member_notifications (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          member_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
          trainer_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
          plan_id UUID REFERENCES workout_plans(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          is_read BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_member_notifications_member_unread
          ON member_notifications (member_id, is_read, created_at DESC)
      `;
    })().catch((err) => {
      ensureNotificationsPromise = null;
      throw err;
    });
  }
  await ensureNotificationsPromise;
}

function mapMemberNotificationRow(
  row: Record<string, unknown>
): MemberNotification {
  return {
    id: String(row.id),
    member_id: String(row.member_id),
    trainer_id: row.trainer_id ? String(row.trainer_id) : null,
    trainer_name: row.trainer_name ? String(row.trainer_name) : null,
    plan_id: row.plan_id ? String(row.plan_id) : null,
    title: String(row.title),
    message: String(row.message),
    is_read: Boolean(row.is_read),
    created_at: new Date(String(row.created_at ?? Date.now())).toISOString(),
  };
}

export async function createMemberNotification(params: {
  memberId: string;
  trainerId?: string | null;
  planId?: string | null;
  title: string;
  message: string;
  dedupeSamePlan?: boolean;
}): Promise<MemberNotification> {
  await ensureMemberNotificationsTable();
  const sql = getSql();

  if (params.dedupeSamePlan !== false && params.planId) {
    await sql`
      UPDATE member_notifications
      SET is_read = TRUE
      WHERE member_id = ${params.memberId}
        AND plan_id = ${params.planId}
        AND is_read = FALSE
    `;
  }

  const inserted = (await sql`
    INSERT INTO member_notifications (member_id, trainer_id, plan_id, title, message, is_read)
    VALUES (
      ${params.memberId},
      ${params.trainerId ?? null},
      ${params.planId ?? null},
      ${params.title},
      ${params.message},
      FALSE
    )
    RETURNING id
  `) as Array<{ id: string }>;

  const rows = (await sql`
    SELECT n.*, t.full_name AS trainer_name
    FROM member_notifications n
    LEFT JOIN profiles t ON t.id = n.trainer_id
    WHERE n.id = ${inserted[0].id}
    LIMIT 1
  `) as Array<Record<string, unknown>>;

  return mapMemberNotificationRow(rows[0]);
}

export async function listMemberNotifications(
  memberId: string,
  unreadOnly = false
): Promise<MemberNotification[]> {
  await ensureMemberNotificationsTable();
  const sql = getSql();

  const rows = unreadOnly
    ? ((await sql`
        SELECT n.*, t.full_name AS trainer_name
        FROM member_notifications n
        LEFT JOIN profiles t ON t.id = n.trainer_id
        WHERE n.member_id = ${memberId} AND n.is_read = FALSE
        ORDER BY n.created_at DESC
        LIMIT 20
      `) as Array<Record<string, unknown>>)
    : ((await sql`
        SELECT n.*, t.full_name AS trainer_name
        FROM member_notifications n
        LEFT JOIN profiles t ON t.id = n.trainer_id
        WHERE n.member_id = ${memberId}
        ORDER BY n.created_at DESC
        LIMIT 20
      `) as Array<Record<string, unknown>>);

  return rows.map(mapMemberNotificationRow);
}

export async function markMemberNotificationsRead(params: {
  memberId: string;
  notificationId?: string;
}): Promise<void> {
  await ensureMemberNotificationsTable();
  const sql = getSql();

  if (params.notificationId) {
    await sql`
      UPDATE member_notifications
      SET is_read = TRUE
      WHERE id = ${params.notificationId} AND member_id = ${params.memberId}
    `;
  } else {
    await sql`
      UPDATE member_notifications
      SET is_read = TRUE
      WHERE member_id = ${params.memberId} AND is_read = FALSE
    `;
  }
}
