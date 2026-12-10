# FitSync AI — Setup & Stitch Integration Guide

FitSync AI separates all Neon Serverless Postgres queries, Gemini `gemini-3.5-flash-lite` AI calls, and business logic behind Next.js App Router API routes (`src/app/api/*`), paired with a typed client service layer (`src/services/*`), React Context (`src/context/RoleContext.tsx`), and React hooks (`src/hooks/*`).

---

## 1. Configure Environment Variables (`.env`)

Open the root `.env` file (created for you next to `package.json`) and paste your credentials:

```env
# Neon Serverless Postgres connection string (from Neon Console -> Connect)
DATABASE_URL="postgresql://<user>:<password>@<ep-host>.aws.neon.tech/<dbname>?sslmode=require"

# Google AI Studio API Key (from https://aistudio.google.com/apikey)
GEMINI_API_KEY="AIza..."
```

> **Security Note:** Neither `DATABASE_URL` nor `GEMINI_API_KEY` has a `NEXT_PUBLIC_` prefix. All Neon queries (`src/lib/db.ts`, `src/lib/queries.ts`) and Gemini API calls (`src/lib/gemini.ts`) run strictly on the server inside API routes.

---

## 2. Create Neon Tables & Seed Demo Data

Run the idempotent schema + seed script:

```bash
npx tsx db/seed.ts
```

*(Equivalent script: `npm run db:seed`)*

This reads `.env`, executes [`db/schema.sql`](db/schema.sql) to create all 6 tables (`profiles`, `trainer_assignments`, `schedules`, `bookings`, `workout_plans`, `readiness_logs`), and seeds:
- **1 Admin:** `Anand Kumar`
- **2 Trainers:** `Coach Priya` (`Mobility & Weight Loss`), `Coach Vikram` (`Strength & HIIT`)
- **3 Members:** `Rahul Verma` (`Lower back pain`), `Sneha Nair` (`Left knee strain`), `Arjun Rao` (`None`)
- **Active Trainer Assignments**, **4 Upcoming Schedule Slots** (including a full + waitlisted slot), **1 Published Workout Plan** for Rahul, and **Sample Readiness Logs**.

Start the development server:

```bash
npm run dev
```

Visit `http://localhost:3000` to verify endpoints using the minimal unstyled wireframe test page (`src/components/WireframeVerifier.tsx`) before dropping in your Stitch UI screens.

---

## 3. React Hooks & Service Signatures (For Binding Stitch UI)

Wrap your root layout (`src/app/layout.tsx`, already wired) with `<RoleProvider>`, then import hooks from `@/hooks` or services from `@/services` in any `"use client"` Stitch component.

### `useDemoRole` (`src/context/RoleContext.tsx`)

```ts
import { useDemoRole } from "@/hooks";

const {
  activeProfile,   // Profile | null — currently active Admin, Trainer, or Member
  activeRole,      // "admin" | "trainer" | "member"
  profiles,        // Profile[] — all profiles loaded from GET /api/profiles
  profilesByRole,  // Record<"admin" | "trainer" | "member", Profile[]>
  loading,         // boolean
  error,           // string | null
  switchRole,      // (role: "admin" | "trainer" | "member", profileId?: string) => void
  switchProfile,   // (profileId: string) => void
  refreshProfiles, // () => Promise<void>
} = useDemoRole();
```

### `useSchedules` (`src/hooks/useSchedules.ts`)

```ts
import { useSchedules } from "@/hooks";

const {
  schedules,     // ScheduleWithDetails[] (includes booked_count, waitlisted_count, spots_remaining, is_full, my_booking_status, bookings)
  loading,       // boolean
  mutating,      // boolean
  error,         // string | null (populated with 409 conflict reason if trainer or zone overlaps)
  lastMessage,   // string | null (e.g. waitlist / promotion confirmation)
  refetch,       // () => Promise<void>
  createSchedule,// (input: CreateScheduleInput) => Promise<ScheduleWithDetails>
  bookSession,   // (scheduleId: string, memberId?: string) => Promise<BookSessionResult>
  cancelBooking, // (input: { bookingId?: string; scheduleId?: string; memberId?: string }) => Promise<CancelBookingResult>
  clearError,    // () => void
} = useSchedules(options?: {
  memberId?: string;        // Defaults to activeProfile.id when activeRole === "member"
  trainerId?: string;
  includeBookings?: boolean;
  autoFetch?: boolean;
});
```

### `useWorkoutPlan` (`src/hooks/useWorkoutPlan.ts`)

```ts
import { useWorkoutPlan } from "@/hooks";

const {
  plans,         // WorkoutPlan[]
  activePlan,    // WorkoutPlan | null (latest published plan, or latest draft)
  stats,         // WorkoutStats | null (adherence_percentage, day_breakdown, weekly_readiness, trainer_alerts)
  loading,       // boolean
  mutating,      // boolean
  error,         // string | null
  alertBanner,   // string | null (auto-populated when rebalance triggers recovery mode)
  refetch,       // () => Promise<void>
  generatePlan,  // (input: Omit<GenerateWorkoutPlanInput, "memberId"> & { memberId?: string }) => Promise<WorkoutPlan>
  rebalance,     // (input: Omit<RebalanceWorkoutInput, "memberId"> & { memberId?: string }) => Promise<RebalanceWorkoutResult>
  toggleExercise,// (day: string, exerciseId: string, completed?: boolean, planId?: string) => Promise<void>
  updatePlan,    // (input: UpdateWorkoutPlanInput) => Promise<WorkoutPlan>
  publishPlan,   // (planId?: string) => Promise<WorkoutPlan>
  clearAlert,    // () => void
  clearError,    // () => void
} = useWorkoutPlan(memberId?: string); // Defaults to activeProfile.id when activeRole === "member"
```

### Additional Directory Hooks (`src/hooks/useMembers.ts`, `src/hooks/useTrainers.ts`)

```ts
import { useMembers, useTrainers } from "@/hooks";

const { members, addMember, editMember, removeMember, assignMemberTrainer, refetch } = useMembers();
const { trainers, alerts, addTrainer, assignMember, refetch } = useTrainers();
```

### Standalone Service Functions (`src/services/`)

If you want to trigger mutations directly outside hooks (or in custom handlers):

```ts
import {
  generateWorkoutPlan,
  rebalanceWorkout,
  bookSession,
} from "@/services";

// 1. Generate safe, injury-aware workout plan via Gemini 3.5 Flash-Lite
const plan = await generateWorkoutPlan({
  memberId: string,
  trainerId: string,
  fitnessGoal: string,
  injuries: string,
  fitnessLevel: "Beginner" | "Intermediate" | "Advanced" | string,
  daysPerWeek: number,
  planTitle?: string,
  status?: "draft" | "published", // defaults to "draft"
});
// -> Promise<WorkoutPlan>

// 2. Fatigue & Soreness Auto-Rebalancer (triggers Gemini swap when sorenessScore >= 4 or sleepScore <= 2)
const rebalanceResult = await rebalanceWorkout({
  memberId: string,
  sleepScore: number,    // 1..5
  sorenessScore: number, // 1..5
  dayName?: string,      // optional day override; defaults to next incomplete day
  notes?: string,
});
// -> Promise<{ rebalanced, alert_banner, trainer_notified, readiness_log, workout_plan, adjusted_day }>

// 3. Live Capacity Booking Engine (auto-books or auto-waitlists if full)
const bookingResult = await bookSession(scheduleId: string, memberId: string);
// -> Promise<{ booking, message, was_waitlisted }>
```

---

## 4. Server API Route Reference

| Method & Path | Purpose |
|---|---|
| `GET /api/health` | Verifies `.env` configuration & Neon DB ping |
| `GET /api/profiles?role=` | Lists seeded/live profiles for `useDemoRole()` |
| `GET / POST / PATCH / DELETE /api/members` | Member CRUD with assigned trainer metadata |
| `GET / POST /api/trainers` | Trainer listing (with counts) & creation |
| `POST /api/trainers/assign` | Assigns/reassigns a trainer to a member |
| `GET / POST /api/schedules` | Lists schedules & creates slots with HTTP 409 trainer/zone conflict detection |
| `POST /api/bookings` | Books session or auto-assigns `'waitlisted'` when at `max_capacity` |
| `PATCH /api/bookings/cancel` | Cancels booking & promotes earliest `'waitlisted'` member to `'booked'` |
| `POST /api/ai/generate-plan` | Calls `gemini-3.5-flash-lite` structured JSON output & saves plan |
| `POST /api/ai/rebalance-workout` | Logs readiness & auto-rebalances routine if `soreness >= 4` or `sleep <= 2` |
| `GET / PATCH /api/workouts` | Lists plans & allows trainers to edit/publish routines |
| `PATCH /api/workouts/toggle-exercise` | Toggles `completed` on an exercise in JSONB & returns updated stats |
| `GET /api/workouts/stats?memberId=` | Returns adherence %, day breakdown, weekly readiness, and trainer alerts |
