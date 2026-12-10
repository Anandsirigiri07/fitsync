import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { WorkoutRoutineDay } from "@/types/fitsync";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * Lazy-initialized Google GenAI SDK client (server-only).
 * Prevents build-time crashes when GEMINI_API_KEY is not yet populated.
 */
let cachedGenAI: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

export function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add your Google AI Studio API key to .env."
    );
  }
  if (!cachedGenAI || cachedApiKey !== apiKey) {
    cachedGenAI = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedGenAI;
}

const exerciseZodSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  sets: z.coerce.number().int().min(1).max(12),
  reps: z.string().min(1),
  rest_seconds: z.coerce.number().int().min(0).max(300),
  form_cue: z.string().min(1),
  completed: z.boolean().default(false),
});

const routineDayZodSchema = z.object({
  day: z.string().min(1),
  focus: z.string().min(1),
  is_recovery_adjusted: z.boolean().default(false),
  exercises: z.array(exerciseZodSchema).min(1),
});

const generatedPlanZodSchema = z.object({
  plan_title: z.string().min(2),
  routines: z.array(routineDayZodSchema).min(1),
});

const rebalancedRoutineZodSchema = z.object({
  focus: z.string().min(2),
  exercises: z.array(exerciseZodSchema).min(1),
  ai_adjustment_note: z.string().min(5),
  alert_banner: z.string().min(5),
});

const EXERCISE_JSON_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string", description: "Unique short slug ID such as day1-ex1" },
    name: { type: "string", description: "Exercise name" },
    sets: { type: "integer", description: "Working sets count (between 1 and 8)" },
    reps: {
      type: "string",
      description: "Repetition or time prescription, e.g. '10-12' or '30 sec per side'",
    },
    rest_seconds: {
      type: "integer",
      description: "Rest duration in seconds between sets (between 15 and 240)",
    },
    form_cue: {
      type: "string",
      description: "Clear biomechanical safety and execution cue",
    },
    completed: { type: "boolean" },
  },
  required: ["id", "name", "sets", "reps", "rest_seconds", "form_cue", "completed"],
} as const;

const GENERATED_PLAN_JSON_SCHEMA = {
  type: "object",
  properties: {
    plan_title: {
      type: "string",
      description: "Concise, motivating workout split title tailored to the member",
    },
    routines: {
      type: "array",
      description: "Weekly workout day objects matching the requested training frequency",
      items: {
        type: "object",
        properties: {
          day: {
            type: "string",
            description: "Weekday or session label, e.g. Monday, Wednesday, Friday",
          },
          focus: {
            type: "string",
            description: "Primary training focus for the day",
          },
          is_recovery_adjusted: { type: "boolean" },
          exercises: {
            type: "array",
            description: "4 to 6 injury-safe exercises for the session",
            items: EXERCISE_JSON_SCHEMA,
          },
        },
        required: ["day", "focus", "is_recovery_adjusted", "exercises"],
      },
    },
  },
  required: ["plan_title", "routines"],
} as const;

const REBALANCED_DAY_JSON_SCHEMA = {
  type: "object",
  properties: {
    focus: {
      type: "string",
      description: "Updated recovery-focused session title",
    },
    exercises: {
      type: "array",
      description: "3 to 5 low-impact active recovery and mobility exercises",
      items: EXERCISE_JSON_SCHEMA,
    },
    ai_adjustment_note: {
      type: "string",
      description: "Clinical/coaching rationale explaining the swaps made for the trainer log",
    },
    alert_banner: {
      type: "string",
      description: "Short UI notification banner text for member and trainer dashboards",
    },
  },
  required: ["focus", "exercises", "ai_adjustment_note", "alert_banner"],
} as const;

function parseJsonResponse<T>(rawText: string | undefined, schema: z.ZodType<T>): T {
  if (!rawText || !rawText.trim()) {
    throw new Error("Gemini returned an empty response.");
  }
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  const parsed = JSON.parse(cleaned);
  return schema.parse(parsed);
}

export interface GeneratePlanParams {
  memberName: string;
  fitnessGoal: string;
  injuries: string;
  fitnessLevel: string;
  daysPerWeek: number;
  healthNotes?: string;
  planTitle?: string;
}

export async function generateAdaptiveWorkoutPlan(
  params: GeneratePlanParams
): Promise<{ plan_title: string; routines: WorkoutRoutineDay[] }> {
  const ai = getGenAIClient();

  const systemInstruction = [
    "You are an expert clinical exercise physiologist and certified strength & conditioning specialist for FitSync AI.",
    "Always prioritize biomechanical safety and strict injury contraindications.",
    "STRICT INJURY EXCLUSION RULES:",
    "- If injuries mention lower back pain / lumbar / spine: STRICTLY EXCLUDE heavy axial spinal loading (barbell back squats, conventional/sumo deadlifts, good mornings, heavy standing overhead barbell press, high-impact box jumps, weighted spinal flexion sit-ups). Prefer McGill Big 3, chest-supported rows, glute bridges, split squats, cable/band anti-rotation.",
    "- If injuries mention knee strain / ACL / meniscus / patellar: STRICTLY EXCLUDE high-impact jumping, plyometrics, deep heavy squats, running sprints, and lunges with acute knee shear. Prefer isometric holds, terminal knee extensions, hip-dominant bridges, upper-body conditioning, and seated/controlled range movements.",
    "- If injuries mention shoulder / rotator cuff: STRICTLY EXCLUDE behind-the-neck presses, upright rows, and heavy dips; prefer neutral-grip pressing, face pulls, and scapular stability.",
    "Every exercise MUST include a clear, actionable `form_cue`, `completed: false`, and realistic sets/reps/rest_seconds.",
    "Set `is_recovery_adjusted: false` on all freshly generated training days.",
  ].join("\n");

  const prompt = [
    `Generate a ${params.daysPerWeek}-day personalized weekly workout split for member "${params.memberName}".`,
    `Fitness Goal: ${params.fitnessGoal}`,
    `Fitness Level: ${params.fitnessLevel}`,
    `Reported Injuries / Contraindications: ${params.injuries || "None"}`,
    params.healthNotes ? `Additional Member Health Notes & Constraints: ${params.healthNotes}` : "",
    params.planTitle ? `Preferred Plan Title: ${params.planTitle}` : "",
    `Return exactly ${params.daysPerWeek} distinct training day objects in the routines array.`,
  ]
    .filter(Boolean)
    .join("\n");

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseJsonSchema: GENERATED_PLAN_JSON_SCHEMA,
    },
  });

  const validated = parseJsonResponse(response.text, generatedPlanZodSchema);

  // Normalize exercise IDs and enforce completed: false & is_recovery_adjusted: false
  const normalizedRoutines: WorkoutRoutineDay[] = validated.routines.map(
    (dayObj, dayIdx) => ({
      day: dayObj.day,
      focus: dayObj.focus,
      is_recovery_adjusted: false,
      exercises: dayObj.exercises.map((ex, exIdx) => ({
        id: ex.id || `day${dayIdx + 1}-ex${exIdx + 1}`,
        name: ex.name,
        sets: ex.sets,
        reps: ex.reps,
        rest_seconds: ex.rest_seconds,
        form_cue: ex.form_cue,
        completed: false,
      })),
    })
  );

  return {
    plan_title: params.planTitle?.trim() || validated.plan_title,
    routines: normalizedRoutines,
  };
}

export interface RebalanceDayParams {
  memberName: string;
  injuries: string;
  fitnessGoal: string;
  sleepScore: number;
  sorenessScore: number;
  targetDayRoutine: WorkoutRoutineDay;
  notes?: string;
}

export async function rebalanceRoutineForFatigue(
  params: RebalanceDayParams
): Promise<{
  adjusted_day: WorkoutRoutineDay;
  ai_adjustment_note: string;
  alert_banner: string;
}> {
  const ai = getGenAIClient();

  const systemInstruction = [
    "You are FitSync AI's Recovery & Auto-Regulation Engine.",
    "A member has reported elevated fatigue or soreness prior to training.",
    "Swap high-intensity, heavy resistance, or high-CNS exercises in today's scheduled routine for a low-impact active recovery, joint mobility, and restorative session.",
    "Strictly respect the member's injury profile (zero contraindicated movements).",
    "Provide clear, calming `form_cue` instructions focused on breathing, alignment, and gentle range of motion.",
    "Set `completed: false` for all replacement exercises.",
    "Generate a concise `ai_adjustment_note` for the trainer log and a punchy `alert_banner` suitable for displaying in a Trainer/Member dashboard notification.",
  ].join("\n");

  const prompt = [
    `Member: ${params.memberName}`,
    `Fitness Goal: ${params.fitnessGoal}`,
    `Injuries / Contraindications: ${params.injuries || "None"}`,
    `Pre-Workout Readiness Check-in: Sleep Score = ${params.sleepScore}/5, Soreness Score = ${params.sorenessScore}/5`,
    params.notes ? `Member Check-in Notes: ${params.notes}` : "",
    `Original Scheduled Day (${params.targetDayRoutine.day} - ${params.targetDayRoutine.focus}):`,
    JSON.stringify(params.targetDayRoutine.exercises, null, 2),
    "Rebalance today's routine into a safe active-recovery & mobility session.",
  ]
    .filter(Boolean)
    .join("\n");

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseJsonSchema: REBALANCED_DAY_JSON_SCHEMA,
    },
  });

  const validated = parseJsonResponse(response.text, rebalancedRoutineZodSchema);

  const adjustedDay: WorkoutRoutineDay = {
    day: params.targetDayRoutine.day,
    focus: validated.focus,
    is_recovery_adjusted: true,
    exercises: validated.exercises.map((ex, idx) => ({
      id: ex.id || `rec-${params.targetDayRoutine.day.toLowerCase()}-ex${idx + 1}`,
      name: ex.name,
      sets: ex.sets,
      reps: ex.reps,
      rest_seconds: ex.rest_seconds,
      form_cue: ex.form_cue,
      completed: false,
    })),
  };

  return {
    adjusted_day: adjustedDay,
    ai_adjustment_note: validated.ai_adjustment_note,
    alert_banner: validated.alert_banner,
  };
}
