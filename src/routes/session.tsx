import * as React from "react";
import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { MAIN_BUTTON, SOFT_BUTTON } from "@/components/dp/plain";
import { usePlanAccess } from "@/lib/coaching";
import { useDP } from "@/lib/dp-store";
import { showExercises, type ShownExercise } from "@/lib/exercise-guide";
import { badgeById } from "@/lib/gamification";
import { COACHING_MIN } from "@/lib/plans";
import { dateInWeek } from "@/lib/training-week";
import { useMyWorkouts } from "@/lib/use-coach-plan";
import { useFinishWorkout } from "@/lib/use-finish-workout";
import { cn } from "@/lib/utils";
import { loadProgress, saveProgress, type WorkoutProgress } from "@/lib/workout-session-cache";

export const Route = createFileRoute("/session")({
  staticData: { sitemap: false },
  validateSearch: z.object({ day: z.string().optional().catch(undefined) }),
  head: () => ({
    meta: [
      { title: "Your workout — DP" },
      { name: "description", content: "Your workout, one exercise at a time." },
      { property: "og:title", content: "Your workout — DP" },
      { property: "og:description", content: "Your workout, one exercise at a time." },
    ],
  }),
  component: SessionPage,
});

/** The workout runs from the same plan as the workout page, with the same changes for injuries. */
function SessionPage() {
  const { ready, allowed } = useDPGate({ requireRole: "client" });
  const { state } = useDP();
  const { day } = Route.useSearch();
  const workouts = useMyWorkouts();
  if (!ready || !allowed || !state.user || workouts.status === "loading") return <LoadingScreen />;

  const session =
    workouts.status === "ready"
      ? (workouts.plan.find((s) => s.day === day) ?? workouts.plan[0])
      : undefined;
  if (!session) return <Navigate to="/workouts" replace />;
  return (
    <Workout
      key={session.day}
      userId={state.user.id}
      day={session.day}
      exercises={showExercises(session.exercises)}
    />
  );
}

function Workout({
  userId,
  day,
  exercises: current,
}: {
  userId: string;
  day: string;
  exercises: ShownExercise[];
}) {
  // The coach can change the plan at any time. A workout that started stays as it was.
  const [exercises] = React.useState(current);
  const [progress, setProgress] = React.useState<WorkoutProgress>(() => {
    const date = dateInWeek(day);
    const saved = loadProgress(userId, date);
    return saved && saved.exercise < exercises.length
      ? saved
      : { userId, date, exercise: 0, setsDone: 0, totalSets: 0, restUntil: null };
  });
  const navigate = useNavigate();
  const [finished, setFinished] = React.useState(false);
  const { finish, isSaving } = useFinishWorkout();

  const go = (next: Partial<WorkoutProgress>) => {
    const all = { ...progress, ...next };
    setProgress(all);
    saveProgress(all);
  };

  const { exercise: index, setsDone, totalSets, restUntil } = progress;
  const exercise = exercises[index]!;
  const isLast = index === exercises.length - 1;

  const end = async (sets: number) => {
    // Skipped everything: that is not a workout.
    if (sets === 0) {
      saveProgress(null);
      void navigate({ to: "/workouts" });
      return;
    }
    try {
      const result = await finish(day);
      const badge = result?.unlockedNow[0];
      if (badge) toast.success(`New badge: ${badgeById(badge)?.title ?? badge}`);
      saveProgress(null);
      setFinished(true);
    } catch {
      // Keeps the last set, so the button can be pressed again.
      go({ totalSets: sets });
      toast.error("It was not saved. Please try again.");
    }
  };

  const setDone = () => {
    const sets = totalSets + 1;
    const rest = exercise.rest > 0 ? Date.now() + exercise.rest * 1000 : null;
    if (setsDone + 1 < exercise.sets)
      go({ setsDone: setsDone + 1, totalSets: sets, restUntil: rest });
    else if (!isLast) go({ exercise: index + 1, setsDone: 0, totalSets: sets, restUntil: rest });
    else void end(sets);
  };

  const skip = () => {
    if (!isLast) go({ exercise: index + 1, setsDone: 0, restUntil: null });
    else void end(totalSets);
  };

  if (finished) return <Finished />;

  const allSets = exercises.reduce((sum, e) => sum + e.sets, 0);
  const before = exercises.slice(0, index).reduce((sum, e) => sum + e.sets, 0) + setsDone;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col bg-white px-4 py-4 text-black lg:px-8">
      <div className="flex items-center gap-4">
        <Link
          to="/workouts"
          aria-label="Leave the workout"
          className="flex size-12 shrink-0 items-center justify-center rounded-full bg-neutral-100 hover:bg-neutral-200"
        >
          <X className="size-5" aria-hidden />
        </Link>
        <div
          role="progressbar"
          aria-label="Workout"
          aria-valuemin={0}
          aria-valuemax={allSets}
          aria-valuenow={before}
          className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-200"
        >
          <div
            className="h-full rounded-full bg-black transition-[width]"
            style={{ width: `${(before / allSets) * 100}%` }}
          />
        </div>
        <p className="font-semibold tabular-nums">
          {index + 1} of {exercises.length}
        </p>
      </div>

      <div className="mt-4 grid flex-1 grid-rows-[auto_1fr] gap-5 lg:grid-cols-2 lg:grid-rows-1 lg:items-center lg:gap-12">
        <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-3xl bg-black">
          {exercise.photo ? (
            <img
              src={exercise.photo}
              alt={`How to do it: ${exercise.name}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <p className="dp-wide p-8 text-center text-2xl text-gold lg:text-4xl">{exercise.tip}</p>
          )}
        </div>

        <div className="flex flex-col">
          {restUntil ? (
            <Rest
              key={restUntil}
              until={restUntil}
              next={`Next: ${exercise.name}${setsDone > 0 ? `, set ${setsDone + 1}` : ""}`}
              onMore={() => go({ restUntil: Math.max(restUntil, Date.now()) + 30_000 })}
              onEnd={() => go({ restUntil: null })}
            />
          ) : (
            <>
              <h1 className="dp-wide text-3xl lg:text-4xl">{exercise.name}</h1>
              <p className="mt-2 text-xl font-semibold">{exercise.amount}</p>
              {exercise.photo && <p className="mt-2 text-neutral-600">{exercise.tip}</p>}
              {exercise.insteadOf && (
                <p className="mt-2 font-semibold">Instead of {exercise.insteadOf}</p>
              )}
              {exercise.note && <p className="mt-2 text-neutral-600">{exercise.note}</p>}
              {exercise.sets > 1 && (
                <div className="mt-5 flex gap-2" aria-hidden>
                  {Array.from({ length: exercise.sets }, (_, i) => (
                    <span
                      key={i}
                      className={cn(
                        "flex size-10 items-center justify-center rounded-full font-bold",
                        i < setsDone ? "bg-black text-gold" : "bg-neutral-100",
                      )}
                    >
                      {i < setsDone ? <Check className="size-5" /> : i + 1}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-auto pt-6">
                <button type="button" className={MAIN_BUTTON} disabled={isSaving} onClick={setDone}>
                  {isSaving ? "Saving…" : exercise.sets > 1 ? `Set ${setsDone + 1} done` : "Done"}
                </button>
                <button
                  type="button"
                  className="mt-2 min-h-12 w-full font-semibold text-neutral-600 hover:text-black"
                  disabled={isSaving}
                  onClick={skip}
                >
                  Skip this one
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

/** Counts to a moment, not ticks, so it stays right while the phone is locked. */
function Rest({
  until,
  next,
  onMore,
  onEnd,
}: {
  until: number;
  next: string;
  onMore: () => void;
  onEnd: () => void;
}) {
  const [now, setNow] = React.useState(() => Date.now());
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  const over = left === 0;

  React.useEffect(() => {
    if (over) {
      navigator.vibrate?.(300);
      return;
    }
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [over]);

  return (
    <>
      <h1 className="text-xl font-semibold">{over ? "Go" : "Rest"}</h1>
      <p className="dp-wide mt-1 text-7xl tabular-nums" role="timer">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </p>
      <p className="mt-3 text-lg text-neutral-600">{next}</p>
      <div className="mt-auto space-y-2 pt-6">
        <button type="button" className={MAIN_BUTTON} onClick={onEnd}>
          {over ? "Start" : "Skip rest"}
        </button>
        <button type="button" className={SOFT_BUTTON} onClick={onMore}>
          30 more seconds
        </button>
      </div>
    </>
  );
}

function Finished() {
  const coaching = usePlanAccess(COACHING_MIN).data;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center bg-white px-5 py-8 text-center text-black">
      <span className="mx-auto flex size-28 items-center justify-center rounded-full bg-black text-gold">
        <Check className="size-14" aria-hidden />
      </span>
      <h1 className="dp-wide mt-6 text-4xl">Well done</h1>
      <p className="mt-2 text-lg text-neutral-600">Your workout is saved.</p>
      <div className="mt-10 space-y-2">
        <Link to="/dashboard" className={MAIN_BUTTON}>
          Home
        </Link>
        {coaching && (
          <Link to="/messages" className={SOFT_BUTTON}>
            Tell your coach how it went
          </Link>
        )}
      </div>
    </main>
  );
}
