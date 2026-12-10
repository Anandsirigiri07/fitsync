# FitSync AI — Setup, Authentication & Stitch Integration Guide

FitSync AI separates all Neon Serverless Postgres queries, Gemini `gemini-3.5-flash-lite` AI calls, Auth.js v5 session/RBAC enforcement, and business logic behind Next.js App Router API routes (`src/app/api/*`), paired with a typed client service layer (`src/services/*`) and React hooks (`src/hooks/*`).

---

## 1. Configure Environment Variables (`.env`)

Open the root `.env` file and paste your credentials:

```env
# 1. Neon Serverless Postgres connection string (Neon Console -> Connect)
DATABASE_URL="postgresql://<user>:<password>@<ep-host>.aws.neon.tech/<dbname>?sslmode=require"

# 2. Google AI Studio API Key (https://aistudio.google.com/apikey)
GEMINI_API_KEY="AIza..."

# 3. Auth.js (NextAuth v5) Secret — generate with: npx auth secret (or `openssl rand -base64 32`)
AUTH_SECRET="your-random-32-plus-char-secret"

# 4. Google OAuth 2.0 Credentials (Google Cloud Console -> APIs & Services -> Credentials -> OAuth 2.0 Client ID)
GOOGLE_CLIENT_ID="1234567890-xxxx.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="GOCSPX-xxxxxxxxxxxx"
```

### Google Cloud Console OAuth Redirect URI
When creating your Web Application OAuth 2.0 Client ID in Google Cloud Console:
- **Authorized JavaScript origins:** `http://localhost:3000` (and your production Vercel domain)
- **Authorized redirect URIs:**
  - `http://localhost:3000/api/auth/callback/google`
  - `https://<your-production-domain>/api/auth/callback/google`

> **Optional Owner Email/Password Login:** By default, `anandsirigiri2006@gmail.com` signs in via **Continue with Google** (with `password_hash` left `NULL`). If you also want to test email/password login as the Owner locally, set `SEED_ADMIN_PASSWORD="YourPassword"` in `.env` before running `npx tsx db/seed.ts`.

---

## 2. Apply Neon Schema & Seed Demo Data

Run the idempotent schema + seed command:

```bash
npx tsx db/seed.ts
```

This applies [`db/schema.sql`](db/schema.sql) (including `password_hash` and `created_by_admin` on `profiles`) and seeds:
- **Sole Owner / Center Manager (`admin`):** `anandsirigiri2006@gmail.com` (`Anand Sirigiri`)
- **Manager-Created Trainers (`trainer`, `created_by_admin = TRUE`):**
  - `priya@fitsync.ai` / `TrainerDemo123!` (`Coach Priya` — Mobility & Weight Loss)
  - `vikram@fitsync.ai` / `TrainerDemo123!` (`Coach Vikram` — Strength & HIIT)
- **Sample Members (`member`):**
  - `rahul.verma@fitsync.ai` / `MemberDemo123!` (`Rahul Verma` — Lower back pain)
  - `sneha.nair@fitsync.ai` / `MemberDemo123!` (`Sneha Nair` — Left knee strain)
  - `arjun.rao@fitsync.ai` / `MemberDemo123!` (`Arjun Rao` — None)

Start the development server:

```bash
npm run dev
```

Visit `http://localhost:3000/login` to sign in via Google OAuth, Email/Password, Member Registration, or the Demo Quick-Fill helper.

---

## 3. Locked RBAC & Portal Routing Rules

1. **Owner / Center Manager (`/admin`):** Only `anandsirigiri2006@gmail.com` is allowed to hold `role = 'admin'`. Signing in via Google or email on either login tab automatically upserts `role = 'admin'` and routes to `/admin`.
2. **Trainers (`/trainer`):** Public trainer registration is blocked. Trainers must be pre-created/whitelisted by the logged-in Owner via `POST /api/admin/create-trainer`. Unlisted emails attempting login on the Trainer tab receive: *"Access Denied: Trainer accounts can only be created by the Center Manager."*
3. **Members (`/member`):** All other Google OAuth sign-ins or public registrations default to `role = 'member'` and route to `/member`. Both `src/proxy.ts` and Server Component guards (`requirePortalSession`) enforce strict portal redirects.

---

## 4. React Hooks & Service Signatures (For Binding Stitch UI)

The root layout (`src/app/layout.tsx`) wraps your app in `<AuthProviders>` (`SessionProvider` + `RoleProvider`). Import hooks from `@/hooks` and standalone services from `@/services`.

### `useAuth` (`src/hooks/useAuth.ts`)

```ts
import { useAuth } from "@/hooks";

const {
  user,                  // { id, email, name, role, image } | null
  role,                  // "admin" | "trainer" | "member" | null
  status,                // "loading" | "authenticated" | "unauthenticated"
  isLoading,             // boolean
  isAuthenticated,       // boolean
  signInWithGoogle,      // (intent?: "member" | "trainer", callbackUrl?: string) => Promise<void>
  signInWithCredentials, // ({ email, password, loginRole?, callbackUrl? }) => Promise<AuthActionResult>
  registerMember,        // ({ full_name, email, password, fitness_goal?, injuries? }) => Promise<AuthActionResult>
  signOut,               // (callbackUrl?: string) => Promise<void>
  refreshSession,        // () => Promise<void>
} = useAuth();
```

### `useSchedules` (`src/hooks/useSchedules.ts`)

```ts
import { useSchedules } from "@/hooks";

const {
  schedules,     // ScheduleWithDetails[]
  loading,       // boolean
  mutating,      // boolean
  error,         // string | null (409 trainer/zone conflict message if any)
  lastMessage,   // string | null
  refetch,       // () => Promise<void>
  createSchedule,// (input: CreateScheduleInput) => Promise<ScheduleWithDetails>
  bookSession,   // (scheduleId: string, memberId?: string) => Promise<BookSessionResult>
  cancelBooking, // (input: { bookingId?: string; scheduleId?: string; memberId?: string }) => Promise<CancelBookingResult>
  clearError,    // () => void
} = useSchedules(options?: {
  memberId?: string;        // Defaults to authenticated user's id when role === "member"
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
  activePlan,    // WorkoutPlan | null
  stats,         // WorkoutStats | null
  loading,       // boolean
  mutating,      // boolean
  error,         // string | null
  alertBanner,   // string | null
  refetch,       // () => Promise<void>
  generatePlan,  // (input) => Promise<WorkoutPlan>
  rebalance,     // (input) => Promise<RebalanceWorkoutResult>
  toggleExercise,// (day: string, exerciseId: string, completed?: boolean, planId?: string) => Promise<void>
  updatePlan,    // (input: UpdateWorkoutPlanInput) => Promise<WorkoutPlan>
  publishPlan,   // (planId?: string) => Promise<WorkoutPlan>
  clearAlert,    // () => void
  clearError,    // () => void
} = useWorkoutPlan(memberId?: string); // Defaults to authenticated user's id when role === "member"
```

### `useMembers` & `useTrainers` (`src/hooks/useMembers.ts`, `src/hooks/useTrainers.ts`)

```ts
import { useMembers, useTrainers } from "@/hooks";

const { members, addMember, editMember, removeMember, assignMemberTrainer, refetch } = useMembers();
const { trainers, alerts, addTrainer, assignMember, refetch } = useTrainers();
// Note: addTrainer() calls POST /api/admin/create-trainer (Owner-only)
```

### Standalone Services (`src/services/`)

```ts
import {
  adminCreateTrainer,
  bookSession,
  generateWorkoutPlan,
  rebalanceWorkout,
} from "@/services";
```

---

## 5. Server API Route Reference

| Method & Path | Access | Purpose |
|---|---|---|
| `GET /api/health` | Public | Verifies `.env` configuration & Neon DB ping |
| `GET / POST /api/auth/[...nextauth]` | Public | Auth.js v5 Google OAuth & Credentials endpoints |
| `POST /api/auth/register` | Public | Member-only account registration (`bcryptjs`) |
| `POST /api/admin/create-trainer` | Owner (`admin`) only | Creates or whitelists a trainer account |
| `GET /api/profiles` | Authenticated | Lists profiles (scoped to self for members) |
| `GET / POST / PATCH / DELETE /api/members` | RBAC-scoped | Member management & trainer assignment metadata |
| `GET / POST /api/trainers` | Auth (`POST`: Owner only) | Trainer stats listing & Owner-only creation |
| `POST /api/trainers/assign` | `admin`, `trainer` | Assigns a trainer to a member |
| `GET / POST /api/schedules` | Auth (`POST`: `admin`/`trainer`) | Lists schedules & creates slots with 409 conflict checks |
| `POST /api/bookings` | Authenticated | Books spot or auto-waitlists when at `max_capacity` |
| `PATCH /api/bookings/cancel` | Authenticated | Cancels booking & promotes earliest waitlisted member |
| `POST /api/ai/generate-plan` | `admin`, `trainer` | Generates injury-safe weekly split via `gemini-3.5-flash-lite` |
| `POST /api/ai/rebalance-workout` | Authenticated | Rebalances routine when `soreness >= 4` or `sleep <= 2` |
| `GET / PATCH /api/workouts` | Auth (`PATCH`: `admin`/`trainer`) | Lists, edits, and publishes workout plans |
| `PATCH /api/workouts/toggle-exercise` | Authenticated | Toggles exercise completion & returns updated stats |
| `GET /api/workouts/stats` | Authenticated | Returns adherence %, readiness history, and trainer alerts |
