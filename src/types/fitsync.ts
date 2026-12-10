export type UserRole = "admin" | "trainer" | "member";

export type ScheduleCategory = "Group Class" | "1-on-1 Session" | "Rehab";

export type BookingStatus = "booked" | "waitlisted" | "cancelled";

export type WorkoutPlanStatus = "draft" | "published";

export type FitnessLevel = "Beginner" | "Intermediate" | "Advanced";

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  role: UserRole;
  specialty: string | null;
  certifications: string | null;
  fitness_goal: string | null;
  injuries: string | null;
  created_by_admin?: boolean;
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

export interface ReadinessLog {
  id: string;
  member_id: string;
  log_date: string;
  sleep_score: number;
  soreness_score: number;
  trainer_notified: boolean;
  ai_adjustment_note: string | null;
  member_name?: string;
}

export interface CreateMemberInput {
  full_name: string;
  email: string;
  fitness_goal?: string;
  injuries?: string;
  trainer_id?: string;
}

export interface UpdateMemberInput {
  id: string;
  full_name?: string;
  email?: string;
  fitness_goal?: string;
  injuries?: string;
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
  planTitle?: string;
  status?: WorkoutPlanStatus;
}

export interface RebalanceWorkoutInput {
  memberId: string;
  sleepScore: number;
  sorenessScore: number;
  dayName?: string;
  notes?: string;
}

export interface RebalanceWorkoutResult {
  rebalanced: boolean;
  alert_banner: string;
  trainer_notified: boolean;
  readiness_log: ReadinessLog;
  workout_plan: WorkoutPlan | null;
  adjusted_day: WorkoutRoutineDay | null;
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
    ai_adjustment_note: string | null;
  }>;
  trainer_alerts: Array<{
    log_id: string;
    member_id: string;
    member_name: string;
    log_date: string;
    sleep_score: number;
    soreness_score: number;
    ai_adjustment_note: string | null;
  }>;
}

export interface ApiErrorResponse {
  error: string;
  code?: string;
  details?: unknown;
}
