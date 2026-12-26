/** Which workouts of this week are done. A new week starts empty on Monday. */
import type { Session } from "./dp-workouts";

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_NAMES: Record<string, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

const weekdayIndex = (now: Date) => (now.getDay() + 6) % 7;

/** The date of a weekday in the week of `now`, on the person's own clock. */
export function dateInWeek(day: string, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - weekdayIndex(now) + DAYS.findIndex((d) => d === day));
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
}

export const isDone = (completed: string[], day: string, now?: Date) =>
  completed.includes(dateInWeek(day, now));

export const doneThisWeek = (completed: string[], now?: Date) =>
  DAYS.filter((day) => isDone(completed, day, now)).length;

/** Today's workout, or the next one after a rest day. It can be in the week after. */
export function nextSession(plan: Session[], now = new Date(), weekAfter = plan) {
  for (let wait = 0; wait < 7; wait++) {
    const index = weekdayIndex(now) + wait;
    const session = (index < 7 ? plan : weekAfter).find((s) => s.day === DAYS[index % 7]);
    if (session) return { session, today: wait === 0 };
  }
  return null;
}
