/**
 * StreakCounter — consecutive active days with an animated indicator.
 *
 * The flame pulses while a streak is live; each of the last seven days is a
 * bar that fills in as the streak grows. A streak that was not continued today
 * or yesterday reads as zero (see `displayStreak`).
 */
import * as React from "react";
import { Flame, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { todayKey } from "@/lib/dp-store";
import { displayStreak, type StreakStats } from "@/lib/gamification";

export function StreakCounter({
  stats,
  className,
  onOpenBadges,
}: {
  stats: StreakStats;
  className?: string;
  onOpenBadges?: () => void;
}) {
  const current = displayStreak(stats, todayKey());
  const live = current > 0;
  const [bumped, setBumped] = React.useState(false);

  // Bump the number whenever the streak changes.
  React.useEffect(() => {
    setBumped(true);
    const timer = window.setTimeout(() => setBumped(false), 500);
    return () => window.clearTimeout(timer);
  }, [current]);

  return (
    <div className={cn("border border-border bg-card p-5", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span
            className={cn(
              "flex h-12 w-12 items-center justify-center border border-border bg-surface/60",
              live && "animate-pulse",
            )}
            aria-hidden="true"
          >
            <Flame className={cn("h-6 w-6", live ? "text-foreground" : "text-muted-foreground")} />
          </span>
          <div>
            <p className="dp-kicker">Active day streak</p>
            <p
              className={cn(
                "dp-display text-3xl font-black leading-none transition-transform duration-500",
                bumped ? "scale-110" : "scale-100",
              )}
              aria-live="polite"
            >
              {current}
              <span className="ml-1 text-base font-bold text-muted-foreground">
                {current === 1 ? "day" : "days"}
              </span>
            </p>
          </div>
        </div>
        {onOpenBadges && (
          <button
            type="button"
            onClick={onOpenBadges}
            className="flex min-h-11 items-center gap-2 border border-border px-3 text-xs font-bold uppercase tracking-wide text-foreground transition-colors hover:bg-surface/60"
          >
            <Trophy className="h-4 w-4" />
            {stats.unlockedBadges.length} badges
          </button>
        )}
      </div>

      <div
        className="mt-5 flex gap-1.5"
        role="img"
        aria-label={`${current} of the last 7 days active`}
      >
        {Array.from({ length: 7 }).map((_, index) => {
          const filled = index < Math.min(current, 7);
          return (
            <span
              key={index}
              className={cn(
                "h-2 flex-1 rounded-none transition-all duration-500",
                filled ? "bg-foreground" : "bg-border",
              )}
              style={{ transitionDelay: `${index * 60}ms` }}
            />
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="border border-border p-3">
          <p className="dp-kicker">Longest</p>
          <p className="dp-display text-lg font-black">{stats.longestStreak} days</p>
        </div>
        <div className="border border-border p-3">
          <p className="dp-kicker">Workouts</p>
          <p className="dp-display text-lg font-black">{stats.totalWorkouts}</p>
        </div>
      </div>

      {!live && stats.longestStreak > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Streak reset. One logged session today starts the next one.
        </p>
      )}
    </div>
  );
}
