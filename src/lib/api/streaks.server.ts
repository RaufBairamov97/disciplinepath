/**
 * Streak & milestone service layer.
 *
 * `updateUserStreak` is called whenever a user records an active day (logging a
 * workout or hitting their daily targets). It is idempotent per UTC day, so
 * repeated calls on the same day never inflate the streak.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { AppError } from "./app-error";
import {
  dayKey,
  emptyStreakStats,
  nextStreak,
  newlyUnlocked,
  type BadgeId,
  type StreakStats,
} from "@/lib/gamification";

export type ActivityKind = "workout" | "daily-targets";

export type StreakUpdate = StreakStats & {
  /** Badges unlocked by this specific update — the UI celebrates these. */
  unlockedNow: BadgeId[];
  /** False when the user had already been active today. */
  isNewDay: boolean;
};

type Client = SupabaseClient<Database>;

const COLUMNS = "current_streak, longest_streak, last_active_date, total_workouts, unlocked_badges";

export async function getUserStreak(supabase: Client, userId: string): Promise<StreakStats> {
  const { data, error } = await supabase
    .from("user_profiles")
    .select(COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw AppError.internal(error.message);
  if (!data) return emptyStreakStats;

  return {
    currentStreak: data.current_streak ?? 0,
    longestStreak: data.longest_streak ?? 0,
    lastActiveDate: data.last_active_date ?? null,
    totalWorkouts: data.total_workouts ?? 0,
    unlockedBadges: data.unlocked_badges ?? [],
  };
}

/**
 * Recalculates and persists the user's active-day streak, workout count and
 * unlocked milestone badges.
 */
export async function updateUserStreak(
  supabase: Client,
  userId: string,
  options: { activity?: ActivityKind; today?: string } = {},
): Promise<StreakUpdate> {
  const activity = options.activity ?? "workout";
  const today = options.today ?? dayKey();

  const { data: existing, error: readError } = await supabase
    .from("user_profiles")
    .select(COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();

  if (readError) throw AppError.internal(readError.message);

  // Members who completed the 20-question assessment (rather than the
  // program-fit flow) have no profile row yet. Create a neutral placeholder —
  // is_onboarded stays false, so nothing treats it as real questionnaire data.
  if (!existing) {
    const { error: seedError } = await supabase.from("user_profiles").insert({
      user_id: userId,
      goal: "general-health",
      experience_level: "beginner",
      equipment: [],
      age: 0,
      height_cm: 0,
      current_weight_kg: 0,
      target_weight_kg: 0,
      activity_level: "moderate",
      bmr: 0,
      tdee: 0,
      target_kcal: 0,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      is_onboarded: false,
    });
    if (seedError) throw AppError.internal(seedError.message);
  }

  const prev: StreakStats = {
    currentStreak: existing?.current_streak ?? 0,
    longestStreak: existing?.longest_streak ?? 0,
    lastActiveDate: existing?.last_active_date ?? null,
    totalWorkouts: existing?.total_workouts ?? 0,
    unlockedBadges: existing?.unlocked_badges ?? [],
  };

  const advanced = nextStreak(prev, today);
  const totalWorkouts = activity === "workout" ? prev.totalWorkouts + 1 : prev.totalWorkouts;

  const unlockedNow = newlyUnlocked(
    { longestStreak: advanced.longestStreak, totalWorkouts },
    prev.unlockedBadges,
  );
  const unlockedBadges = [...prev.unlockedBadges, ...unlockedNow];

  const { error: writeError } = await supabase
    .from("user_profiles")
    .update({
      current_streak: advanced.currentStreak,
      longest_streak: advanced.longestStreak,
      last_active_date: advanced.lastActiveDate,
      total_workouts: totalWorkouts,
      unlocked_badges: unlockedBadges,
    })
    .eq("user_id", userId);

  if (writeError) throw AppError.internal(writeError.message);

  return {
    currentStreak: advanced.currentStreak,
    longestStreak: advanced.longestStreak,
    lastActiveDate: advanced.lastActiveDate,
    totalWorkouts,
    unlockedBadges,
    unlockedNow,
    isNewDay: advanced.isNewDay,
  };
}
