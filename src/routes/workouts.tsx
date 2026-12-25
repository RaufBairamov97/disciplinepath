import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Pause, Play, RotateCcw, Timer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { ExerciseDemo, getExerciseDemonstration } from "@/components/dp/exercise-demo";
import { useDP } from "@/lib/dp-store";
import { buildPlan, medicalFlags } from "@/lib/dp-workouts";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/workouts")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Your training plan — DP" },
      {
        name: "description",
        content:
          "Weekly DP sessions adapted to your goal, sport and medical history, with built-in work and rest timers.",
      },
      { property: "og:title", content: "Your training plan — DP" },
      { property: "og:description", content: "Adaptive sessions with work and rest timers." },
    ],
  }),
  component: WorkoutsPage,
});

function WorkoutsPage() {
  const { ready, allowed } = useDPGate();
  const { state, update } = useDP();
  const [openDay, setOpenDay] = React.useState(0);

  if (!ready || !allowed) return <LoadingScreen />;

  const c = state.client;
  const plan = buildPlan(c.onboarding);
  const flags = medicalFlags(c.onboarding);
  const session = plan[openDay];

  return (
    <AppShell>
      <p className="dp-kicker">DP Training</p>
      <h1 className="dp-display text-3xl font-black uppercase tracking-tight">Your week</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Built from your goal ({c.onboarding?.goal}), your sport ({c.onboarding?.sport}) and your
        medical history. Substitutions are marked wherever your history changes the movement.
      </p>
      <div className="mt-4">
        <Button asChild>
          <Link to="/session">Start guided session</Link>
        </Button>
      </div>

      {flags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {flags.map((f) => (
            <Badge key={f} variant="secondary" className="font-normal">
              {f}
            </Badge>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-[0.9fr_1.6fr]">
        <div className="space-y-2">
          {plan.map((s, i) => {
            const done = c.completedWorkouts.includes(s.day);
            return (
              <button
                key={s.day}
                onClick={() => setOpenDay(i)}
                className={cn(
                  "flex w-full items-center justify-between gap-3 border p-4 text-left transition-colors",
                  i === openDay
                    ? "border-foreground bg-surface"
                    : "border-border hover:border-muted-foreground",
                )}
              >
                <div>
                  <p className="dp-kicker">{s.day}</p>
                  <p className="dp-display text-sm font-bold uppercase">{s.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.minutes} min · {s.focus}
                  </p>
                </div>
                {done && <Check className="h-4 w-4 text-foreground" />}
              </button>
            );
          })}
        </div>

        <div className="space-y-4">
          <div className="border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="dp-kicker">{session?.day} session</p>
                <h2 className="dp-display text-xl font-black uppercase">{session?.title}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{session?.block}</p>
              </div>
              <Button
                variant={c.completedWorkouts.includes(session?.day ?? "") ? "secondary" : "default"}
                onClick={() => {
                  const day = session?.day ?? "";
                  update((cs) => ({
                    ...cs,
                    completedWorkouts: cs.completedWorkouts.includes(day)
                      ? cs.completedWorkouts.filter((d) => d !== day)
                      : [...cs.completedWorkouts, day],
                  }));
                  toast.success("Session status updated. No zero days.");
                }}
              >
                {c.completedWorkouts.includes(session?.day ?? "") ? "Completed" : "Mark complete"}
              </Button>
            </div>

            <ul className="mt-4 grid gap-3">
              {session?.exercises.map((ex) => (
                <li
                  key={ex.name}
                  className="overflow-hidden border border-border bg-surface sm:grid sm:grid-cols-[minmax(0,11rem)_1fr]"
                >
                  <ExerciseDemo name={ex.name} />
                  <div className="flex min-w-0 flex-col justify-center p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="dp-kicker">Form guide</p>
                        <p className="mt-1 text-sm font-semibold text-foreground">{ex.name}</p>
                      </div>
                      <p className="shrink-0 text-sm font-medium text-foreground">
                        {ex.sets} × {ex.reps}
                      </p>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      {getExerciseDemonstration(ex.name).cue}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Rest {ex.rest}s{ex.tempo ? ` · Tempo ${ex.tempo}` : ""}
                    </p>
                    {ex.note && (
                      <p className="mt-2 border-l-2 border-foreground pl-2 text-xs text-foreground">
                        {ex.note}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2">
              <p className="dp-kicker">Session notes</p>
              <Textarea
                rows={3}
                value={c.workoutNote}
                onChange={(e) => update((cs) => ({ ...cs, workoutNote: e.target.value }))}
                placeholder="Loads used, how it felt, anything your coach should see."
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TimerCard mode="work" label="Work timer" seconds={60} />
            <TimerCard mode="rest" label="Rest timer" seconds={session?.exercises[0]?.rest ?? 90} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function TimerCard({
  mode,
  label,
  seconds,
}: {
  mode: "work" | "rest";
  label: string;
  seconds: number;
}) {
  const [total, setTotal] = React.useState(seconds);
  const [left, setLeft] = React.useState(seconds);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => {
    setTotal(seconds);
    setLeft(seconds);
  }, [seconds]);

  React.useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          setRunning(false);
          toast.message(
            mode === "rest" ? "Rest done. Back under the bar." : "Time. Log it and move.",
          );
          return 0;
        }
        return l - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running, mode]);

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="border border-border bg-card p-5">
      <p className="dp-kicker">{label}</p>
      <p className="dp-display mt-3 text-5xl font-black tabular-nums">
        {mm}:{ss}
      </p>
      <Progress value={((total - left) / Math.max(1, total)) * 100} className="mt-3 h-1.5" />
      <div className="mt-2 flex gap-2">
        <Button size="sm" onClick={() => setRunning((r) => !r)}>
          {running ? <Pause className="mr-1 h-4 w-4" /> : <Play className="mr-1 h-4 w-4" />}
          {running ? "Pause" : "Start"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setRunning(false);
            setLeft(total);
          }}
        >
          <RotateCcw className="mr-1 h-4 w-4" /> Reset
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            const next = total + 30;
            setTotal(next);
            setLeft(next);
          }}
        >
          <Timer className="mr-1 h-4 w-4" /> +30s
        </Button>
      </div>
    </div>
  );
}
