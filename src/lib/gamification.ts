/**
 * Gamification domain model — shared by the server services and the UI.
 *
 * Pure functions only: no database, no browser APIs. `nextStreak` is the single
 * definition of how a consecutive-day streak advances, so the backend service
 * and any optimistic UI can never disagree.
 */

export type BadgeId =
  | "first-workout"
  | "ten-workouts"
  | "fifty-workouts"
  | "streak-3"
  | "streak-7"
  | "streak-14"
  | "streak-30"
  | "streak-100";

export type BadgeDefinition = {
  id: BadgeId;
  title: string;
  description: string;
  kind: "streak" | "volume";
  threshold: number;
};

export const BADGES: BadgeDefinition[] = [
  {
    id: "first-workout",
    title: "First Session Logged",
    description: "You showed up once. Everything starts here.",
    kind: "volume",
    threshold: 1,
  },
  {
    id: "streak-3",
    title: "3-Day Warm-Up",
    description: "Three active days back to back.",
    kind: "streak",
    threshold: 3,
  },
  {
    id: "streak-7",
    title: "7-Day Discipline Streak",
    description: "A full week of showing up. No missed days.",
    kind: "streak",
    threshold: 7,
  },
  {
    id: "ten-workouts",
    title: "First 10 Workouts Completed",
    description: "Ten sessions in the log. The habit is real.",
    kind: "volume",
    threshold: 10,
  },
  {
    id: "streak-14",
    title: "14-Day Lock-In",
    description: "Two straight weeks of active days.",
    kind: "streak",
    threshold: 14,
  },
  {
    id: "streak-30",
    title: "30-Day Standard",
    description: "A month of discipline, not motivation.",
    kind: "streak",
    threshold: 30,
  },
  {
    id: "fifty-workouts",
    title: "50 Workouts Completed",
    description: "Fifty sessions banked. That's a different athlete.",
    kind: "volume",
    threshold: 50,
  },
  {
    id: "streak-100",
    title: "100-Day Machine",
    description: "One hundred consecutive active days.",
    kind: "streak",
    threshold: 100,
  },
];

export function badgeById(id: string): BadgeDefinition | undefined {
  return BADGES.find((b) => b.id === id);
}

export type StreakStats = {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  totalWorkouts: number;
  unlockedBadges: string[];
};

export const emptyStreakStats: StreakStats = {
  currentStreak: 0,
  longestStreak: 0,
  lastActiveDate: null,
  totalWorkouts: 0,
  unlockedBadges: [],
};

/** UTC calendar day key (YYYY-MM-DD) — streaks are counted in UTC days. */
export function dayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.POSITIVE_INFINITY;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Advance a streak for an activity recorded on `today`.
 * - same day as last activity  → unchanged (idempotent, multiple logs per day)
 * - exactly one day later      → +1
 * - a gap, or first ever       → reset to 1
 */
export function nextStreak(
  prev: Pick<StreakStats, "currentStreak" | "longestStreak" | "lastActiveDate">,
  today: string,
): { currentStreak: number; longestStreak: number; lastActiveDate: string; isNewDay: boolean } {
  const last = prev.lastActiveDate;
  const gap = last ? daysBetween(last, today) : Number.POSITIVE_INFINITY;

  // Below 0 when the last day was saved on the server's clock, ahead of the person's.
  if (gap <= 0) {
    return {
      currentStreak: Math.max(1, prev.currentStreak),
      longestStreak: Math.max(prev.longestStreak, Math.max(1, prev.currentStreak)),
      lastActiveDate: today,
      isNewDay: false,
    };
  }

  const currentStreak = gap === 1 ? prev.currentStreak + 1 : 1;
  return {
    currentStreak,
    longestStreak: Math.max(prev.longestStreak, currentStreak),
    lastActiveDate: today,
    isNewDay: true,
  };
}

/** A streak that has not been continued today or yesterday is already broken. */
export function displayStreak(stats: StreakStats, today: string = dayKey()): number {
  if (!stats.lastActiveDate) return 0;
  const gap = daysBetween(stats.lastActiveDate, today);
  return gap <= 1 ? stats.currentStreak : 0;
}

/** Milestone verification: which badges the current numbers have earned. */
export function earnedBadges(
  stats: Pick<StreakStats, "longestStreak" | "totalWorkouts">,
): BadgeId[] {
  return BADGES.filter((b) =>
    b.kind === "streak" ? stats.longestStreak >= b.threshold : stats.totalWorkouts >= b.threshold,
  ).map((b) => b.id);
}

/** Badges earned now that were not already unlocked. */
export function newlyUnlocked(
  stats: Pick<StreakStats, "longestStreak" | "totalWorkouts">,
  already: string[],
): BadgeId[] {
  return earnedBadges(stats).filter((id) => !already.includes(id));
}
