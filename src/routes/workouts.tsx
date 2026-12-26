import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ChevronDown } from "lucide-react";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { CouldNotLoad, PhotoCard } from "@/components/dp/home-parts";
import { Choice, MAIN_BUTTON } from "@/components/dp/plain";
import { FIRST_PHOTO, photosForWeek } from "@/components/dp/sport-photos";
import { useDP } from "@/lib/dp-store";
import { showExercises, type ShownExercise } from "@/lib/exercise-guide";
import { DAY_NAMES, isDone } from "@/lib/training-week";
import { useMyWorkouts } from "@/lib/use-coach-plan";

export const Route = createFileRoute("/workouts")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Workout — DP" },
      { name: "description", content: "Your workouts for this week." },
      { property: "og:title", content: "Workout — DP" },
      { property: "og:description", content: "Your workouts for this week." },
    ],
  }),
  component: WorkoutsPage,
});

function WorkoutsPage() {
  const { ready, allowed } = useDPGate({ requireRole: "client" });
  const { state } = useDP();
  const workouts = useMyWorkouts();
  const [picked, setPicked] = React.useState<string | null>(null);

  if (!ready || !allowed) return <LoadingScreen />;

  const c = state.client;
  if (workouts.status === "loading") return <LoadingScreen />;
  if (workouts.status === "failed") {
    return (
      <AppShell>
        <h1 className="dp-wide text-3xl">Workout</h1>
        <CouldNotLoad onRetry={workouts.retry} />
      </AppShell>
    );
  }
  const { plan, next, byCoach } = workouts;
  const session = plan.find((s) => s.day === (picked ?? next?.session.day)) ?? plan[0];
  if (!session) {
    return (
      <AppShell>
        <h1 className="dp-wide text-3xl">Workout</h1>
        <p className="mt-4 text-lg">Your coach gave you this week off.</p>
      </AppShell>
    );
  }

  const [name, kind] = session.title.split(" — ");
  const exercises = showExercises(session.exercises);
  const photos = photosForWeek(
    plan.map((s) => s.title),
    c.onboarding?.sport,
  );
  const done = isDone(c.completedWorkouts, session.day);
  const isToday = next?.today && next.session.day === session.day;

  return (
    <AppShell>
      <h1 className="dp-wide text-3xl">Workout</h1>
      <div className="mt-5 flex gap-2" role="group" aria-label="Day">
        {plan.map((s) => {
          const dayDone = isDone(c.completedWorkouts, s.day);
          return (
            <Choice
              key={s.day}
              active={s.day === session.day}
              className="flex min-w-0 flex-1 items-center justify-center gap-1 px-1 sm:max-w-32"
              onClick={() => setPicked(s.day)}
              aria-label={`${DAY_NAMES[s.day]}${dayDone ? ", done" : ""}`}
            >
              {s.day}
              {dayDone && <Check className="size-4 shrink-0" aria-hidden />}
            </Choice>
          );
        })}
      </div>

      <div className="mt-4 grid items-start gap-6 lg:grid-cols-2 lg:gap-8">
        <PhotoCard
          photo={photos[plan.indexOf(session)] ?? FIRST_PHOTO}
          small={done ? "Done this week" : isToday ? "Today" : (DAY_NAMES[session.day] ?? "")}
          title={name ?? session.title}
          detail={[kind, `about ${session.minutes} min`, `${exercises.length} exercises`]
            .filter(Boolean)
            .join(", ")}
          button={done ? "Do it again" : "Start"}
          link={{ to: "/session", search: { day: session.day } }}
        />
        <div>
          <ul>
            {exercises.map((ex, i) => (
              <ExerciseRow key={`${session.day}-${i}`} number={i + 1} exercise={ex} />
            ))}
          </ul>
          <p className="mt-4 text-muted-foreground">
            {byCoach ? "Changed by your coach for you." : session.block}
          </p>
          <Link
            to="/session"
            search={{ day: session.day }}
            className={`${MAIN_BUTTON} mt-6 lg:hidden`}
          >
            {done ? "Do it again" : "Start"}
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

function ExerciseRow({ number, exercise }: { number: number; exercise: ShownExercise }) {
  return (
    <li className="border-b border-border">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-4 py-3 focus-visible:outline-2 focus-visible:outline-foreground [&::-webkit-details-marker]:hidden">
          {exercise.photo ? (
            <img
              src={exercise.photo}
              alt=""
              className="h-18 w-24 shrink-0 rounded-2xl bg-black object-cover"
            />
          ) : (
            <span className="dp-wide flex h-18 w-24 shrink-0 items-center justify-center rounded-2xl bg-black text-2xl text-gold">
              {number}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold leading-tight">{exercise.name}</span>
            <span className="mt-0.5 block text-muted-foreground">{exercise.amount}</span>
          </span>
          <ChevronDown
            className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="space-y-1 pb-4">
          <p>{exercise.tip}</p>
          {exercise.insteadOf && <p className="font-semibold">Instead of {exercise.insteadOf}</p>}
          {exercise.note && <p>{exercise.note}</p>}
          {exercise.rest > 0 && (
            <p className="text-muted-foreground">Rest {exercise.rest} seconds between sets.</p>
          )}
        </div>
      </details>
    </li>
  );
}
