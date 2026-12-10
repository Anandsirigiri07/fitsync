import { z } from "zod";

const uuidSchema = z.string().uuid("Must be a valid UUID");

export const createMemberSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Valid email is required"),
  fitness_goal: z.string().trim().optional().default("General Fitness"),
  injuries: z.string().trim().optional().default("None"),
  trainer_id: uuidSchema.optional(),
  subscription_tier: z.enum(["basic", "plus", "pro"]).optional().default("basic"),
});

export const updateMemberSchema = z.object({
  id: uuidSchema,
  full_name: z.string().trim().min(2).optional(),
  email: z.string().trim().email().optional(),
  fitness_goal: z.string().trim().min(1).optional(),
  injuries: z.string().trim().min(1).optional(),
  experience_level: z.enum(["Beginner", "Intermediate", "Advanced"]).optional(),
  preferred_days: z.coerce.number().int().min(1).max(7).optional(),
  health_notes: z.string().trim().max(1000).nullable().optional(),
  preferred_trainer_id: uuidSchema.optional(),
  notify_trainer: z.boolean().optional(),
});

export const createTrainerSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Valid email is required"),
  specialty: z.string().trim().min(2, "Specialty is required"),
  certifications: z.string().trim().optional().default(""),
});

export const adminCreateTrainerSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Valid email is required"),
  specialty: z.string().trim().min(2, "Specialty specialty is required"),
  certifications: z.string().trim().optional().default(""),
  password: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || val.length >= 6, {
      message: "Temporary password must be at least 6 characters",
    }),
});

export const registerMemberSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Valid email is required"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters"),
  fitness_goal: z.string().trim().optional().default("General Fitness"),
  injuries: z.string().trim().optional().default("None"),
  experience_level: z.enum(["Beginner", "Intermediate", "Advanced"]).optional().default("Intermediate"),
  preferred_days: z.coerce.number().int().min(1).max(7).optional().default(3),
  health_notes: z.string().trim().max(1000).optional(),
});

export const assignTrainerSchema = z.object({
  member_id: uuidSchema,
  trainer_id: uuidSchema,
  replace_existing: z.boolean().optional().default(true),
});

export const createScheduleSchema = z
  .object({
    trainer_id: uuidSchema,
    title: z.string().trim().min(2, "Session title is required"),
    category: z.enum(["Group Class", "1-on-1 Session", "Rehab"]),
    zone: z.string().trim().min(2, "Zone is required"),
    start_time: z.string().datetime({ offset: true, message: "start_time must be an ISO 8601 datetime" }),
    end_time: z.string().datetime({ offset: true, message: "end_time must be an ISO 8601 datetime" }),
    max_capacity: z.coerce.number().int().min(1).max(200).default(10),
  })
  .refine(
    (data) => new Date(data.end_time).getTime() > new Date(data.start_time).getTime(),
    {
      message: "end_time must be strictly after start_time",
      path: ["end_time"],
    }
  );

export const createBookingSchema = z.object({
  schedule_id: uuidSchema,
  member_id: uuidSchema,
});

export const cancelBookingSchema = z
  .object({
    bookingId: uuidSchema.optional(),
    scheduleId: uuidSchema.optional(),
    memberId: uuidSchema.optional(),
  })
  .refine(
    (data) => Boolean(data.bookingId || (data.scheduleId && data.memberId)),
    {
      message: "Provide either bookingId or both scheduleId and memberId",
    }
  );

export const generatePlanSchema = z.object({
  memberId: uuidSchema,
  trainerId: uuidSchema,
  fitnessGoal: z.string().trim().min(2, "fitnessGoal is required"),
  injuries: z.string().trim().default("None"),
  fitnessLevel: z.string().trim().min(2, "fitnessLevel is required"),
  daysPerWeek: z.coerce.number().int().min(1).max(7),
  healthNotes: z.string().trim().max(1000).optional(),
  planTitle: z.string().trim().optional(),
  status: z.enum(["draft", "published"]).optional().default("draft"),
});

export const rebalanceWorkoutSchema = z.object({
  memberId: uuidSchema,
  sleepScore: z.coerce.number().int().min(1).max(5),
  sorenessScore: z.coerce.number().int().min(1).max(5),
  medicalCondition: z.string().trim().max(250).optional(),
  issueDescription: z.string().trim().max(1000).optional(),
  dietPreference: z.string().trim().max(80).optional(),
  includeDietRefresh: z.boolean().optional().default(true),
  dayName: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  mode: z.enum(["auto_rebalance", "log_only"]).optional().default("auto_rebalance"),
});

export const generateDietPlanSchema = z.object({
  memberId: uuidSchema.optional(),
  medicalCondition: z.string().trim().max(250).optional(),
  issueDescription: z.string().trim().max(1000).optional(),
  dietPreference: z.string().trim().min(2).max(80).default("Balanced High-Protein"),
  fitnessGoal: z.string().trim().max(200).optional(),
});

export const updateSubscriptionSchema = z.object({
  memberId: uuidSchema.optional(),
  planTier: z.enum(["basic", "plus", "pro"]),
});

export const workoutExerciseSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  sets: z.coerce.number().int().min(1).max(20),
  reps: z.string().trim().min(1),
  rest_seconds: z.coerce.number().int().min(0).max(600),
  form_cue: z.string().trim().min(1),
  completed: z.boolean().default(false),
});

export const workoutRoutineDaySchema = z.object({
  day: z.string().trim().min(1),
  focus: z.string().trim().min(1),
  is_recovery_adjusted: z.boolean().default(false),
  exercises: z.array(workoutExerciseSchema).min(1),
});

export const toggleExerciseSchema = z.object({
  planId: uuidSchema,
  day: z.string().trim().min(1),
  exerciseId: z.string().trim().min(1),
  completed: z.boolean().optional(),
});

export const updateWorkoutPlanSchema = z.object({
  planId: uuidSchema,
  plan_title: z.string().trim().min(2).optional(),
  week_number: z.coerce.number().int().min(1).max(52).optional(),
  routines: z.array(workoutRoutineDaySchema).optional(),
  status: z.enum(["draft", "published"]).optional(),
});

export const createManualPlanSchema = z.object({
  memberId: uuidSchema,
  trainerId: uuidSchema,
  planTitle: z.string().trim().min(2).optional(),
  weekNumber: z.coerce.number().int().min(1).max(52).optional().default(1),
  routines: z.array(workoutRoutineDaySchema).min(1),
  status: z.enum(["draft", "published"]).optional().default("draft"),
});
