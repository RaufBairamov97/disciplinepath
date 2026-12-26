import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import basketball from "@/assets/opening/basketball.jpg";
import football from "@/assets/opening/football.jpg";
import running from "@/assets/opening/running.jpg";
import soccer from "@/assets/opening/soccer.jpg";
import swimming from "@/assets/opening/swimming.jpg";
import tennis from "@/assets/opening/tennis.jpg";
import { Choice, MAIN_BUTTON, SplitScreen } from "@/components/dp/plain";
import { PlanPicker } from "@/components/dp/plan-picker";
import { useDP } from "@/lib/dp-store";
import { WEEK_DAYS } from "@/lib/dp-workouts";
import {
  DEFAULT_CHOICE,
  GOALS,
  readJoinChoice,
  saveJoinChoice,
  SPORTS,
  TRAINING_DAYS,
} from "@/lib/join-choice";
import { cn } from "@/lib/utils";

const STEPS = ["sport", "days", "plan"] as const;
type Step = (typeof STEPS)[number];

const PHOTOS: Record<(typeof SPORTS)[number], string> = {
  Tennis: tennis,
  Football: football,
  Basketball: basketball,
  Soccer: soccer,
  Swimming: swimming,
  Running: running,
};

export const Route = createFileRoute("/start")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Start your free week — DP" },
      { name: "description", content: "Pick your sport or goal, your training days and a plan." },
      { property: "og:title", content: "Start your free week — DP" },
      {
        property: "og:description",
        content: "Pick your sport or goal, your training days and a plan.",
      },
    ],
  }),
  // The step lives in the address so the phone's own back button works.
  validateSearch: (search: Record<string, unknown>): { step?: Step } => {
    const step = STEPS.find((s) => s === search["step"]);
    return step ? { step } : {};
  },
  component: StartPage,
});

function StartPage() {
  const navigate = useNavigate();
  const { state, ready, authReady } = useDP();
  const [choice, setChoice] = React.useState(DEFAULT_CHOICE);
  const [restored, setRestored] = React.useState(false);

  React.useEffect(() => {
    const saved = readJoinChoice();
    if (saved) setChoice(saved);
    setRestored(true);
  }, []);

  // People with an account pick their plan on the plan page.
  React.useEffect(() => {
    if (!ready || !authReady || !state.user) return;
    navigate({ to: state.user.role === "coach" ? "/coach" : "/subscribe", replace: true });
  }, [ready, authReady, state.user, navigate]);

  // Nobody can land on a later step without a sport or goal.
  const wanted = Route.useSearch().step ?? "sport";
  const step: Step = choice.focus ? wanted : "sport";
  const index = STEPS.indexOf(step);
  const previous = STEPS[index - 1];

  const pick = (change: Partial<typeof choice>) => {
    const next = { ...choice, ...change };
    setChoice(next);
    if (next.focus) saveJoinChoice(next);
  };

  const next = () => {
    const following = STEPS[index + 1];
    if (following) {
      navigate({ to: "/start", search: { step: following } });
      return;
    }
    pick({ startTrial: true });
    navigate({ to: "/auth", search: { redirect: "start" } });
  };

  return (
    <SplitScreen>
      <div className="flex items-center gap-4">
        <Link
          to={previous ? "/start" : "/"}
          search={previous ? { step: previous } : {}}
          aria-label="Back"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-neutral-100 hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-black"
        >
          <ChevronLeft className="size-5" />
        </Link>
        <div
          role="progressbar"
          aria-label="Joining"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={index + 1}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100"
        >
          <div
            className="h-full rounded-full bg-black transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${((index + 1) / STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-6 lg:justify-center">
        {step === "sport" && (
          <>
            <h1 className="dp-wide text-3xl xl:text-4xl">What are you training for?</h1>
            <div className="mt-6 grid grid-cols-3 gap-2">
              {SPORTS.map((sport) => (
                <SportChoice
                  key={sport}
                  name={sport}
                  active={choice.focus === sport}
                  onClick={() => pick({ focus: sport })}
                />
              ))}
            </div>
            <p className="mb-2.5 mt-6 font-semibold">Or a goal</p>
            <div className="grid grid-cols-3 gap-2">
              {GOALS.map(({ label }) => (
                <Choice
                  key={label}
                  active={choice.focus === label}
                  onClick={() => pick({ focus: label })}
                  className="px-1 text-[0.95rem]"
                >
                  {label}
                </Choice>
              ))}
            </div>
          </>
        )}

        {step === "days" && (
          <>
            <h1 className="dp-wide text-3xl xl:text-4xl">How many days a week?</h1>
            <div className="mt-6 grid grid-cols-3 gap-2.5">
              {TRAINING_DAYS.map((days) => (
                <Choice
                  key={days}
                  active={choice.days === days}
                  onClick={() => pick({ days })}
                  aria-label={`${days} days a week`}
                  className="dp-wide min-h-40 rounded-3xl text-6xl"
                >
                  {days}
                </Choice>
              ))}
            </div>
            <p className="mt-5 text-center text-neutral-600">
              {(WEEK_DAYS[choice.days] ?? []).join(", ")}
            </p>
          </>
        )}

        {step === "plan" && (
          <>
            <h1 className="dp-wide mb-6 text-3xl xl:text-4xl">Pick your plan</h1>
            <PlanPicker amount={choice.amount} onPick={(amount) => pick({ amount })} />
            <p className="mt-4 text-center text-neutral-600">Per month, after 7 free days</p>
          </>
        )}

        <div className="mt-auto pt-8 lg:mt-0">
          <button
            type="button"
            className={MAIN_BUTTON}
            disabled={!restored || !choice.focus}
            onClick={next}
          >
            {step === "plan" ? "Start free week" : "Next"}
          </button>
        </div>
      </div>
    </SplitScreen>
  );
}

function SportChoice({
  name,
  active,
  onClick,
}: {
  name: (typeof SPORTS)[number];
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "relative aspect-[4/5] overflow-hidden rounded-2xl bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black",
        active && "ring-4 ring-gold ring-offset-2 ring-offset-white",
      )}
    >
      <img src={PHOTOS[name]} alt="" className="h-full w-full object-cover" />
      <span
        className={cn(
          "absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-2 pb-2.5 pt-8 text-[0.95rem] font-semibold",
          active ? "text-gold" : "text-white",
        )}
      >
        {name}
      </span>
    </button>
  );
}
