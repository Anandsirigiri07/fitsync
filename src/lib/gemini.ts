import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type {
  AvoidedWorkoutItem,
  AvoidPictureKey,
  DietMealItem,
  WorkoutRoutineDay,
} from "@/types/fitsync";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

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

const AVOID_PICTURE_KEYS = [
  "spinal_loading",
  "spinal_flexion_twist",
  "high_impact_jumping",
  "deep_knee_shear",
  "fracture_weight_bearing",
  "overhead_shoulder_stress",
  "high_cardiac_strain",
  "heavy_compound_strain",
] as const;

const AVOID_KEY_SET = new Set<string>(AVOID_PICTURE_KEYS);

function sanitizeAvoidKey(raw: string): AvoidPictureKey {
  if (AVOID_KEY_SET.has(raw)) {
    return raw as AvoidPictureKey;
  }
  return "heavy_compound_strain";
}

const clampedInt = (min: number, max: number) =>
  z.coerce.number().transform((n) =>
    Math.max(min, Math.min(max, Math.round(Number.isFinite(n) ? n : min)))
  );

const exerciseZodSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  sets: clampedInt(1, 20),
  reps: z.string().min(1),
  rest_seconds: clampedInt(0, 600),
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

const avoidWorkoutZodSchema = z.object({
  name: z.string().min(2),
  body_part: z.string().min(2),
  reason: z.string().min(3),
  picture_key: z.string().min(2),
});

const rebalancedRoutineZodSchema = z.object({
  focus: z.string().min(2),
  exercises: z.array(exerciseZodSchema).min(1),
  avoid_workouts: z.array(avoidWorkoutZodSchema).min(1),
  recovery_tips: z.array(z.string().min(3)).min(1),
  ai_adjustment_note: z.string().min(3),
  alert_banner: z.string().min(3),
});

const dietMealZodSchema = z.object({
  meal_time: z.string().min(2),
  title: z.string().min(2),
  items: z.string().min(2),
  calories: clampedInt(30, 3000),
  protein_g: clampedInt(0, 200),
  healing_benefit: z.string().min(2),
});

const dietPlanZodSchema = z.object({
  daily_calories: clampedInt(800, 6000),
  protein_g: clampedInt(20, 400),
  carbs_g: clampedInt(20, 750),
  fats_g: clampedInt(15, 250),
  hydration_liters: z.coerce.number().transform((n) =>
    Math.max(1, Math.min(8, Number.isFinite(n) ? Number(n.toFixed(1)) : 3))
  ),
  condition_focus_note: z.string().min(3),
  meals: z.array(dietMealZodSchema).min(1),
  foods_to_include: z.array(z.string().min(2)).min(1),
  foods_to_avoid: z.array(z.string().min(2)).min(1),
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
      description: "Updated medical/recovery-safe session title",
    },
    exercises: {
      type: "array",
      description: "3 to 5 safe, pain-free active recovery and adapted exercises",
      items: EXERCISE_JSON_SCHEMA,
    },
    avoid_workouts: {
      type: "array",
      description: "3 to 4 workouts the member MUST STRICTLY AVOID given their medical condition/issue",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "Specific contraindicated exercise name" },
          body_part: { type: "string", description: "Affected anatomical site, e.g. Lumbar Spine or Left Ankle" },
          reason: { type: "string", description: "Clear clinical reason why this movement risks aggravating the issue" },
          picture_key: {
            type: "string",
            enum: [...AVOID_PICTURE_KEYS],
            description: "Visual illustration key matching the movement risk",
          },
        },
        required: ["name", "body_part", "reason", "picture_key"],
      },
    },
    recovery_tips: {
      type: "array",
      description: "4 to 6 actionable safety, posture, healing, and red-flag tips tailored to the condition",
      items: { type: "string" },
    },
    ai_adjustment_note: {
      type: "string",
      description: "Clinical/coaching summary for the trainer alert feed",
    },
    alert_banner: {
      type: "string",
      description: "Short UI notification banner text for member and trainer dashboards",
    },
  },
  required: [
    "focus",
    "exercises",
    "avoid_workouts",
    "recovery_tips",
    "ai_adjustment_note",
    "alert_banner",
  ],
} as const;

const DIET_PLAN_JSON_SCHEMA = {
  type: "object",
  properties: {
    daily_calories: { type: "integer" },
    protein_g: { type: "integer" },
    carbs_g: { type: "integer" },
    fats_g: { type: "integer" },
    hydration_liters: { type: "number" },
    condition_focus_note: {
      type: "string",
      description: "Why these nutrients and anti-inflammatory foods help heal/support the member condition",
    },
    meals: {
      type: "array",
      description: "4 structured daily meals (Breakfast, Lunch, Recovery Snack, Dinner)",
      items: {
        type: "object",
        properties: {
          meal_time: { type: "string" },
          title: { type: "string" },
          items: { type: "string" },
          calories: { type: "integer" },
          protein_g: { type: "integer" },
          healing_benefit: { type: "string" },
        },
        required: ["meal_time", "title", "items", "calories", "protein_g", "healing_benefit"],
      },
    },
    foods_to_include: {
      type: "array",
      items: { type: "string" },
    },
    foods_to_avoid: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: [
    "daily_calories",
    "protein_g",
    "carbs_g",
    "fats_g",
    "hydration_liters",
    "condition_focus_note",
    "meals",
    "foods_to_include",
    "foods_to_avoid",
  ],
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

async function generateStructuredJson<T>(params: {
  prompt: string;
  systemInstruction: string;
  responseJsonSchema: unknown;
  zodSchema: z.ZodType<T>;
}): Promise<T> {
  const ai = getGenAIClient();
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: "application/json",
          responseJsonSchema: params.responseJsonSchema,
        },
      });
      return parseJsonResponse(response.text, params.zodSchema);
    } catch (err) {
      lastError = err;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  }
  throw lastError;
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
  const systemInstruction = [
    "You are an expert clinical exercise physiologist and certified strength & conditioning specialist for FitSync AI.",
    "Always prioritize biomechanical safety and strict medical/injury contraindications.",
    "STRICT INJURY & MEDICAL EXCLUSION RULES:",
    "- If fracture / healing bone is reported: STRICTLY EXCLUDE direct weight-bearing, axial loading, or impact through the fractured limb/bone; prescribe isometric non-affected muscle work and breath/circulation drills only.",
    "- If spinal injury / disc issue / lower back pain is reported: STRICTLY EXCLUDE heavy axial spinal loading (barbell back squats, deadlifts, good mornings, overhead barbell press, sit-ups/Russian twists, box jumps). Prefer McGill Big 3, chest-supported rows, glute bridges, anti-rotation holds.",
    "- If knee strain / ACL / meniscus / patellar is reported: STRICTLY EXCLUDE jumping, plyometrics, deep heavy squats, running sprints, and lunges with acute knee shear. Prefer seated terminal knee extensions, hip bridges, and upper-body strength.",
    "- If shoulder / rotator cuff is reported: STRICTLY EXCLUDE behind-the-neck presses, upright rows, heavy dips; prefer scapular retraction and gentle neutral isometric work.",
    "- If hypertension / cardiac caution is reported: avoid max isometric breath-holds (Valsalva) and all-out sprint intervals; keep tempo steady with longer rests.",
    "Every exercise MUST include a clear, actionable `form_cue`, `completed: false`, and realistic sets/reps/rest_seconds.",
    "Set `is_recovery_adjusted: false` on all freshly generated training days.",
  ].join("\n");

  const prompt = [
    `Generate a ${params.daysPerWeek}-day personalized weekly workout split for member "${params.memberName}".`,
    `Fitness Goal: ${params.fitnessGoal}`,
    `Fitness Level: ${params.fitnessLevel}`,
    `Reported Injuries / Medical Conditions: ${params.injuries || "None"}`,
    params.healthNotes ? `Additional Member Health Notes & Constraints: ${params.healthNotes}` : "",
    params.planTitle ? `Preferred Plan Title: ${params.planTitle}` : "",
    `Return exactly ${params.daysPerWeek} distinct training day objects in the routines array.`,
  ]
    .filter(Boolean)
    .join("\n");

  const validated = await generateStructuredJson({
    prompt,
    systemInstruction,
    responseJsonSchema: GENERATED_PLAN_JSON_SCHEMA,
    zodSchema: generatedPlanZodSchema,
  });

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
  medicalCondition?: string;
  issueDescription?: string;
  targetDayRoutine: WorkoutRoutineDay;
  notes?: string;
}

export async function rebalanceRoutineForFatigue(
  params: RebalanceDayParams
): Promise<{
  adjusted_day: WorkoutRoutineDay;
  avoid_workouts: AvoidedWorkoutItem[];
  recovery_tips: string[];
  ai_adjustment_note: string;
  alert_banner: string;
}> {
  const systemInstruction = [
    "You are FitSync AI's Clinical Recovery, Injury Triage & Auto-Regulation Engine.",
    "A member has reported elevated fatigue/soreness AND/OR a specific medical condition/issue (such as fracture, spinal injury, joint sprain, lower back pain, cardiac caution, etc.).",
    "1. Swap high-risk or heavy exercises in today's scheduled routine for completely safe, low-impact restorative/rehab movements that DO NOT stress the reported medical condition or fracture/injury.",
    "2. Populate `avoid_workouts` with 3 to 4 SPECIFIC exercises the user MUST AVOID right now, tagging each with the best matching `picture_key` from: spinal_loading, spinal_flexion_twist, high_impact_jumping, deep_knee_shear, fracture_weight_bearing, overhead_shoulder_stress, high_cardiac_strain, heavy_compound_strain.",
    "3. Populate `recovery_tips` with 4 to 6 clear, caring, practical safety tips for the user (sleep/positioning, ice vs warmth, pain-stop threshold, physician clearance reminder for fractures/spinal issues).",
    "4. Set `completed: false` for all replacement exercises.",
    "5. Provide `ai_adjustment_note` for the trainer notification feed and a concise `alert_banner` for the user dashboard.",
  ].join("\n");

  const combinedCondition =
    [params.medicalCondition, params.injuries]
      .filter((s) => s && s.trim() && s.trim().toLowerCase() !== "none")
      .join("; ") || "None specified";

  const prompt = [
    `Member: ${params.memberName}`,
    `Fitness Goal: ${params.fitnessGoal}`,
    `Active Medical Condition / Injury Profile: ${combinedCondition}`,
    params.issueDescription
      ? `Member Problem Description: "${params.issueDescription}"`
      : "",
    `Pre-Workout Readiness Check-in: Sleep Score = ${params.sleepScore}/5, Soreness Score = ${params.sorenessScore}/5`,
    params.notes ? `Additional Notes: ${params.notes}` : "",
    `Current Scheduled Routine (${params.targetDayRoutine.day} - ${params.targetDayRoutine.focus}):`,
    JSON.stringify(params.targetDayRoutine.exercises, null, 2),
    "Adapt today's workout, list workouts to avoid with picture keys, and give clinical recovery tips.",
  ]
    .filter(Boolean)
    .join("\n");

  const validated = await generateStructuredJson({
    prompt,
    systemInstruction,
    responseJsonSchema: REBALANCED_DAY_JSON_SCHEMA,
    zodSchema: rebalancedRoutineZodSchema,
  });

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

  const avoidWorkouts: AvoidedWorkoutItem[] = validated.avoid_workouts
    .slice(0, 4)
    .map((item) => ({
      name: item.name,
      body_part: item.body_part,
      reason: item.reason,
      picture_key: sanitizeAvoidKey(item.picture_key),
    }));

  return {
    adjusted_day: adjustedDay,
    avoid_workouts: avoidWorkouts,
    recovery_tips: validated.recovery_tips.slice(0, 6),
    ai_adjustment_note: validated.ai_adjustment_note,
    alert_banner: validated.alert_banner,
  };
}

export interface GenerateDietPlanParams {
  memberName: string;
  fitnessGoal: string;
  injuries: string;
  medicalCondition?: string;
  issueDescription?: string;
  dietPreference: string;
}

export async function generateAdaptiveDietPlan(
  params: GenerateDietPlanParams
): Promise<{
  daily_calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  hydration_liters: number;
  condition_focus_note: string;
  meals: DietMealItem[];
  foods_to_include: string[];
  foods_to_avoid: string[];
}> {
  const systemInstruction = [
    "You are FitSync AI's Clinical Sports Nutritionist & Healing Diet Planner.",
    "Build a practical, realistic 1-day structured recovery & fitness meal plan tailored to the user's medical condition, injuries, goal, and dietary preference.",
    "Include accessible whole foods (Indian + international studio options: paneer, lentils, eggs/chicken/fish if non-veg, curd, oats, ragi/sesame for calcium, turmeric, ginger, leafy greens).",
    "NUTRITION-BY-CONDITION RULES:",
    "- Fracture / Healing Bone: prioritize Calcium, Vitamin D3, Vitamin K2, Protein/Collagen precursors, Vitamin C, Magnesium, and Zinc for bone callus remodeling; advise limiting excess caffeine/cola.",
    "- Spinal Injury / Disc / Back Pain / Swelling: emphasize Omega-3s, turmeric/curcumin, magnesium, adequate protein, and low refined sugar to calm neural/tissue inflammation.",
    "- Knee / Ligament / Tendon Strain: emphasize Collagen support (Vitamin C + amino acids) and anti-inflammatory spices.",
    "Respect Vegetarian / Eggetarian / Vegan / Non-Vegetarian strictly.",
  ].join("\n");

  const conditionText =
    [params.medicalCondition, params.injuries]
      .filter((s) => s && s.trim() && s.trim().toLowerCase() !== "none")
      .join("; ") || "None";

  const prompt = [
    `Member: ${params.memberName}`,
    `Fitness Goal: ${params.fitnessGoal}`,
    `Dietary Preference: ${params.dietPreference}`,
    `Medical Conditions / Injuries: ${conditionText}`,
    params.issueDescription
      ? `Member Problem Description: "${params.issueDescription}"`
      : "",
    "Generate daily macros, hydration liters, 4 structured meals, foods to include, and foods to avoid.",
  ]
    .filter(Boolean)
    .join("\n");

  const validated = await generateStructuredJson({
    prompt,
    systemInstruction,
    responseJsonSchema: DIET_PLAN_JSON_SCHEMA,
    zodSchema: dietPlanZodSchema,
  });

  return {
    daily_calories: validated.daily_calories,
    protein_g: validated.protein_g,
    carbs_g: validated.carbs_g,
    fats_g: validated.fats_g,
    hydration_liters: Number(validated.hydration_liters.toFixed(1)),
    condition_focus_note: validated.condition_focus_note,
    meals: validated.meals.slice(0, 6),
    foods_to_include: validated.foods_to_include.slice(0, 8),
    foods_to_avoid: validated.foods_to_avoid.slice(0, 6),
  };
}
