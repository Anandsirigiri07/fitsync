export type UserRole = "admin" | "trainer" | "member";

export type ScheduleCategory = "Group Class" | "1-on-1 Session" | "Rehab";

export type BookingStatus = "booked" | "waitlisted" | "cancelled";

export type WorkoutPlanStatus = "draft" | "published";

export type FitnessLevel = "Beginner" | "Intermediate" | "Advanced";

export type SubscriptionTier = "basic" | "plus" | "pro";

export type SubscriptionStatus = "active" | "past_due" | "cancelled";

export interface SubscriptionPlanCatalogItem {
  tier: SubscriptionTier;
  name: string;
  tagline: string;
  monthly_price: number;
  currency: "INR";
  badge: string;
  ai_enabled: boolean;
  ai_rebalance_enabled: boolean;
  ai_plan_gen_enabled: boolean;
  features: string[];
  limitations: string[];
}

export interface MemberSubscriptionRecord {
  id: string;
  member_id: string;
  plan_tier: SubscriptionTier;
  status: "active" | "cancelled";
  monthly_amount: number;
  ai_credits_used: number;
  started_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  role: UserRole;
  specialty: string | null;
  certifications: string | null;
  fitness_goal: string | null;
  injuries: string | null;
  experience_level?: FitnessLevel;
  preferred_days?: number;
  health_notes?: string | null;
  intake_updated_at?: string | null;
  created_by_admin?: boolean;
  subscription_tier?: SubscriptionTier;
  subscription_status?: SubscriptionStatus;
  subscription_updated_at?: string;
  created_at: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  image?: string | null;
}

export interface RegisterMemberInput {
  full_name: string;
  email: string;
  password: string;
  fitness_goal?: string;
  injuries?: string;
  experience_level?: FitnessLevel;
  preferred_days?: number;
  health_notes?: string;
}

export interface AdminCreateTrainerInput {
  full_name: string;
  email: string;
  specialty: string;
  certifications?: string;
  password?: string;
}

export interface TrainerAssignment {
  id: string;
  member_id: string;
  trainer_id: string;
  assigned_at: string;
}

export interface MemberWithTrainer extends Profile {
  assigned_trainer_id: string | null;
  assigned_trainer_name: string | null;
  assigned_trainer_specialty: string | null;
}

export interface TrainerWithStats extends Profile {
  assigned_member_count: number;
  upcoming_session_count: number;
}

export interface Schedule {
  id: string;
  trainer_id: string;
  title: string;
  category: ScheduleCategory;
  zone: string;
  start_time: string;
  end_time: string;
  max_capacity: number;
}

export interface ScheduleBookingDetail {
  booking_id: string;
  member_id: string;
  member_name: string;
  member_injuries: string | null;
  status: BookingStatus;
  created_at: string;
}

export interface ScheduleWithDetails extends Schedule {
  trainer_name: string;
  trainer_specialty: string | null;
  booked_count: number;
  waitlisted_count: number;
  spots_remaining: number;
  is_full: boolean;
  my_booking_status?: BookingStatus | null;
  my_booking_id?: string | null;
  bookings?: ScheduleBookingDetail[];
}

export interface Booking {
  id: string;
  schedule_id: string;
  member_id: string;
  status: BookingStatus;
  created_at: string;
}

export interface BookSessionResult {
  booking: Booking;
  message: string;
  was_waitlisted: boolean;
}

export interface CancelBookingResult {
  cancelled_booking: Booking;
  promoted_booking: Booking | null;
  promoted_member_name: string | null;
  message: string;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
  rest_seconds: number;
  form_cue: string;
  completed: boolean;
}

export interface WorkoutRoutineDay {
  day: string;
  focus: string;
  is_recovery_adjusted: boolean;
  exercises: WorkoutExercise[];
}

export interface WorkoutPlan {
  id: string;
  member_id: string;
  trainer_id: string;
  plan_title: string;
  week_number: number;
  routines: WorkoutRoutineDay[];
  status: WorkoutPlanStatus;
  updated_at: string;
  member_name?: string;
  trainer_name?: string;
}

export type AvoidPictureKey =
  | "spinal_loading"
  | "spinal_flexion_twist"
  | "high_impact_jumping"
  | "deep_knee_shear"
  | "fracture_weight_bearing"
  | "overhead_shoulder_stress"
  | "high_cardiac_strain"
  | "heavy_compound_strain";

export interface AvoidedWorkoutItem {
  name: string;
  body_part: string;
  reason: string;
  picture_key: AvoidPictureKey;
}

export type DietPreference =
  | "Balanced High-Protein"
  | "Vegetarian"
  | "Eggetarian"
  | "Non-Vegetarian"
  | "Vegan";

export interface DietMealItem {
  meal_time: string;
  title: string;
  items: string;
  calories: number;
  protein_g: number;
  healing_benefit: string;
}

export interface DietPlan {
  id: string;
  member_id: string;
  medical_condition: string | null;
  diet_preference: string;
  daily_calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  hydration_liters: number;
  condition_focus_note: string | null;
  meals: DietMealItem[];
  foods_to_include: string[];
  foods_to_avoid: string[];
  updated_at: string;
}

export interface GenerateDietPlanInput {
  memberId?: string;
  medicalCondition?: string;
  issueDescription?: string;
  dietPreference: DietPreference | string;
  fitnessGoal?: string;
}

export interface MemberNotification {
  id: string;
  member_id: string;
  trainer_id: string | null;
  trainer_name?: string | null;
  plan_id: string | null;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface ReadinessLog {
  id: string;
  member_id: string;
  log_date: string;
  sleep_score: number;
  soreness_score: number;
  trainer_notified: boolean;
  medical_condition?: string | null;
  issue_description?: string | null;
  avoid_workouts?: AvoidedWorkoutItem[];
  recovery_tips?: string[];
  ai_adjustment_note: string | null;
  created_at?: string;
  member_name?: string;
}

export interface CreateMemberInput {
  full_name: string;
  email: string;
  fitness_goal?: string;
  injuries?: string;
  trainer_id?: string;
  subscription_tier?: SubscriptionTier;
}

export interface UpdateMemberInput {
  id: string;
  full_name?: string;
  email?: string;
  fitness_goal?: string;
  injuries?: string;
  experience_level?: FitnessLevel;
  preferred_days?: number;
  health_notes?: string | null;
  preferred_trainer_id?: string;
  notify_trainer?: boolean;
}

export interface CreateTrainerInput {
  full_name: string;
  email: string;
  specialty: string;
  certifications?: string;
}

export interface AssignTrainerInput {
  member_id: string;
  trainer_id: string;
  replace_existing?: boolean;
}

export interface CreateScheduleInput {
  trainer_id: string;
  title: string;
  category: ScheduleCategory;
  zone: string;
  start_time: string;
  end_time: string;
  max_capacity: number;
}

export interface GenerateWorkoutPlanInput {
  memberId: string;
  trainerId: string;
  fitnessGoal: string;
  injuries: string;
  fitnessLevel: FitnessLevel | string;
  daysPerWeek: number;
  healthNotes?: string;
  planTitle?: string;
  status?: WorkoutPlanStatus;
}

export interface CreateManualWorkoutPlanInput {
  memberId: string;
  trainerId: string;
  planTitle?: string;
  weekNumber?: number;
  routines: WorkoutRoutineDay[];
  status?: WorkoutPlanStatus;
}

export interface RebalanceWorkoutInput {
  memberId: string;
  sleepScore: number;
  sorenessScore: number;
  medicalCondition?: string;
  issueDescription?: string;
  dietPreference?: string;
  includeDietRefresh?: boolean;
  dayName?: string;
  notes?: string;
  mode?: "auto_rebalance" | "log_only";
}

export interface SubscriptionSummary {
  total_members: number;
  basic_count: number;
  plus_count: number;
  pro_count: number;
  ai_adoption_pct: number;
  monthly_recurring_revenue: number;
  total_ai_analyses_run: number;
  total_ai_plans_generated: number;
  total_ai_rebalances_run: number;
  total_basic_checkins: number;
  avg_readiness_score: number;
}

export interface SubscriptionMemberRow {
  member_id: string;
  full_name: string;
  email: string | null;
  injuries: string | null;
  fitness_goal: string | null;
  subscription_tier: SubscriptionTier;
  subscription_status: SubscriptionStatus;
  monthly_amount: number;
  ai_credits_used: number;
  readiness_logs_count: number;
  ai_adjusted_logs_count: number;
  started_at: string;
}

export interface SubscriptionTrendPoint {
  month: string;
  basic_count: number;
  plus_count: number;
  pro_count: number;
  mrr: number;
  ai_analyses: number;
}

export interface SubscriptionsOverviewResponse {
  plans: SubscriptionPlanCatalogItem[];
  summary: SubscriptionSummary;
  members: SubscriptionMemberRow[];
  trends: SubscriptionTrendPoint[];
}

export interface MySubscriptionResponse {
  current_tier: SubscriptionTier;
  subscription_status: SubscriptionStatus;
  active_subscription: MemberSubscriptionRecord | null;
  plans: SubscriptionPlanCatalogItem[];
}

export interface RebalanceWorkoutResult {
  rebalanced: boolean;
  alert_banner: string;
  trainer_notified: boolean;
  readiness_log: ReadinessLog;
  workout_plan: WorkoutPlan | null;
  adjusted_day: WorkoutRoutineDay | null;
  avoid_workouts: AvoidedWorkoutItem[];
  recovery_tips: string[];
  diet_plan?: DietPlan | null;
}

export interface ToggleExerciseInput {
  planId: string;
  day: string;
  exerciseId: string;
  completed?: boolean;
}

export interface UpdateWorkoutPlanInput {
  planId: string;
  plan_title?: string;
  week_number?: number;
  routines?: WorkoutRoutineDay[];
  status?: WorkoutPlanStatus;
}

export interface WorkoutStats {
  member_id: string;
  plan_id: string | null;
  plan_title: string | null;
  total_exercises: number;
  completed_exercises: number;
  adherence_percentage: number;
  recovery_adjusted_days: number;
  day_breakdown: Array<{
    day: string;
    focus: string;
    is_recovery_adjusted: boolean;
    total: number;
    completed: number;
    adherence_percentage: number;
  }>;
  weekly_readiness: Array<{
    id: string;
    log_date: string;
    sleep_score: number;
    soreness_score: number;
    trainer_notified: boolean;
    medical_condition?: string | null;
    issue_description?: string | null;
    avoid_workouts?: AvoidedWorkoutItem[];
    recovery_tips?: string[];
    ai_adjustment_note: string | null;
  }>;
  trainer_alerts: Array<{
    log_id: string;
    member_id: string;
    member_name: string;
    log_date: string;
    sleep_score: number;
    soreness_score: number;
    medical_condition?: string | null;
    issue_description?: string | null;
    avoid_workouts?: AvoidedWorkoutItem[];
    recovery_tips?: string[];
    ai_adjustment_note: string | null;
  }>;
}

export interface ApiErrorResponse {
  error: string;
  code?: string;
  details?: unknown;
}
