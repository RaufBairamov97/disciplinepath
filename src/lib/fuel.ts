/**
 * How much someone should eat, from their body, goal, sport and training time.
 *
 * Rest energy: Mifflin-St Jeor (ncbi.nlm.nih.gov/books/NBK278991).
 * Protein, carbs and fat: the ranges of the sports nutrition position stands,
 * 1.2 to 2.0 g of protein per kilo (up to 2.7 while losing fat), 3 to 5 g of
 * carbs on light days, 5 to 7 at an hour a day and 6 to 10 for long endurance
 * training, and 20 to 35% of calories from fat (pmc.ncbi.nlm.nih.gov/articles/PMC5753973).
 */
import type { MacroTargets, Onboarding } from "./dp-types";

/** Daily life without the training, which is added on its own. */
const DAILY_LIFE: Record<string, number> = {
  sedentary: 1.2,
  light: 1.3,
  moderate: 1.4,
  high: 1.55,
  athlete: 1.65,
};

type SportKind = "endurance" | "team" | "gym";

function sportKind(sport: string): SportKind {
  if (/run|marathon|triath|cycl|swim|row|endur/i.test(sport)) return "endurance";
  if (
    /foot|soccer|rugby|hockey|basket|handball|tennis|padel|squash|volley|box|mma|martial/i.test(
      sport,
    )
  )
    return "team";
  return "gym";
}

/** Energy above rest, in kcal per kilo and hour. */
const TRAINING_COST: Record<SportKind, number> = { endurance: 7, team: 5.5, gym: 4 };
/** Grams per kilo. */
const PROTEIN: Record<SportKind, number> = { endurance: 1.5, team: 1.6, gym: 1.5 };

const answer = (o: Onboarding, question: string) =>
  new RegExp(`${question}: ([^·\\n]+)`).exec(o.otherConditions ?? "")?.[1]?.trim();

export const dietOf = (o: Onboarding | null) => (o ? answer(o, "Diet style") : undefined);
export const mealsPerDay = (o: Onboarding | null) =>
  Math.min(5, Math.max(2, parseInt((o && answer(o, "Meals per day")) || "4", 10) || 4));
const trainingDays = (o: Onboarding) => parseInt(answer(o, "Training days") ?? "4", 10) || 4;
const trainingMinutes = (o: Onboarding) => parseInt(answer(o, "Session length") ?? "45", 10) || 45;

/** The formula differs by sex. Without an answer it uses the middle. */
const sexConstant = (o: Onboarding) => {
  const sex = answer(o, "Sex");
  return sex === "Male" ? 5 : sex === "Female" ? -161 : -78;
};

const round = (n: number, to: number) => Math.round(n / to) * to;

/** What to eat on a day with or without training. */
export function targetsForDay(o: Onboarding, trains: boolean): MacroTargets {
  const meters = o.height / 100;
  const kind = sportKind(o.sport ?? "");
  const rest = 10 * o.weight + 6.25 * o.height - 5 * o.age + sexConstant(o);
  const life = rest * (DAILY_LIFE[o.activityLevel] ?? 1.3);
  const training = trains ? TRAINING_COST[kind] * o.weight * (trainingMinutes(o) / 60) : 0;

  // Someone who is already light should not lose more.
  const canLose = o.weight / meters ** 2 >= 20;
  const change =
    o.goal === "fat-loss" && canLose
      ? -Math.min(500, life * 0.2)
      : o.goal === "muscle-gain"
        ? Math.min(350, life * 0.12)
        : 0;
  // Never below what the body uses at rest.
  const kcal = Math.max(rest, life + training + change);

  // Extra body fat does not need more protein.
  const proteinWeight = Math.min(o.weight, 27 * meters ** 2);
  const perKilo = o.goal === "fat-loss" ? 2 : o.goal === "muscle-gain" ? 1.8 : PROTEIN[kind];
  const protein = Math.round(proteinWeight * perKilo);
  const fatShare = dietOf(o) === "Low carb" ? 0.4 : kind === "endurance" ? 0.25 : 0.3;
  // The same fat every day, so the extra food on training days is carbs.
  const fat = Math.round((Math.max(rest, life + change) * fatShare) / 9);
  const carbs = Math.max(50, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return {
    kcal: round(protein * 4 + carbs * 4 + fat * 9, 10),
    protein,
    carbs,
    fat,
    overriddenByCoach: false,
  };
}

/** The average day of a week. */
export function computeMacros(o: Onboarding): MacroTargets {
  const share = Math.min(7, trainingDays(o)) / 7;
  const on = targetsForDay(o, true);
  const off = targetsForDay(o, false);
  const mix = (key: "protein" | "carbs" | "fat") =>
    Math.round(on[key] * share + off[key] * (1 - share));
  const [protein, carbs, fat] = [mix("protein"), mix("carbs"), mix("fat")];
  return {
    kcal: round(protein * 4 + carbs * 4 + fat * 9, 10),
    protein,
    carbs,
    fat,
    overriddenByCoach: false,
  };
}

/** One day's targets. Numbers from the coach are the same every day. */
export const dayTargets = (
  macros: MacroTargets,
  o: Onboarding | null,
  trains: boolean,
): MacroTargets => (macros.overriddenByCoach || !o ? macros : targetsForDay(o, trains));
