import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { neon } from "@neondatabase/serverless";
import type { WorkoutRoutineDay } from "../src/types/fitsync";

const OWNER_EMAIL = "anandsirigiri2006@gmail.com";

const SEED_IDS = {
  ADMIN_ANAND: "11111111-1111-4111-8111-111111111101",
  TRAINER_PRIYA: "11111111-1111-4111-8111-111111111102",
  TRAINER_VIKRAM: "11111111-1111-4111-8111-111111111103",
  MEMBER_RAHUL: "11111111-1111-4111-8111-111111111104",
  MEMBER_SNEHA: "11111111-1111-4111-8111-111111111105",
  MEMBER_ARJUN: "11111111-1111-4111-8111-111111111106",
  SCHEDULE_HIIT: "33333333-3333-4333-8333-333333333301",
  SCHEDULE_MOBILITY: "33333333-3333-4333-8333-333333333302",
  SCHEDULE_STRENGTH: "33333333-3333-4333-8333-333333333303",
  SCHEDULE_REHAB_1ON1: "33333333-3333-4333-8333-333333333304",
  PLAN_RAHUL: "44444444-4444-4444-8444-444444444401",
} as const;

function splitSqlStatements(schemaSql: string): string[] {
  const withoutComments = schemaSql
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");

  return withoutComments
    .split(";")
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
}

function futureIso(daysOffset: number, hourUtc: number, durationHours = 1): {
  start: string;
  end: string;
} {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + daysOffset);
  start.setUTCHours(hourUtc, 0, 0, 0);

  const end = new Date(start.getTime() + durationHours * 60 * 60 * 1000);
  return {
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

function pastDateString(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

async function seed() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error(
      "ERROR: DATABASE_URL is missing in .env. Paste your Neon Postgres connection string into .env and try again."
    );
    process.exit(1);
  }

  const sql = neon(databaseUrl);

  console.log("1/5 Applying db/schema.sql to Neon Postgres...");
  const schemaPath = path.resolve(process.cwd(), "db", "schema.sql");
  const schemaContent = fs.readFileSync(schemaPath, "utf8");
  const statements = splitSqlStatements(schemaContent);

  for (const stmt of statements) {
    await sql.query(stmt);
  }

  console.log("2/5 Upserting demo profiles (1 Owner/Admin, 2 Manager-Created Trainers, 3 Members)...");

  // Ensure ONLY the hardcoded owner email holds the 'admin' role
  await sql`
    DELETE FROM profiles
    WHERE role = 'admin' AND LOWER(email) <> LOWER(${OWNER_EMAIL})
  `;

  const trainerDemoHash = await bcrypt.hash("TrainerDemo123!", 10);
  const memberDemoHash = await bcrypt.hash("MemberDemo123!", 10);
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();
  const adminHash = adminPassword ? await bcrypt.hash(adminPassword, 10) : null;

  const profilesData = [
    {
      id: SEED_IDS.ADMIN_ANAND,
      full_name: "Anand Sirigiri",
      email: OWNER_EMAIL,
      role: "admin",
      specialty: null,
      certifications: "FitSync Owner & Center Manager",
      fitness_goal: null,
      injuries: null,
      password_hash: adminHash,
      created_by_admin: false,
    },
    {
      id: SEED_IDS.TRAINER_PRIYA,
      full_name: "Coach Priya",
      email: "priya@fitsync.ai",
      role: "trainer",
      specialty: "Mobility & Weight Loss",
      certifications: "NASM-CPT, FRC Mobility Specialist",
      fitness_goal: null,
      injuries: null,
      password_hash: trainerDemoHash,
      created_by_admin: true,
    },
    {
      id: SEED_IDS.TRAINER_VIKRAM,
      full_name: "Coach Vikram",
      email: "vikram@fitsync.ai",
      role: "trainer",
      specialty: "Strength & HIIT",
      certifications: "CSCS, CrossFit Level 2",
      fitness_goal: null,
      injuries: null,
      password_hash: trainerDemoHash,
      created_by_admin: true,
    },
    {
      id: SEED_IDS.MEMBER_RAHUL,
      full_name: "Rahul Verma",
      email: "rahul.verma@fitsync.ai",
      role: "member",
      specialty: null,
      certifications: null,
      fitness_goal: "Post-Injury Rehab & Core Stability",
      injuries: "Lower back pain",
      experience_level: "Intermediate",
      preferred_days: 3,
      health_notes: "Mild lumbar stiffness; avoid heavy axial spinal loading and bent-over barbell lifts.",
      password_hash: memberDemoHash,
      created_by_admin: false,
      subscription_tier: "pro",
    },
    {
      id: SEED_IDS.MEMBER_SNEHA,
      full_name: "Sneha Nair",
      email: "sneha.nair@fitsync.ai",
      role: "member",
      specialty: null,
      certifications: null,
      fitness_goal: "Fat Loss",
      injuries: "Left knee strain",
      experience_level: "Beginner",
      preferred_days: 3,
      health_notes: "Anterior knee discomfort on jumps or deep lunges; prefers cycling and controlled glute work.",
      password_hash: memberDemoHash,
      created_by_admin: false,
      subscription_tier: "basic",
    },
    {
      id: SEED_IDS.MEMBER_ARJUN,
      full_name: "Arjun Rao",
      email: "arjun.rao@fitsync.ai",
      role: "member",
      specialty: null,
      certifications: null,
      fitness_goal: "Muscle Gain",
      injuries: "None",
      experience_level: "Advanced",
      preferred_days: 4,
      health_notes: "Cleared for progressive compound resistance training.",
      password_hash: memberDemoHash,
      created_by_admin: false,
      subscription_tier: "plus",
    },
  ];

  const resolvedIds = new Map<string, string>();
  for (const p of profilesData) {
    const rows = (await sql`
      INSERT INTO profiles (
        id,
        full_name,
        email,
        role,
        specialty,
        certifications,
        fitness_goal,
        injuries,
        experience_level,
        preferred_days,
        health_notes,
        intake_updated_at,
        password_hash,
        created_by_admin,
        subscription_tier,
        subscription_status
      )
      VALUES (
        ${p.id},
        ${p.full_name},
        ${p.email.toLowerCase()},
        ${p.role},
        ${p.specialty},
        ${p.certifications},
        ${p.fitness_goal},
        ${p.injuries},
        ${"experience_level" in p ? p.experience_level : "Intermediate"},
        ${"preferred_days" in p ? p.preferred_days : 3},
        ${"health_notes" in p ? p.health_notes : null},
        ${p.role === "member" ? new Date().toISOString() : null},
        ${p.password_hash},
        ${p.created_by_admin},
        ${"subscription_tier" in p ? p.subscription_tier : "basic"},
        'active'
      )
      ON CONFLICT (email) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        role = EXCLUDED.role,
        specialty = EXCLUDED.specialty,
        certifications = EXCLUDED.certifications,
        fitness_goal = EXCLUDED.fitness_goal,
        injuries = EXCLUDED.injuries,
        experience_level = EXCLUDED.experience_level,
        preferred_days = EXCLUDED.preferred_days,
        health_notes = EXCLUDED.health_notes,
        intake_updated_at = COALESCE(profiles.intake_updated_at, EXCLUDED.intake_updated_at),
        password_hash = COALESCE(EXCLUDED.password_hash, profiles.password_hash),
        created_by_admin = EXCLUDED.created_by_admin,
        subscription_tier = EXCLUDED.subscription_tier,
        subscription_status = 'active'
      RETURNING id
    `) as Array<{ id: string }>;
    resolvedIds.set(p.email, rows[0].id);
  }

  const priyaId = resolvedIds.get("priya@fitsync.ai")!;
  const vikramId = resolvedIds.get("vikram@fitsync.ai")!;
  const rahulId = resolvedIds.get("rahul.verma@fitsync.ai")!;
  const snehaId = resolvedIds.get("sneha.nair@fitsync.ai")!;
  const arjunId = resolvedIds.get("arjun.rao@fitsync.ai")!;

  console.log("3/5 Seeding trainer assignments...");
  const assignments = [
    { memberId: rahulId, trainerId: priyaId },
    { memberId: snehaId, trainerId: priyaId },
    { memberId: arjunId, trainerId: vikramId },
  ];

  for (const a of assignments) {
    await sql`
      INSERT INTO trainer_assignments (member_id, trainer_id)
      VALUES (${a.memberId}, ${a.trainerId})
      ON CONFLICT (member_id, trainer_id) DO NOTHING
    `;
  }

  console.log("4/5 Seeding 4 upcoming schedule slots and sample bookings...");
  const slot1 = futureIso(1, 7, 1);
  const slot2 = futureIso(1, 9, 1);
  const slot3 = futureIso(2, 17, 1);
  const slot4 = futureIso(3, 10, 1);

  const schedulesData = [
    {
      id: SEED_IDS.SCHEDULE_HIIT,
      trainer_id: vikramId,
      title: "Morning HIIT Blast",
      category: "Group Class",
      zone: "Studio A",
      start_time: slot1.start,
      end_time: slot1.end,
      max_capacity: 12,
    },
    {
      id: SEED_IDS.SCHEDULE_MOBILITY,
      trainer_id: priyaId,
      title: "Spine-Safe Mobility & Core",
      category: "Rehab",
      zone: "Recovery Pod",
      start_time: slot2.start,
      end_time: slot2.end,
      max_capacity: 6,
    },
    {
      id: SEED_IDS.SCHEDULE_STRENGTH,
      trainer_id: vikramId,
      title: "Strength & Hypertrophy Pod",
      category: "Group Class",
      zone: "Strength Floor",
      start_time: slot3.start,
      end_time: slot3.end,
      max_capacity: 2,
    },
    {
      id: SEED_IDS.SCHEDULE_REHAB_1ON1,
      trainer_id: priyaId,
      title: "1-on-1 Joint Mobility Coaching",
      category: "1-on-1 Session",
      zone: "Recovery Pod",
      start_time: slot4.start,
      end_time: slot4.end,
      max_capacity: 1,
    },
  ];

  for (const s of schedulesData) {
    await sql`
      INSERT INTO schedules (id, trainer_id, title, category, zone, start_time, end_time, max_capacity)
      VALUES (${s.id}, ${s.trainer_id}, ${s.title}, ${s.category}, ${s.zone}, ${s.start_time}, ${s.end_time}, ${s.max_capacity})
      ON CONFLICT (id) DO UPDATE SET
        trainer_id = EXCLUDED.trainer_id,
        title = EXCLUDED.title,
        category = EXCLUDED.category,
        zone = EXCLUDED.zone,
        start_time = EXCLUDED.start_time,
        end_time = EXCLUDED.end_time,
        max_capacity = EXCLUDED.max_capacity
    `;
  }

  // Idempotent seed bookings: insert only if member has no active booking for that schedule
  const bookingsData = [
    { scheduleId: SEED_IDS.SCHEDULE_HIIT, memberId: arjunId, status: "booked" },
    { scheduleId: SEED_IDS.SCHEDULE_MOBILITY, memberId: rahulId, status: "booked" },
    { scheduleId: SEED_IDS.SCHEDULE_MOBILITY, memberId: snehaId, status: "booked" },
    { scheduleId: SEED_IDS.SCHEDULE_STRENGTH, memberId: arjunId, status: "booked" },
    { scheduleId: SEED_IDS.SCHEDULE_STRENGTH, memberId: rahulId, status: "booked" },
    { scheduleId: SEED_IDS.SCHEDULE_STRENGTH, memberId: snehaId, status: "waitlisted" },
  ];

  for (const b of bookingsData) {
    await sql`
      INSERT INTO bookings (schedule_id, member_id, status)
      SELECT ${b.scheduleId}, ${b.memberId}, ${b.status}
      WHERE NOT EXISTS (
        SELECT 1 FROM bookings
        WHERE schedule_id = ${b.scheduleId}
          AND member_id = ${b.memberId}
          AND status IN ('booked', 'waitlisted')
      )
    `;
  }

  console.log("5/5 Seeding Rahul's published workout plan and sample readiness logs...");
  const rahulRoutines: WorkoutRoutineDay[] = [
    {
      day: "Monday",
      focus: "Core Stability & Upper Pull (Spine-Safe)",
      is_recovery_adjusted: false,
      exercises: [
        {
          id: "mon-ex-1",
          name: "McGill Bird-Dog",
          sets: 3,
          reps: "10 per side",
          rest_seconds: 45,
          form_cue: "Brace core gently and keep pelvis level without arching the lower back.",
          completed: true,
        },
        {
          id: "mon-ex-2",
          name: "Chest-Supported Dumbbell Row",
          sets: 3,
          reps: "12",
          rest_seconds: 60,
          form_cue: "Keep chest pressed firmly into bench pad to eliminate lumbar shear.",
          completed: true,
        },
        {
          id: "mon-ex-3",
          name: "Dead Bug Hold",
          sets: 3,
          reps: "8 per side",
          rest_seconds: 45,
          form_cue: "Press lower back softly into the floor while extending opposite arm and leg.",
          completed: false,
        },
      ],
    },
    {
      day: "Wednesday",
      focus: "Glute Activation & Supported Lower Body",
      is_recovery_adjusted: false,
      exercises: [
        {
          id: "wed-ex-1",
          name: "Glute Bridge with Band",
          sets: 3,
          reps: "15",
          rest_seconds: 60,
          form_cue: "Drive through heels and squeeze glutes at top without hyperextending lumbar spine.",
          completed: false,
        },
        {
          id: "wed-ex-2",
          name: "Split-Stance Cable Press",
          sets: 3,
          reps: "12",
          rest_seconds: 60,
          form_cue: "Maintain stacked ribs over pelvis and neutral spine throughout press.",
          completed: false,
        },
        {
          id: "wed-ex-3",
          name: "Pallof Press Anti-Rotation",
          sets: 3,
          reps: "10 per side",
          rest_seconds: 45,
          form_cue: "Resist torso twist and exhale steadily on full arm extension.",
          completed: false,
        },
      ],
    },
    {
      day: "Friday",
      focus: "Upper Push & Thoracic Mobility",
      is_recovery_adjusted: false,
      exercises: [
        {
          id: "fri-ex-1",
          name: "Incline Dumbbell Bench Press",
          sets: 3,
          reps: "10",
          rest_seconds: 75,
          form_cue: "Plant feet solidly and keep shoulder blades retracted against the bench.",
          completed: false,
        },
        {
          id: "fri-ex-2",
          name: "Side Plank from Knees",
          sets: 3,
          reps: "30 sec per side",
          rest_seconds: 45,
          form_cue: "Align ear, shoulder, hip, and knee in one clean line.",
          completed: false,
        },
        {
          id: "fri-ex-3",
          name: "Cat-Cow Thoracic Flow",
          sets: 2,
          reps: "10 slow cycles",
          rest_seconds: 30,
          form_cue: "Move smoothly through mid-back without forcing end-range lumbar flexion.",
          completed: false,
        },
      ],
    },
  ];

  await sql`
    INSERT INTO workout_plans (id, member_id, trainer_id, plan_title, week_number, routines, status)
    VALUES (
      ${SEED_IDS.PLAN_RAHUL},
      ${rahulId},
      ${priyaId},
      ${"Spine-Safe Strength & Mobility Split"},
      ${1},
      ${JSON.stringify(rahulRoutines)}::jsonb,
      ${"published"}
    )
    ON CONFLICT (id) DO UPDATE SET
      member_id = EXCLUDED.member_id,
      trainer_id = EXCLUDED.trainer_id,
      plan_title = EXCLUDED.plan_title,
      week_number = EXCLUDED.week_number,
      routines = EXCLUDED.routines,
      status = EXCLUDED.status,
      updated_at = NOW()
  `;

  // Ensure deterministic seed readiness logs for the past few days without duplicating on re-seed
  const readinessSeed = [
    {
      memberId: rahulId,
      logDate: pastDateString(3),
      sleepScore: 4,
      sorenessScore: 2,
      trainerNotified: false,
      medicalCondition: "Lower back pain",
      issueDescription: "Mild morning stiffness only",
      avoidWorkouts: [],
      recoveryTips: [
        "Maintain neutral spine alignment during hip hinges.",
        "Start every session with 5 minutes of diaphragmatic core bracing.",
      ],
      note: "Good sleep and low lumbar stiffness; cleared for full spine-safe session.",
    },
    {
      memberId: rahulId,
      logDate: pastDateString(2),
      sleepScore: 3,
      sorenessScore: 3,
      trainerNotified: false,
      medicalCondition: "Lower back pain",
      issueDescription: null,
      avoidWorkouts: [],
      recoveryTips: [],
      note: "Moderate muscle fatigue; maintained controlled tempo.",
    },
    {
      memberId: rahulId,
      logDate: pastDateString(1),
      sleepScore: 4,
      sorenessScore: 2,
      trainerNotified: false,
      medicalCondition: "Lower back pain",
      issueDescription: null,
      avoidWorkouts: [],
      recoveryTips: [],
      note: "Feeling stable after McGill Big 3 warm-up.",
    },
    {
      memberId: snehaId,
      logDate: pastDateString(1),
      sleepScore: 2,
      sorenessScore: 4,
      trainerNotified: true,
      medicalCondition: "Knee / Ligament Strain",
      issueDescription: "Left knee tenderness climbing stairs after yesterday walk.",
      avoidWorkouts: [
        {
          name: "Box Jumps & Plyometrics",
          body_part: "Left Patellar Tendon",
          reason: "High landing deceleration forces overload irritated knee tendons.",
          picture_key: "high_impact_jumping",
        },
        {
          name: "Deep Barbell Forward Lunges",
          body_part: "Anterior Knee Joint",
          reason: "Deep knee flexion under load spikes patellofemoral shear stress.",
          picture_key: "deep_knee_shear",
        },
      ],
      recoveryTips: [
        "Keep shins vertical on bridges and avoid deep knee flexion beyond 60 degrees.",
        "Apply 10-12 minutes of cold compress post-session if mild swelling appears.",
        "Prioritize 7.5+ hours of sleep and collagen-rich hydration for tendon repair.",
      ],
      note: "Auto-notified Coach Priya: Knee strain + low sleep (2/5). Swapped to low-impact upper & glute bridges.",
    },
    {
      memberId: arjunId,
      logDate: pastDateString(1),
      sleepScore: 5,
      sorenessScore: 2,
      trainerNotified: false,
      medicalCondition: "None",
      issueDescription: null,
      avoidWorkouts: [],
      recoveryTips: [],
      note: "Peak readiness for progressive overload session.",
    },
  ];

  for (const r of readinessSeed) {
    await sql`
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
        ai_adjustment_note
      )
      SELECT
        ${r.memberId},
        ${r.logDate}::date,
        ${r.sleepScore},
        ${r.sorenessScore},
        ${r.trainerNotified},
        ${r.medicalCondition},
        ${r.issueDescription},
        ${JSON.stringify(r.avoidWorkouts)}::jsonb,
        ${JSON.stringify(r.recoveryTips)}::jsonb,
        ${r.note}
      WHERE NOT EXISTS (
        SELECT 1 FROM readiness_logs
        WHERE member_id = ${r.memberId} AND log_date = ${r.logDate}::date
      )
    `;
  }

  console.log("6/6 Seeding member subscription plans in INR (Basic ₹299, Plus ₹1,000, Pro ₹2,000)...");
  const subsSeed = [
    { memberId: rahulId, tier: "pro", amount: 2000, aiCredits: 5, monthsAgo: 3 },
    { memberId: snehaId, tier: "basic", amount: 299, aiCredits: 0, monthsAgo: 2 },
    { memberId: arjunId, tier: "plus", amount: 1000, aiCredits: 3, monthsAgo: 1 },
  ] as const;

  for (const sub of subsSeed) {
    await sql`
      UPDATE subscriptions
      SET status = 'cancelled', updated_at = NOW()
      WHERE member_id = ${sub.memberId} AND status = 'active' AND plan_tier <> ${sub.tier}
    `;

    await sql`
      UPDATE subscriptions
      SET monthly_amount = ${sub.amount}
      WHERE member_id = ${sub.memberId} AND status = 'active' AND plan_tier = ${sub.tier}
    `;

    await sql`
      INSERT INTO subscriptions (member_id, plan_tier, status, monthly_amount, ai_credits_used, started_at, updated_at)
      SELECT
        ${sub.memberId},
        ${sub.tier},
        'active',
        ${sub.amount},
        ${sub.aiCredits},
        NOW() - (${sub.monthsAgo}::int * INTERVAL '1 month'),
        NOW()
      WHERE NOT EXISTS (
        SELECT 1 FROM subscriptions WHERE member_id = ${sub.memberId} AND status = 'active'
      )
    `;
  }

  // Ensure historical Basic (₹299) -> Pro (₹2,000) upgrade trail for trend graph
  await sql`
    INSERT INTO subscriptions (member_id, plan_tier, status, monthly_amount, ai_credits_used, started_at, updated_at)
    SELECT
      ${rahulId},
      'basic',
      'cancelled',
      299,
      0,
      NOW() - INTERVAL '4 months',
      NOW() - INTERVAL '3 months'
    WHERE NOT EXISTS (
      SELECT 1 FROM subscriptions
      WHERE member_id = ${rahulId} AND status = 'cancelled' AND plan_tier = 'basic'
    )
  `;

  console.log("7/7 Seeding initial personalized recovery & nutrition diet plans...");
  const dietSeeds = [
    {
      memberId: rahulId,
      medicalCondition: "Lower back pain",
      dietPreference: "Balanced High-Protein",
      dailyCalories: 2150,
      proteinG: 135,
      carbsG: 220,
      fatsG: 72,
      hydrationLiters: 3.2,
      conditionFocusNote:
        "Anti-inflammatory omega-3, turmeric/curcumin, magnesium, and high leucine protein to soothe lumbar tissue and support core muscle endurance without weight gain.",
      meals: [
        {
          meal_time: "Breakfast (8:00 AM)",
          title: "Anti-Inflammatory Oats & Egg White Scramble",
          items: "Rolled oats with walnuts & chia seeds + 3 boiled egg whites + turmeric ginger green tea",
          calories: 480,
          protein_g: 30,
          healing_benefit: "Omega-3 fatty acids & curcumin lower spinal nerve inflammation",
        },
        {
          meal_time: "Lunch (1:30 PM)",
          title: "Grilled Paneer / Fish Bowl with Quinoa",
          items: "150g grilled paneer or salmon, 1 cup quinoa, steamed broccoli, spinach & olive oil",
          calories: 650,
          protein_g: 42,
          healing_benefit: "Vitamin D + Magnesium support bone matrix & muscle relaxation",
        },
        {
          meal_time: "Recovery Snack (5:00 PM)",
          title: "Greek Yogurt & Citrus Collagen Smoothie",
          items: "200g curd/Greek yogurt, soaked almonds, berries & flaxseed",
          calories: 320,
          protein_g: 24,
          healing_benefit: "Vitamin C & amino acids aid ligament and disc matrix synthesis",
        },
        {
          meal_time: "Dinner (8:00 PM)",
          title: "Light Moong Dal Khichdi & Stir-Fried Veggies",
          items: "Lentil rice bowl with bell peppers, sauteed tofu/chicken breast & ginger-garlic",
          calories: 700,
          protein_g: 39,
          healing_benefit: "Easy-to-digest night recovery meal supporting restful sleep",
        },
      ],
      foodsToInclude: ["Salmon / Chia / Walnuts (Omega-3)", "Turmeric + Black Pepper", "Spinach & Leafy Greens (Magnesium)", "Curd, Paneer & Lentils", "Citrus Fruits & Bell Peppers"],
      foodsToAvoid: ["Deep-fried street snacks (pro-inflammatory trans fats)", "Refined sugary drinks", "Excess caffeine late evening (disrupts sleep recovery)"],
    },
    {
      memberId: snehaId,
      medicalCondition: "Left knee strain",
      dietPreference: "Vegetarian",
      dailyCalories: 1750,
      proteinG: 105,
      carbsG: 185,
      fatsG: 58,
      hydrationLiters: 3.0,
      conditionFocusNote:
        "Calorie-controlled fat loss paired with Vitamin C, plant protein, and anti-inflammatory polyphenols to reduce patellar tendon stress and swelling.",
      meals: [
        {
          meal_time: "Breakfast (8:00 AM)",
          title: "Moong Chilla with Mint Chutney & Seeds",
          items: "2 savory green moong dal crepes stuffed with grated paneer + flaxseeds",
          calories: 410,
          protein_g: 25,
          healing_benefit: "Steady blood sugar + joint-friendly plant protein",
        },
        {
          meal_time: "Lunch (1:30 PM)",
          title: "High-Protein Chickpea & Roasted Veggie Thali",
          items: "1 cup chana masala, 2 multigrain phulkas, cucumber raita & fresh salad",
          calories: 560,
          protein_g: 32,
          healing_benefit: "High fiber sustains deficit; yogurt probiotics support recovery",
        },
        {
          meal_time: "Evening Snack (5:00 PM)",
          title: "Amla / Orange & Roasted Makhana",
          items: "Fresh citrus fruit + 1 bowl roasted fox nuts + green tea",
          calories: 240,
          protein_g: 10,
          healing_benefit: "Rich Vitamin C directly aids collagen tendon repair",
        },
        {
          meal_time: "Dinner (8:00 PM)",
          title: "Tofu & Mixed Vegetable Clear Broth Bowl",
          items: "150g sautéed tofu, zucchini, carrots & cauliflower rice with garlic-ginger",
          calories: 540,
          protein_g: 38,
          healing_benefit: "Light low-sodium evening meal helps minimize knee joint fluid retention",
        },
      ],
      foodsToInclude: ["Amla, Oranges & Guava (Vitamin C)", "Moong Dal, Paneer & Tofu", "Ginger & Pineapple (natural anti-inflammatory)", "Almonds & Pumpkin Seeds"],
      foodsToAvoid: ["High-sodium packaged chips (worsens joint swelling)", "Sugary bakery pastries", "Heavy late-night dairy desserts"],
    },
    {
      memberId: arjunId,
      medicalCondition: "None",
      dietPreference: "Balanced High-Protein",
      dailyCalories: 2650,
      proteinG: 165,
      carbsG: 310,
      fatsG: 80,
      hydrationLiters: 3.5,
      conditionFocusNote:
        "Hypertrophy surplus focusing on timed peri-workout complex carbohydrates and complete protein for lean muscle accretion.",
      meals: [
        {
          meal_time: "Breakfast (7:30 AM)",
          title: "Protein Oats & Whole Eggs",
          items: "80g oats, 1 banana, 2 tbsp peanut butter + 4 boiled eggs",
          calories: 680,
          protein_g: 38,
          healing_benefit: "Sustained morning amino acid availability",
        },
        {
          meal_time: "Lunch (1:00 PM)",
          title: "Herb Chicken / Soya Rice Power Bowl",
          items: "200g grilled chicken or soya chunks, brown rice, black beans & avocado",
          calories: 820,
          protein_g: 56,
          healing_benefit: "Replenishes muscle glycogen for strength progression",
        },
        {
          meal_time: "Post-Workout (6:00 PM)",
          title: "Whey / Pea Protein Shake + Banana",
          items: "1.5 scoops protein powder blended with cold water & 1 ripe banana",
          calories: 340,
          protein_g: 36,
          healing_benefit: "Rapid post-training muscle protein synthesis",
        },
        {
          meal_time: "Dinner (8:30 PM)",
          title: "Grilled Fish / Paneer with Sweet Potato",
          items: "180g protein source, roasted sweet potato & steamed green beans",
          calories: 810,
          protein_g: 35,
          healing_benefit: "Complex carbs & potassium aid overnight recovery",
        },
      ],
      foodsToInclude: ["Eggs, Chicken / Soya / Paneer", "Sweet Potatoes & Brown Rice", "Avocado & Olive Oil", "Bananas & Berries"],
      foodsToAvoid: ["Alcohol around heavy lift days", "Skipping post-workout protein window"],
    },
  ];

  for (const d of dietSeeds) {
    await sql`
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
        ${d.memberId},
        ${d.medicalCondition},
        ${d.dietPreference},
        ${d.dailyCalories},
        ${d.proteinG},
        ${d.carbsG},
        ${d.fatsG},
        ${d.hydrationLiters},
        ${d.conditionFocusNote},
        ${JSON.stringify(d.meals)}::jsonb,
        ${JSON.stringify(d.foodsToInclude)}::jsonb,
        ${JSON.stringify(d.foodsToAvoid)}::jsonb,
        NOW()
      )
      ON CONFLICT (member_id) DO NOTHING
    `;
  }

  console.log("8/8 Seeding initial coach-to-member notification if empty...");
  await sql`
    INSERT INTO member_notifications (member_id, trainer_id, plan_id, title, message, is_read)
    SELECT
      ${rahulId},
      ${priyaId},
      ${SEED_IDS.PLAN_RAHUL},
      'Workout Plan Published by Coach Priya: "Spine-Safe Strength & Mobility Split"',
      'Coach Priya published your 3-day injury-safe split avoiding axial spinal loading. Tap View Plan below to begin!',
      FALSE
    WHERE NOT EXISTS (
      SELECT 1 FROM member_notifications WHERE member_id = ${rahulId}
    )
  `;

  console.log("FitSync AI database schema applied and demo data seeded successfully!");
}

seed().catch((error) => {
  console.error("Failed to seed FitSync AI database:", error);
  process.exit(1);
});
