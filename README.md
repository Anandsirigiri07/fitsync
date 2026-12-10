# fitsync

**FitSync AI** — Online Fitness Management System backend, Neon Serverless Postgres database layer, Gemini (`gemini-3.5-flash-lite`) adaptive workout engine, and React hook/context layer designed for binding directly to Stitch UI components.

## Quick Start

1. Copy `.env.example` to `.env` (or edit `.env`) and add your `DATABASE_URL` (Neon Postgres) and `GEMINI_API_KEY` (Google AI Studio).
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

See [SETUP_GUIDE.md](./SETUP_GUIDE.md) for full React hook signatures (`useDemoRole`, `useSchedules`, `useWorkoutPlan`, `useMembers`, `useTrainers`), client service functions (`generateWorkoutPlan`, `rebalanceWorkout`, `bookSession`), and API route documentation.
