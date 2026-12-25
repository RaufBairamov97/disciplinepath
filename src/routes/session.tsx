import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { apiClient, ApiClientError } from "@/lib/api/client";
import { accountIdOf } from "@/lib/account-storage";
import { useDP } from "@/lib/dp-store";
import { recommendWorkoutPlan, type WorkoutPlan } from "@/lib/workout-library";
import type { SubstituteCandidate } from "@/lib/workout-library";
import {
  buildSession,
  workoutCache,
  type ActiveSession,
  type SessionExercise,
} from "@/lib/workout-session-cache";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/session")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Active session — DP" },
      {
        name: "description",
        content:
          "Run your DP session live: demo previews, target sets and reps, a rest timer and one-tap exercise swaps that respect your equipment.",
      },
      { property: "og:title", content: "Active session — DP" },
      {
        property: "og:description",
        content: "Live workout execution with rest timers, set logging and offline caching.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SessionRoute,
});

/** Offline-first plan: cache first paint, refresh from the API when online. */
function useRecommendedPlan(accountId: string | null) {
  const [cached, setCached] = React.useState<WorkoutPlan | null>(null);
  const [cacheChecked, setCacheChecked] = React.useState(false);

  React.useEffect(() => {
    void workoutCache.loadPlan(accountId).then((entry) => {
      if (entry?.plan) setCached(entry.plan);
      setCacheChecked(true);
    });
  }, [accountId]);

  const query = useQuery({
    queryKey: ["workouts", "recommended", accountId],
    queryFn: async () => {
      const res = await apiClient.get<{ data: { plan: WorkoutPlan } }>("/v1/workouts/recommended");
      const plan = res?.data?.plan;
      if (!plan) throw new Error("No plan returned");
      await workoutCache.savePlan(accountId, plan);
      return plan;
    },
    enabled: cacheChecked,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const fallback = React.useMemo(
    () =>
      recommendWorkoutPlan({
        goal: "general-health",
        experienceLevel: "beginner",
        equipment: ["bodyweight"],
      }),
    [],
  );

  const plan = query.data ?? cached ?? (query.isError ? fallback : null);
  const offline = !query.data && (Boolean(cached) || query.isError);

  return { plan, offline, loading: !cacheChecked || (query.isLoading && !cached) };
}

function useRestTimer() {
  const [remaining, setRemaining] = React.useState(0);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          setRunning(false);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  return {
    remaining,
    running,
    start: (seconds: number) => {
      setRemaining(seconds);
      setRunning(true);
    },
    toggle: () => setRunning((r) => !r),
    reset: () => {
      setRemaining(0);
      setRunning(false);
    },
  };
}

function formatClock(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function ExercisePreview({ exercise }: { exercise: SessionExercise }) {
  if (exercise.videoUrl) {
    return (
      <video
        key={exercise.videoUrl}
        className="aspect-video w-full bg-black object-cover"
        src={exercise.videoUrl}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
      />
    );
  }
  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 border border-border bg-surface px-6 text-center">
      <p className="dp-kicker">{exercise.primaryMuscle}</p>
      <p className="dp-display text-xl font-black uppercase">{exercise.name}</p>
      <p className="max-w-sm text-xs text-muted-foreground">{exercise.cue}</p>
    </div>
  );
}

/** Waits for the account, and starts fresh whenever a different one opens. */
function SessionRoute() {
  const { ready, authReady, state } = useDP();
  if (!ready || !authReady) return <LoadingScreen label="Loading your session…" />;
  const accountId = accountIdOf(state.user);
  return <SessionPage key={accountId ?? "guest"} accountId={accountId} />;
}

function SessionPage({ accountId }: { accountId: string | null }) {
  const gate = useDPGate({ requireFunnel: true });
  const { plan, offline, loading } = useRecommendedPlan(accountId);
  const [session, setSession] = React.useState<ActiveSession | null>(null);
  const [restored, setRestored] = React.useState(false);
  const [swapOpen, setSwapOpen] = React.useState(false);
  const [swapLoading, setSwapLoading] = React.useState(false);
  const [candidates, setCandidates] = React.useState<SubstituteCandidate[]>([]);
  const timer = useRestTimer();

  // Restore a cached session on mount so a reload mid-workout loses nothing.
  React.useEffect(() => {
    void workoutCache.loadSession(accountId).then((s) => {
      if (s && !s.completed) setSession(s);
      setRestored(true);
    });
  }, [accountId]);

  // Persist every change straight to the offline cache.
  const persist = React.useCallback(
    (next: ActiveSession) => {
      setSession(next);
      void workoutCache.saveSession(accountId, next);
    },
    [accountId],
  );

  const current = session?.exercises[session.currentIndex] ?? null;

  const startDay = (dayId: string) => {
    const day = plan?.days.find((d) => d.id === dayId);
    if (!day) return;
    persist(buildSession(day));
    timer.reset();
  };

  const updateCurrent = (patch: (ex: SessionExercise) => SessionExercise) => {
    if (!session) return;
    const exercises = session.exercises.map((ex, i) =>
      i === session.currentIndex ? patch(ex) : ex,
    );
    persist({ ...session, exercises, updatedAt: new Date().toISOString() });
  };

  const completeSet = (setIndex: number) => {
    if (!current) return;
    const wasDone = current.logs[setIndex]?.done ?? false;
    updateCurrent((ex) => ({
      ...ex,
      logs: ex.logs.map((log, i) => (i === setIndex ? { ...log, done: !log.done } : log)),
    }));
    if (!wasDone) timer.start(current.restSeconds);
  };

  const openSwap = async () => {
    if (!current) return;
    setSwapOpen(true);
    setSwapLoading(true);
    try {
      const res = await apiClient.post<{ data: { substitutes: SubstituteCandidate[] } }>(
        "/v1/exercises/substitutes",
        {
          exerciseId: current.exerciseId,
          equipment: plan?.equipment,
        },
      );
      setCandidates(res?.data?.substitutes ?? []);
    } catch (error) {
      // Offline or unauthenticated: swap from the local catalogue instead.
      const { findSubstitutes } = await import("@/lib/workout-library");
      setCandidates(
        findSubstitutes({
          exerciseId: current.exerciseId,
          equipment: plan?.equipment ?? ["bodyweight"],
          experienceLevel: plan?.experienceLevel ?? "beginner",
          goal: plan?.goal,
        }),
      );
      if (!(error instanceof ApiClientError)) toast.message("Using your offline exercise list.");
    } finally {
      setSwapLoading(false);
    }
  };

  const applySwap = (candidate: SubstituteCandidate) => {
    if (!current) return;
    updateCurrent((ex) => ({
      ...candidate,
      swappedFrom: ex.name,
      sets: ex.sets,
      reps: ex.reps,
      restSeconds: ex.restSeconds,
      logs: ex.logs,
    }));
    setSwapOpen(false);
    toast.success(`Swapped to ${candidate.name}.`);
  };

  const move = (delta: number) => {
    if (!session) return;
    const next = Math.min(session.exercises.length - 1, Math.max(0, session.currentIndex + delta));
    persist({ ...session, currentIndex: next, updatedAt: new Date().toISOString() });
    timer.reset();
  };

  const finish = () => {
    if (!session) return;
    void workoutCache.clearSession(accountId);
    setSession(null);
    toast.success("Session logged. No zero days.");
  };

  if (!gate.ready || loading || !restored) return <LoadingScreen label="Loading your session…" />;

  const totalSets = session?.exercises.reduce((n, e) => n + e.logs.length, 0) ?? 0;
  const doneSets =
    session?.exercises.reduce((n, e) => n + e.logs.filter((l) => l.done).length, 0) ?? 0;

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="dp-kicker">Train</p>
            <h1 className="dp-display text-2xl font-black uppercase">Active session</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Built from your equipment, goal and experience. Everything here works offline once
              loaded.
            </p>
          </div>
          {offline && (
            <Badge variant="secondary" className="gap-1">
              <WifiOff className="h-3 w-3" /> Cached plan
            </Badge>
          )}
        </header>

        {!session && (
          <div className="grid gap-3 sm:grid-cols-2">
            {plan?.days.map((day) => (
              <button
                key={day.id}
                onClick={() => startDay(day.id)}
                className="border border-border bg-card p-4 text-left transition-colors hover:border-foreground"
              >
                <p className="dp-kicker">{day.focus.join(" · ")}</p>
                <p className="dp-display text-lg font-black uppercase">{day.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {day.exercises.length} movements · ~{day.estimatedMinutes} min
                </p>
                <p className="mt-3 text-xs font-medium text-foreground">Start session →</p>
              </button>
            ))}
            <div className="sm:col-span-2 border border-border bg-surface p-4 text-xs text-muted-foreground">
              {plan?.notes.map((note) => (
                <p key={note}>{note}</p>
              ))}
              <Link to="/workouts" className="mt-2 inline-block underline">
                See the full weekly plan
              </Link>
            </div>
          </div>
        )}

        {session && current && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {session.title} · exercise {session.currentIndex + 1} of{" "}
                  {session.exercises.length}
                </span>
                <span>
                  {doneSets}/{totalSets} sets
                </span>
              </div>
              <Progress value={totalSets ? (doneSets / totalSets) * 100 : 0} />
            </div>

            <div className="border border-border bg-card">
              <ExercisePreview exercise={current} />
              <div className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="dp-kicker">
                      {current.primaryMuscle} · {current.equipment.replace("-", " ")}
                    </p>
                    <h2 className="dp-display text-xl font-black uppercase">{current.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {current.sets} × {current.reps} · rest {current.restSeconds}s
                    </p>
                    {current.swappedFrom && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Swapped from {current.swappedFrom}
                      </p>
                    )}
                  </div>
                  <Button variant="secondary" onClick={() => void openSwap()} className="gap-2">
                    <Repeat className="h-4 w-4" /> Swap exercise
                  </Button>
                </div>

                <div className="space-y-2">
                  {current.logs.map((log, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-14 text-xs text-muted-foreground">Set {i + 1}</span>
                      <Input
                        inputMode="numeric"
                        placeholder="reps"
                        value={log.reps ?? ""}
                        onChange={(e) =>
                          updateCurrent((ex) => ({
                            ...ex,
                            logs: ex.logs.map((l, li) =>
                              li === i
                                ? {
                                    ...l,
                                    reps: e.target.value === "" ? null : Number(e.target.value),
                                  }
                                : l,
                            ),
                          }))
                        }
                        className="h-11 flex-1"
                      />
                      <Input
                        inputMode="decimal"
                        placeholder="kg"
                        value={log.weightKg ?? ""}
                        onChange={(e) =>
                          updateCurrent((ex) => ({
                            ...ex,
                            logs: ex.logs.map((l, li) =>
                              li === i
                                ? {
                                    ...l,
                                    weightKg: e.target.value === "" ? null : Number(e.target.value),
                                  }
                                : l,
                            ),
                          }))
                        }
                        className="h-11 flex-1"
                      />
                      <Button
                        size="icon"
                        variant={log.done ? "default" : "secondary"}
                        className="h-11 w-11"
                        aria-label={`Mark set ${i + 1} complete`}
                        onClick={() => completeSet(i)}
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
                  <div className="dp-display text-3xl font-black tabular-nums">
                    {formatClock(timer.remaining)}
                  </div>
                  <Button
                    variant="secondary"
                    className="gap-2"
                    onClick={() => timer.start(current.restSeconds)}
                  >
                    <RotateCcw className="h-4 w-4" /> Rest {current.restSeconds}s
                  </Button>
                  <Button variant="ghost" className="gap-2" onClick={timer.toggle}>
                    {timer.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {timer.running ? "Pause" : "Resume"}
                  </Button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <Button
                    variant="ghost"
                    className="gap-1"
                    onClick={() => move(-1)}
                    disabled={session.currentIndex === 0}
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </Button>
                  {session.currentIndex === session.exercises.length - 1 ? (
                    <Button onClick={finish}>Finish session</Button>
                  ) : (
                    <Button className="gap-1" onClick={() => move(1)}>
                      Next <ChevronRight className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {session.exercises.map((ex, i) => (
                <button
                  key={ex.exerciseId + i}
                  onClick={() => persist({ ...session, currentIndex: i })}
                  className={cn(
                    "border px-3 py-2 text-xs transition-colors",
                    i === session.currentIndex
                      ? "border-foreground bg-surface"
                      : "border-border text-muted-foreground",
                  )}
                >
                  {ex.name}
                </button>
              ))}
            </div>

            <Button variant="ghost" className="text-xs text-muted-foreground" onClick={finish}>
              End session early
            </Button>
          </div>
        )}
      </div>

      <Dialog open={swapOpen} onOpenChange={setSwapOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Swap exercise</DialogTitle>
            <DialogDescription>
              Same muscle group, only kit you have. Sets, reps and rest carry over.
            </DialogDescription>
          </DialogHeader>
          {swapLoading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Finding alternatives…
            </div>
          ) : candidates.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              No alternative matches your equipment right now.
            </p>
          ) : (
            <ul className="space-y-2">
              {candidates.map((c) => (
                <li key={c.exerciseId}>
                  <button
                    onClick={() => applySwap(c)}
                    className="w-full border border-border p-3 text-left transition-colors hover:border-foreground"
                  >
                    <p className="text-sm font-medium text-foreground">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.reason}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
