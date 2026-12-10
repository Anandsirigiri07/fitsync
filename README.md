# fitsync

**FitSync AI** — Online Fitness Management System with Auth.js v5 (Google OAuth + Credentials), locked Role-Based Access Control (Owner `/admin`, Invite-Only Trainer `/trainer`, Member `/member`), Neon Serverless Postgres, Gemini (`gemini-3.5-flash-lite`) adaptive workout engine, and React data hooks ready for Stitch UI integration.

## Quick Start

1. Edit `.env` (see `.env.example`) and add `DATABASE_URL`, `GEMINI_API_KEY`, `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Apply the schema & seed demo data (`db/schema.sql` + `db/seed.ts`):
   ```bash
   npx tsx db/seed.ts
   ```
4. Start the Next.js development server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000/login`.

See [SETUP_GUIDE.md](./SETUP_GUIDE.md) for Google OAuth setup, RBAC rules, React hook signatures (`useAuth`, `useSchedules`, `useWorkoutPlan`, `useMembers`, `useTrainers`), client service functions (`generateWorkoutPlan`, `rebalanceWorkout`, `bookSession`, `adminCreateTrainer`), and API route documentation.
