/**
 * What a coach changed in one client's workouts and meals. Everything the coach
 * did not touch keeps coming from the app's own plan.
 */
import { z } from "zod";
import type { MacroTargets, Onboarding } from "./dp-types";
import { buildPlan, estimateMinutes, swapForJoints, type Session } from "./dp-workouts";
import { showExercises } from "./exercise-guide";
import {
  buildMealPlan,
  foodProblems,
  MEAL_SLOTS,
  type PlannedItem,
  type PlannedMeal,
} from "./meal-plan";
import { dateInWeek, DAYS } from "./training-week";

export const MAX_EXERCISES = 15;
export const MAX_MEALS = 8;

const line = (max: number) => z.string().trim().max(max);
const daySchema = z.enum(DAYS);

const exerciseSchema = z.object({
  // The arrow marks the app's own swaps, so it cannot be part of a name.
  name: line(80)
    .min(1)
    .transform((name) => name.replaceAll("→", "to")),
  sets: z.number().int().min(1).max(20),
  reps: line(40).min(1),
  rest: z.number().int().min(0).max(900),
  note: line(200).optional(),
});
const workoutDaySchema = z.object({
  day: daySchema,
  title: line(60).min(1),
  exercises: z.array(exerciseSchema).min(1).max(MAX_EXERCISES),
});
const workoutDaysSchema = z.array(workoutDaySchema).max(7);
const workoutsSchema = z.object({
  /** For every week without its own plan. */
  every: workoutDaysSchema.optional(),
  /** By the date of that week's Monday. */
  weeks: z.record(z.string(), workoutDaysSchema).optional(),
});

const mealSchema = z.object({
  slot: z.enum(MEAL_SLOTS),
  title: line(80).min(1),
  foods: z
    .array(z.object({ name: line(60).min(1), amount: line(30) }))
    .min(1)
    .max(15),
  protein: z.number().int().min(0).max(300),
  carbs: z.number().int().min(0).max(500),
  fat: z.number().int().min(0).max(200),
  note: line(300).optional(),
});
const targetsSchema = z.object({
  protein: z.number().int().min(30).max(500),
  carbs: z.number().int().min(0).max(1000),
  fat: z.number().int().min(10).max(250),
});
const mealsSchema = z.object({
  targets: targetsSchema.optional(),
  days: z.record(daySchema, z.array(mealSchema).max(MAX_MEALS)).optional(),
});

export type CoachExercise = z.infer<typeof exerciseSchema>;
export type CoachDay = z.infer<typeof workoutDaySchema>;
export type CoachWorkouts = z.infer<typeof workoutsSchema>;
export type CoachMeal = z.infer<typeof mealSchema>;
export type CoachTargets = z.infer<typeof targetsSchema>;
export type CoachMeals = z.infer<typeof mealsSchema>;

export { workoutDaysSchema, mealsSchema };

export const caloriesOf = (m: CoachTargets) => m.protein * 4 + m.carbs * 4 + m.fat * 9;

/** Plans from before this page were typed as text: "Back squat 4×6", one a line. */
function readOldWorkouts(value: unknown): CoachWorkouts {
  const old = z
    .array(z.object({ day: z.string(), title: z.string(), exercises: z.string() }))
    .safeParse(value);
  if (!old.success) return {};
  const every = old.data.flatMap((d) => {
    const day = DAYS.find((short) => d.day.trim().toLowerCase().startsWith(short.toLowerCase()));
    const exercises = d.exercises
      .split("\n")
      .map((text) => text.trim())
      .filter(Boolean)
      .slice(0, MAX_EXERCISES)
      .map((text) => {
        const numbers = /^(.+?)\s+(\d+)\s*[x×]\s*(\d+.*)$/i.exec(text);
        return {
          name: (numbers?.[1] ?? text).slice(0, 80),
          sets: Math.min(20, Math.max(1, Number(numbers?.[2] ?? 1))),
          reps: (numbers?.[3] ?? "as your coach told you").slice(0, 40),
          rest: 60,
        };
      });
    return day && exercises.length > 0
      ? [{ day, title: d.title.trim().slice(0, 60) || "Workout", exercises }]
      : [];
  });
  const unique = every.filter((d, i) => every.findIndex((other) => other.day === d.day) === i);
  return unique.length > 0 ? { every: unique } : {};
}

export function readWorkouts(value: unknown): CoachWorkouts {
  const saved = workoutsSchema.safeParse(value);
  return saved.success ? saved.data : readOldWorkouts(value);
}

export function readMeals(value: unknown): CoachMeals {
  const saved = mealsSchema.safeParse(value);
  if (!saved.success) return {};
  if (saved.data.targets || saved.data.days) return saved.data;
  const old = targetsSchema.safeParse(value);
  return old.success ? { targets: old.data } : {};
}

/* Workouts ------------------------------------------------------------ */

export const weekStart = (weeksAhead: number, now = new Date()) =>
  dateInWeek("Mon", inWeeks(weeksAhead, now));

const inWeeks = (weeks: number, now: Date) => {
  const date = new Date(now);
  date.setDate(date.getDate() + weeks * 7);
  return date;
};

/** The app's workouts as the coach edits them: plain names and numbers. */
const toCoachDay = (session: Session): CoachDay => ({
  day: session.day as CoachDay["day"],
  title: session.title.replace(" — ", ", "),
  exercises: showExercises(session.exercises).map((ex) => {
    const note = [ex.insteadOf && `Instead of ${ex.insteadOf}.`, ex.note].filter(Boolean).join(" ");
    return {
      name: ex.name,
      sets: ex.sets,
      reps: ex.reps,
      rest: ex.rest,
      ...(note && { note: note.slice(0, 200) }),
    };
  }),
});

const byWeekday = (a: { day: string }, b: { day: string }) =>
  DAYS.findIndex((d) => d === a.day) - DAYS.findIndex((d) => d === b.day);

/** The workouts of one week, and who made them. */
export function workoutsInWeek(
  saved: CoachWorkouts,
  onboarding: Onboarding | null,
  weeksAhead = 0,
  now = new Date(),
): { sessions: Session[]; byCoach: boolean } {
  const days = saved.weeks?.[weekStart(weeksAhead, now)] ?? saved.every;
  if (!days) return { sessions: buildPlan(onboarding, inWeeks(weeksAhead, now)), byCoach: false };
  return {
    byCoach: true,
    sessions: [...days].sort(byWeekday).map((d) => ({
      day: d.day,
      title: d.title,
      focus: "",
      block: "",
      minutes: estimateMinutes(d.exercises),
      exercises: d.exercises,
    })),
  };
}

/** The same week, ready for the coach to edit. */
export function daysToEdit(
  saved: CoachWorkouts,
  onboarding: Onboarding,
  weeksAhead: number,
): CoachDay[] {
  const { sessions, byCoach } = workoutsInWeek(saved, onboarding, weeksAhead);
  if (!byCoach) return sessions.map(toCoachDay).sort(byWeekday);
  return [...(saved.weeks?.[weekStart(weeksAhead)] ?? saved.every ?? [])].sort(byWeekday);
}

export function saveWeek(saved: CoachWorkouts, week: string, days: CoachDay[]): CoachWorkouts {
  const thisWeek = weekStart(0);
  const upcoming = Object.entries(saved.weeks ?? {}).filter(([start]) => start >= thisWeek);
  return { ...saved, weeks: { ...Object.fromEntries(upcoming), [week]: days } };
}

/** What the app would tell someone with these joint problems about an exercise. */
export function jointWarning(name: string, joints: string[]): string | null {
  const swapped = swapForJoints({ name, sets: 1, reps: "1", rest: 0 }, joints);
  if (swapped.name === name) return null;
  const [shown] = showExercises([swapped]);
  if (swapped.name.includes(" → "))
    return shown && shown.name.toLowerCase() !== name.trim().toLowerCase()
      ? `The app would use ${shown.name} instead.`
      : null;
  return swapped.note ?? null;
}

/* Meals --------------------------------------------------------------- */

const readAmount = (amount: string): Pick<PlannedItem, "qty" | "unit"> => {
  const parts = /^(\d+(?:\.\d+)?)\s*(.*)$/.exec(amount);
  return parts ? { qty: Number(parts[1]), unit: parts[2] ?? "" } : { qty: 1, unit: amount };
};

const toPlannedMeal = (meal: CoachMeal): PlannedMeal => ({
  slot: meal.slot,
  title: meal.title,
  steps: meal.note ? [meal.note] : [],
  items: meal.foods.map((food) => ({ ...food, ...readAmount(food.amount) })),
  kcal: caloriesOf(meal),
  protein: meal.protein,
  carbs: meal.carbs,
  fat: meal.fat,
});

const toCoachMeal = (meal: PlannedMeal): CoachMeal => ({
  slot: meal.slot,
  title: meal.title,
  foods: meal.items.map(({ name, amount }) => ({ name, amount })),
  protein: meal.protein,
  carbs: meal.carbs,
  fat: meal.fat,
  ...(meal.steps.length > 0 && { note: meal.steps.join(" ").slice(0, 300) }),
});

export const mealProblems = (meal: CoachMeal, onboarding: Onboarding | null) =>
  foodProblems(onboarding, [meal.title, ...meal.foods.map((food) => food.name)]);

const dayIndexOf = (day: string) => (DAYS.findIndex((d) => d === day) + 1) % 7;

/**
 * One day of meals. A coach's meal with something the client is allergic to is
 * left out, because they can add an allergy after the coach wrote it.
 */
export function mealsOnDay(
  saved: CoachMeals,
  macros: MacroTargets,
  onboarding: Onboarding | null,
  dayIndex = new Date().getDay(),
): PlannedMeal[] {
  const day = DAYS[(dayIndex + 6) % 7]!;
  const own = saved.days?.[day];
  if (!own) return buildMealPlan(macros, onboarding, dayIndex);
  return own
    .filter((meal) => mealProblems(meal, onboarding).allergic.length === 0)
    .map(toPlannedMeal);
}

/** One day of meals, ready for the coach to edit. */
export const mealsToEdit = (
  saved: CoachMeals,
  macros: MacroTargets,
  onboarding: Onboarding,
  day: CoachDay["day"],
): CoachMeal[] =>
  saved.days?.[day] ?? buildMealPlan(macros, onboarding, dayIndexOf(day)).map(toCoachMeal);
