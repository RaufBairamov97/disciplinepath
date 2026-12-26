/**
 * Streak state for the UI.
 *
 * Signed-in accounts read and write the streak through the API (the source of
 * truth). Guests and demo accounts keep an equivalent streak in their own
 * browser using the exact same pure functions, so the numbers behave
 * identically before someone creates an account.
 */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiClientError } from "@/lib/api/client";
import {
  emptyStreakStats,
  newlyUnlocked,
  nextStreak,
  type BadgeId,
  type StreakStats,
} from "@/lib/gamification";
import { todayKey, useDP } from "@/lib/dp-store";

const LOCAL_KEY = "dp.streak.local";

type ActivityKind = "workout" | "daily-targets";
type StreakEnvelope = { data: { streak: StreakStats & { unlockedNow?: BadgeId[] } } };

function readLocal(): StreakStats {
  if (typeof window === "undefined") return emptyStreakStats;
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    return raw
      ? { ...emptyStreakStats, ...(JSON.parse(raw) as Partial<StreakStats>) }
      : emptyStreakStats;
  } catch {
    return emptyStreakStats;
  }
}

function writeLocal(stats: StreakStats) {
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(stats));
  } catch {
    /* storage unavailable */
  }
}

function advanceLocal(activity: ActivityKind): { stats: StreakStats; unlockedNow: BadgeId[] } {
  const prev = readLocal();
  const advanced = nextStreak(prev, todayKey());
  const totalWorkouts = activity === "workout" ? prev.totalWorkouts + 1 : prev.totalWorkouts;
  const unlockedNow = newlyUnlocked(
    { longestStreak: advanced.longestStreak, totalWorkouts },
    prev.unlockedBadges,
  );
  const stats: StreakStats = {
    currentStreak: advanced.currentStreak,
    longestStreak: advanced.longestStreak,
    lastActiveDate: advanced.lastActiveDate,
    totalWorkouts,
    unlockedBadges: [...prev.unlockedBadges, ...unlockedNow],
  };
  writeLocal(stats);
  return { stats, unlockedNow };
}

export function useStreak() {
  const { state } = useDP();
  const remote = Boolean(state.user) && state.user?.provider !== "demo";
  const queryClient = useQueryClient();
  const queryKey = React.useMemo(
    () => ["users", "streak", state.user?.id ?? "guest"],
    [state.user?.id],
  );

  const query = useQuery({
    queryKey,
    staleTime: 30_000,
    // Auto-refresh: re-check the streak when the tab regains focus and once a
    // minute in the background, so the Today page never shows stale numbers.
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    queryFn: async (): Promise<StreakStats> => {
      if (!remote) return readLocal();
      try {
        const res = await apiClient.get<StreakEnvelope>("/v1/users/streak");
        return res?.data?.streak ?? emptyStreakStats;
      } catch (error) {
        // Not onboarded yet / offline — fall back to the local record.
        if (error instanceof ApiClientError) return readLocal();
        throw error;
      }
    },
  });

  const mutation = useMutation({
    mutationFn: async (activity: ActivityKind = "workout") => {
      if (!remote) return advanceLocal(activity);
      try {
        const res = await apiClient.post<StreakEnvelope>("/v1/users/streak", {
          activity,
          today: todayKey(),
        });
        const streak = res?.data?.streak;
        if (!streak) return advanceLocal(activity);
        return { stats: streak as StreakStats, unlockedNow: streak.unlockedNow ?? [] };
      } catch (error) {
        if (error instanceof ApiClientError) return advanceLocal(activity);
        throw error;
      }
    },
    onSuccess: (result) => {
      queryClient.setQueryData(queryKey, result.stats);
    },
  });

  return {
    stats: query.data ?? emptyStreakStats,
    isLoading: query.isLoading,
    recordActivity: mutation.mutateAsync,
    isRecording: mutation.isPending,
  };
}
