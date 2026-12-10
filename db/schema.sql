-- FitSync AI - Neon Serverless Postgres Schema
-- Idempotent DDL script: safe to run repeatedly and upgrade existing tables.

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'trainer', 'member')),
  specialty TEXT,
  certifications TEXT,
  fitness_goal TEXT,
  injuries TEXT,
  experience_level TEXT NOT NULL DEFAULT 'Intermediate' CHECK (experience_level IN ('Beginner', 'Intermediate', 'Advanced')),
  preferred_days INT NOT NULL DEFAULT 3 CHECK (preferred_days BETWEEN 1 AND 7),
  health_notes TEXT,
  intake_updated_at TIMESTAMPTZ,
  password_hash TEXT,
  created_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
  subscription_tier TEXT NOT NULL DEFAULT 'basic' CHECK (subscription_tier IN ('basic', 'plus', 'pro')),
  subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'past_due', 'cancelled')),
  subscription_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Upgrade path for databases created before auth/subscription/intake columns were added
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS created_by_admin BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS experience_level TEXT NOT NULL DEFAULT 'Intermediate';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS preferred_days INT NOT NULL DEFAULT 3;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS health_notes TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS intake_updated_at TIMESTAMPTZ;
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_experience_level_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_experience_level_check CHECK (experience_level IN ('Beginner', 'Intermediate', 'Advanced'));
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_preferred_days_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_preferred_days_check CHECK (preferred_days BETWEEN 1 AND 7);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS subscription_tier TEXT NOT NULL DEFAULT 'basic';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS subscription_status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS subscription_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_subscription_tier_check;
UPDATE profiles SET subscription_tier = 'pro' WHERE subscription_tier = 'premium';
ALTER TABLE profiles ADD CONSTRAINT profiles_subscription_tier_check CHECK (subscription_tier IN ('basic', 'plus', 'pro'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_email_lower
  ON profiles (LOWER(email))
  WHERE email IS NOT NULL;

CREATE TABLE IF NOT EXISTS trainer_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  trainer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_trainer_assignment UNIQUE (member_id, trainer_id)
);

CREATE TABLE IF NOT EXISTS schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Group Class', '1-on-1 Session', 'Rehab')),
  zone TEXT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  max_capacity INT NOT NULL DEFAULT 10 CHECK (max_capacity > 0),
  CONSTRAINT chk_schedule_time_order CHECK (end_time > start_time)
);

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id UUID NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('booked', 'waitlisted', 'cancelled')) DEFAULT 'booked',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_active_member_schedule
  ON bookings (schedule_id, member_id)
  WHERE status IN ('booked', 'waitlisted');

CREATE INDEX IF NOT EXISTS idx_bookings_schedule_status_created
  ON bookings (schedule_id, status, created_at ASC);

CREATE TABLE IF NOT EXISTS workout_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  trainer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  plan_title TEXT NOT NULL,
  week_number INT NOT NULL DEFAULT 1,
  routines JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL CHECK (status IN ('draft', 'published')) DEFAULT 'published',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_plans_member_updated
  ON workout_plans (member_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS readiness_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  sleep_score INT NOT NULL CHECK (sleep_score BETWEEN 1 AND 5),
  soreness_score INT NOT NULL CHECK (soreness_score BETWEEN 1 AND 5),
  trainer_notified BOOLEAN NOT NULL DEFAULT FALSE,
  medical_condition TEXT,
  issue_description TEXT,
  avoid_workouts JSONB NOT NULL DEFAULT '[]'::jsonb,
  recovery_tips JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_adjustment_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE readiness_logs ADD COLUMN IF NOT EXISTS medical_condition TEXT;
ALTER TABLE readiness_logs ADD COLUMN IF NOT EXISTS issue_description TEXT;
ALTER TABLE readiness_logs ADD COLUMN IF NOT EXISTS avoid_workouts JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE readiness_logs ADD COLUMN IF NOT EXISTS recovery_tips JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE readiness_logs ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_readiness_logs_member_date
  ON readiness_logs (member_id, log_date DESC);

CREATE INDEX IF NOT EXISTS idx_schedules_trainer_time
  ON schedules (trainer_id, start_time, end_time);

CREATE INDEX IF NOT EXISTS idx_schedules_zone_time
  ON schedules (zone, start_time, end_time);

CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  plan_tier TEXT NOT NULL CHECK (plan_tier IN ('basic', 'plus', 'pro')),
  status TEXT NOT NULL CHECK (status IN ('active', 'cancelled')) DEFAULT 'active',
  monthly_amount INT NOT NULL CHECK (monthly_amount >= 0),
  ai_credits_used INT NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_plan_tier_check;
UPDATE subscriptions SET plan_tier = 'pro', monthly_amount = 2000 WHERE plan_tier = 'premium';
UPDATE subscriptions SET monthly_amount = 299 WHERE plan_tier = 'basic';
ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_plan_tier_check CHECK (plan_tier IN ('basic', 'plus', 'pro'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_active_member
  ON subscriptions (member_id)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_subscriptions_started_at
  ON subscriptions (started_at ASC);

CREATE TABLE IF NOT EXISTS diet_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  medical_condition TEXT,
  diet_preference TEXT NOT NULL DEFAULT 'Balanced High-Protein',
  daily_calories INT NOT NULL DEFAULT 2000,
  protein_g INT NOT NULL DEFAULT 120,
  carbs_g INT NOT NULL DEFAULT 210,
  fats_g INT NOT NULL DEFAULT 65,
  hydration_liters NUMERIC(3,1) NOT NULL DEFAULT 3.0,
  condition_focus_note TEXT,
  meals JSONB NOT NULL DEFAULT '[]'::jsonb,
  foods_to_include JSONB NOT NULL DEFAULT '[]'::jsonb,
  foods_to_avoid JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS member_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  trainer_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  plan_id UUID REFERENCES workout_plans(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_member_notifications_member_unread
  ON member_notifications (member_id, is_read, created_at DESC);
