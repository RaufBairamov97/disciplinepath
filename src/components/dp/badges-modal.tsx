/**
 * BadgesModal — every milestone, unlocked and locked, with live progress
 * toward the ones still out of reach.
 */
import { Check, Lock } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { BADGES, type StreakStats } from "@/lib/gamification";

export function BadgesModal({
  open,
  onOpenChange,
  stats,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stats: StreakStats;
}) {
  const unlockedCount = BADGES.filter((b) => stats.unlockedBadges.includes(b.id)).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="dp-display text-xl font-black uppercase tracking-tight">
            Milestones
          </DialogTitle>
          <DialogDescription>
            {unlockedCount} of {BADGES.length} unlocked. Streak badges come from consecutive active
            days, volume badges from logged sessions.
          </DialogDescription>
        </DialogHeader>

        <ul className="mt-2 space-y-3">
          {BADGES.map((badge) => {
            const unlocked = stats.unlockedBadges.includes(badge.id);
            const progressValue =
              badge.kind === "streak" ? stats.longestStreak : stats.totalWorkouts;
            const pct = Math.min(100, Math.round((progressValue / badge.threshold) * 100));
            return (
              <li
                key={badge.id}
                className={cn(
                  "border border-border p-4",
                  unlocked ? "bg-surface/60" : "bg-card opacity-80",
                )}
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-border">
                    {unlocked ? (
                      <Check className="h-4 w-4 text-foreground" />
                    ) : (
                      <Lock className="h-4 w-4 text-muted-foreground" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-foreground">{badge.title}</p>
                    <p className="text-xs text-muted-foreground">{badge.description}</p>
                    {!unlocked && (
                      <div className="mt-3">
                        <Progress value={pct} className="h-1.5" />
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {Math.min(progressValue, badge.threshold)} / {badge.threshold}{" "}
                          {badge.kind === "streak" ? "days" : "workouts"}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
