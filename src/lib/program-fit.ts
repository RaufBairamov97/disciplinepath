/**
 * Program fit maths — shared by the client wizard and the onboarding API so
 * both sides always produce the same numbers.
 *
 * BMR: Mifflin-St Jeor. TDEE: BMR x activity multiplier.
 * Macros: protein from bodyweight, fat as a share of calories, carbs as the
 * remainder.
 */
import { z } from "zod";

export const FITNESS_GOALS = [
  { id: "weight-loss", label: "Weight loss", body: "Drop body fat, keep strength." },
  { id: "muscle-gain", label: "Muscle gain", body: "Add size and strength." },
  { id: "endurance", label: "Endurance", body: "Go longer, recover faster." },
  { id: "general-health", label: "General health", body: "Feel better, move better." },
] as const;

export const EXPERIENCE_LEVELS = [
  { id: "beginner", label: "Beginner", body: "Under a year of consistent training." },
  { id: "intermediate", label: "Intermediate", body: "1-3 years, know the basics." },
  { id: "advanced", label: "Advanced", body: "3+ years, structured programmes." },
] as const;

export const EQUIPMENT_OPTIONS = [
  { id: "bodyweight", label: "Bodyweight", body: "No kit required." },
  { id: "dumbbells", label: "Dumbbells", body: "Adjustable or fixed pairs." },
  { id: "resistance-bands", label: "Resistance bands", body: "Loops or tubes." },
  { id: "barbell", label: "Barbell", body: "Bar, plates, ideally a rack." },
  { id: "full-gym", label: "Full gym", body: "Machines, racks, free weights." },
] as const;

export const ACTIVITY_LEVELS = [
  { id: "sedentary", label: "Sedentary", body: "Desk job, little movement", multiplier: 1.2 },
  { id: "light", label: "Light", body: "1-2 sessions / week", multiplier: 1.375 },
  { id: "moderate", label: "Moderate", body: "3-4 sessions / week", multiplier: 1.55 },
  { id: "high", label: "High", body: "5-6 sessions / week", multiplier: 1.725 },
  { id: "athlete", label: "Athlete", body: "Twice daily / competitive", multiplier: 1.9 },
] as const;

export const goalIds = FITNESS_GOALS.map((g) => g.id) as [string, ...string[]];
export const experienceIds = EXPERIENCE_LEVELS.map((e) => e.id) as [string, ...string[]];
export const equipmentIds = EQUIPMENT_OPTIONS.map((e) => e.id) as [string, ...string[]];
export const activityIds = ACTIVITY_LEVELS.map((a) => a.id) as [string, ...string[]];

/** Full questionnaire submission accepted by POST /api/v1/user/onboarding. */
export const onboardingSubmissionSchema = z.object({
  goal: z.enum(goalIds),
  experienceLevel: z.enum(experienceIds),
  equipment: z.array(z.enum(equipmentIds)).min(1, "Pick at least one equipment option").max(5),
  age: z.number().int().min(13, "Age must be 13 or over").max(99),
  heightCm: z.number().min(120).max(230),
  currentWeightKg: z.number().min(30).max(300),
  targetWeightKg: z.number().min(30).max(300),
  activityLevel: z.enum(activityIds),
});

export type OnboardingSubmission = z.infer<typeof onboardingSubmissionSchema>;

export type ProgramFit = {
  bmr: number;
  tdee: number;
  targetKcal: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type UserProfile = OnboardingSubmission &
  ProgramFit & {
    isOnboarded: boolean;
    updatedAt: string;
  };

export function activityMultiplier(id: string): number {
  return ACTIVITY_LEVELS.find((a) => a.id === id)?.multiplier ?? 1.4;
}

export function calculateProgramFit(input: OnboardingSubmission): ProgramFit {
  // Mifflin-St Jeor, sex-neutral midpoint constant (+5 male / -161 female).
  const bmr = Math.round(10 * input.currentWeightKg + 6.25 * input.heightCm - 5 * input.age - 78);
  const tdee = Math.round(bmr * activityMultiplier(input.activityLevel));

  let targetKcal = tdee;
  if (input.goal === "weight-loss") targetKcal -= 450;
  if (input.goal === "muscle-gain") targetKcal += 350;

  // Direction of travel between current and target weight nudges it further.
  const delta = input.targetWeightKg - input.currentWeightKg;
  if (delta <= -5) targetKcal -= 100;
  if (delta >= 5) targetKcal += 100;

  targetKcal = Math.max(1200, Math.round(targetKcal / 10) * 10);

  const proteinPerKg =
    input.goal === "muscle-gain" ? 2.0 : input.goal === "weight-loss" ? 2.2 : 1.8;
  const protein = Math.round(input.currentWeightKg * proteinPerKg);
  const fatShare = input.goal === "endurance" ? 0.22 : 0.25;
  const fat = Math.round((targetKcal * fatShare) / 9);
  const carbs = Math.max(60, Math.round((targetKcal - protein * 4 - fat * 9) / 4));

  return { bmr, tdee, targetKcal, protein, carbs, fat };
}
