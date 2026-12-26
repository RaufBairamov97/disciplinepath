/**
 * What a new person picked on the joining pages, kept on this device until
 * their account and questionnaire are done. No health data goes in here.
 */
import { z } from "zod";
import { PLAN_AMOUNTS } from "@/lib/plans";

const KEY = "dp_join_choice_v1";
/** Long enough to confirm an email, short enough not to surprise the next person on a shared device. */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const SPORTS = [
  "Tennis",
  "Football",
  "Basketball",
  "Soccer",
  "Swimming",
  "Running",
] as const;

/** Labels people see, with the goal the workout builder uses. */
export const GOALS = [
  { label: "Lose fat", goal: "fat-loss" },
  { label: "Build muscle", goal: "muscle-gain" },
  { label: "Get fit", goal: "health" },
] as const;

/** Everything people can train for. */
export type JoinFocus = (typeof SPORTS)[number] | (typeof GOALS)[number]["label"];

export const TRAINING_DAYS = [3, 4, 5] as const;

const choiceSchema = z.object({
  /** A sport from SPORTS or a label from GOALS. */
  focus: z.string().refine((f) => isFocus(f)),
  days: z.number().refine((d) => TRAINING_DAYS.some((t) => t === d)),
  amount: z.number().refine((a) => PLAN_AMOUNTS.some((p) => p === a)),
  /** They pressed "Start free week", so it starts once they have an account. */
  startTrial: z.boolean(),
  savedAt: z.number(),
});

export type JoinChoice = z.infer<typeof choiceSchema>;

export const DEFAULT_CHOICE = { focus: "", days: 4, amount: 30, startTrial: false };

function isFocus(focus: string) {
  return SPORTS.some((s) => s === focus) || GOALS.some((g) => g.label === focus);
}

export function readJoinChoice(): JoinChoice | null {
  try {
    const parsed = choiceSchema.safeParse(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
    if (!parsed.success || Date.now() - parsed.data.savedAt > MAX_AGE_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function saveJoinChoice(choice: Omit<JoinChoice, "savedAt">) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...choice, savedAt: Date.now() }));
  } catch {
    /* storage unavailable: the questionnaire asks again */
  }
}

export function clearJoinChoice() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}

/** The questionnaire answers that this choice already covers. */
export function assessmentFrom(choice: JoinChoice) {
  return { ...goalFrom(choice.focus), days: `${choice.days} days` };
}

/** Turns what people picked into the goal and sport the workout builder uses. */
export function goalFrom(focus: string) {
  const goal = GOALS.find((g) => g.label === focus);
  return {
    goal: goal ? goal.goal : "performance",
    sport: goal ? "General fitness" : focus,
  };
}
