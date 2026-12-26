import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ChevronDown, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { CoachingLocked, SampleRows } from "@/components/dp/coaching-locked";
import { AddFood } from "@/components/dp/food-log";
import { FoodSupplements } from "@/components/dp/food-supplements";
import { CouldNotLoad } from "@/components/dp/home-parts";
import { Choice, MAIN_BUTTON, SOFT_BUTTON } from "@/components/dp/plain";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Allergies } from "@/lib/allergies";
import { mealsOnDay } from "@/lib/coach-plan";
import { usePlanAccess } from "@/lib/coaching";
import { todayKey, uid, useDP } from "@/lib/dp-store";
import type { FoodEntry, MacroTargets } from "@/lib/dp-types";
import { dayTargets, dietOf } from "@/lib/fuel";
import {
  allergiesOf,
  buildGroceryList,
  choiceKey,
  mealOptions,
  shopAmount,
  type PlannedMeal,
} from "@/lib/meal-plan";
import { NUTRITION_MIN } from "@/lib/plans";
import { DAY_NAMES, DAYS } from "@/lib/training-week";
import { useMyCoachPlan, useMyWorkouts } from "@/lib/use-coach-plan";
import { cn } from "@/lib/utils";
import { inMyLanguage } from "@/lib/translate-text";

export const Route = createFileRoute("/nutrition")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Food — DP" },
      { name: "description", content: "Your meals for today, your shopping list and supplements." },
      { property: "og:title", content: "Food — DP" },
      { property: "og:description", content: "Your meals, shopping list and supplements." },
    ],
  }),
  component: NutritionPage,
});

const TABS = ["Meals", "Shopping", "Supplements"] as const;

/** Days count from Sunday, like dates do. */
const indexOfDay = (day: string) => (DAYS.findIndex((d) => d === day) + 1) % 7;

function NutritionPage() {
  const { ready, allowed } = useDPGate();
  const { state } = useDP();
  const access = usePlanAccess(NUTRITION_MIN);
  const coachPlan = useMyCoachPlan();
  const workouts = useMyWorkouts();
  const [tab, setTab] = React.useState<(typeof TABS)[number]>("Meals");

  if (!ready || !allowed || access.isLoading || coachPlan.isLoading) return <LoadingScreen />;
  if (access.data === false) {
    return (
      <AppShell>
        <h1 className="dp-wide mb-6 text-3xl">Food</h1>
        <CoachingLocked feature="Meals" from={NUTRITION_MIN}>
          <SampleRows rows={["Breakfast", "Lunch", "Snack", "Dinner"]} />
        </CoachingLocked>
      </AppShell>
    );
  }

  const { macros, onboarding } = state.client;
  const saved = coachPlan.data?.meals;
  const trainsOn = (dayIndex: number) =>
    workouts.status === "ready" && workouts.plan.some((s) => indexOfDay(s.day) === dayIndex);
  const targetsOn = (dayIndex: number) => dayTargets(macros!, onboarding, trainsOn(dayIndex));
  const mealsOn = (dayIndex: number) =>
    saved
      ? mealsOnDay(saved, targetsOn(dayIndex), onboarding, dayIndex, state.client.mealChoices)
      : [];

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        <h1 className="dp-wide text-3xl">Food</h1>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {TABS.map((name) => (
            <Choice
              key={name}
              active={name === tab}
              className="px-1 text-[0.95rem]"
              onClick={() => setTab(name)}
            >
              {name}
            </Choice>
          ))}
        </div>
        <div className="mt-6">
          {tab === "Supplements" ? (
            <FoodSupplements />
          ) : !macros ? (
            <Link to="/onboarding" className={MAIN_BUTTON}>
              Answer a few questions first
            </Link>
          ) : !saved ? (
            <CouldNotLoad onRetry={coachPlan.retry} />
          ) : tab === "Shopping" ? (
            <Shopping mealsOn={mealsOn} />
          ) : (
            <Meals
              mealsOn={mealsOn}
              targetsOn={targetsOn}
              trainsOn={trainsOn}
              byCoach={Boolean(saved.days || saved.targets)}
            />
          )}
        </div>
      </div>
    </AppShell>
  );
}

function Meals({
  mealsOn,
  targetsOn,
  trainsOn,
  byCoach,
}: {
  mealsOn: (dayIndex: number) => PlannedMeal[];
  targetsOn: (dayIndex: number) => MacroTargets;
  trainsOn: (dayIndex: number) => boolean;
  byCoach: boolean;
}) {
  const { state, addFood, removeFood, update } = useDP();
  const [swapping, setSwapping] = React.useState<PlannedMeal | null>(null);
  const [picked, setPicked] = React.useState<number | null>(null);
  const [adding, setAdding] = React.useState(false);

  const { onboarding, food } = state.client;
  const todayIndex = new Date().getDay();
  const day = picked ?? todayIndex;
  const isToday = day === todayIndex;
  const today = todayKey();
  const eaten = food.filter((entry) => entry.date === today);
  const meals = mealsOn(day);
  const allergies = allergiesOf(onboarding);

  // The same meal can be planned twice in a day, so each logged one counts once.
  const unmatched = [...eaten];
  const planned = meals.map((meal) => {
    const i = unmatched.findIndex((e) => e.name === meal.title && e.meal === meal.slot);
    return { meal, entry: isToday && i >= 0 ? unmatched.splice(i, 1)[0] : undefined };
  });

  const log = (entry: Omit<FoodEntry, "id" | "date">) =>
    addFood({ id: uid(), date: today, ...entry });

  return (
    <div>
      {isToday ? (
        <LeftToday targets={targetsOn(day)} eaten={eaten} trains={trainsOn(day)} />
      ) : (
        <div className="rounded-3xl bg-muted p-5">
          <p className="text-lg font-bold">
            {DAY_NAMES[DAYS[(day + 6) % 7]!]}: {targetsOn(day).kcal} calories
          </p>
          <p className="mt-1 text-muted-foreground">
            {trainsOn(day) ? "Training day" : "Rest day"}
          </p>
        </div>
      )}

      <div className="mt-4 grid grid-cols-7 gap-1.5" role="group" aria-label="Day">
        {DAYS.map((name) => (
          <Choice
            key={name}
            active={indexOfDay(name) === day}
            className="min-h-12 rounded-xl px-0 text-sm sm:text-base"
            aria-label={DAY_NAMES[name]}
            onClick={() => setPicked(indexOfDay(name))}
          >
            {name}
          </Choice>
        ))}
      </div>

      <AllergyNote allergies={allergies} hasMeals={meals.length > 0} />

      <ul className="mt-3">
        {planned.map(({ meal, entry }, i) => (
          <MealRow
            key={`${day}-${i}`}
            meal={meal}
            eaten={Boolean(entry)}
            onSwap={meal.place !== undefined && !entry ? () => setSwapping(meal) : undefined}
            onEaten={
              isToday
                ? () =>
                    entry
                      ? removeFood(entry.id)
                      : log({
                          meal: meal.slot,
                          name: meal.title,
                          kcal: meal.kcal,
                          protein: meal.protein,
                          carbs: meal.carbs,
                          fat: meal.fat,
                        })
                : undefined
            }
          />
        ))}
      </ul>

      <p className="mt-4 text-muted-foreground">
        {[
          byCoach && "Changed by your coach for you.",
          dietOf(onboarding) === "Halal" && "Buy halal meat.",
          trainsOn(day)
            ? "Eat 1 to 4 hours before you train. Have a meal with protein after."
            : !state.client.macros?.overriddenByCoach && "A rest day needs a little less food.",
        ]
          .filter(Boolean)
          .join(" ")}
      </p>

      {isToday && (
        <>
          {unmatched.length > 0 && (
            <>
              <h2 className="mt-8 text-lg font-bold">Also eaten today</h2>
              <ul className="mt-1">
                {unmatched.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center gap-3 border-b border-border py-2"
                  >
                    <span className="min-w-0 flex-1 font-semibold">{entry.name}</span>
                    <span className="text-muted-foreground">{entry.kcal} cal</span>
                    <button
                      type="button"
                      aria-label={`Remove ${entry.name}`}
                      onClick={() => removeFood(entry.id)}
                      className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-muted"
                    >
                      <Trash2 className="size-5" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button type="button" className={cn(SOFT_BUTTON, "mt-5")} onClick={() => setAdding(true)}>
            I ate something else
          </button>
        </>
      )}
      {swapping?.place !== undefined && (
        <PickMeal
          slot={swapping.slot}
          now={swapping.title}
          options={mealOptions(targetsOn(day), onboarding, swapping.place)}
          onClose={() => setSwapping(null)}
          onPick={(title) => {
            const key = choiceKey(day, swapping.place!);
            update((c) => ({ ...c, mealChoices: { ...c.mealChoices, [key]: title } }));
            setSwapping(null);
          }}
        />
      )}
      {adding && (
        <AddFood
          allergies={allergies}
          onClose={() => setAdding(false)}
          onAdd={(entry) => {
            log({ meal: "Other", ...entry });
            setAdding(false);
          }}
        />
      )}
    </div>
  );
}

function PickMeal({
  slot,
  now,
  options,
  onPick,
  onClose,
}: {
  slot: PlannedMeal["slot"];
  now: string;
  options: PlannedMeal[];
  onPick: (title: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl bg-white p-6 text-black">
        <DialogHeader className="text-left">
          <DialogTitle className="text-2xl font-bold">{`Pick your ${slot.toLowerCase()}`}</DialogTitle>
          <DialogDescription className="text-base text-neutral-600">
            All of these fit your day. Your pick stays for this day every week.
          </DialogDescription>
        </DialogHeader>
        <ul className="min-w-0">
          {options.map((option) => (
            <li key={option.title}>
              <button
                type="button"
                aria-pressed={option.title === now}
                onClick={() => onPick(option.title)}
                className="flex w-full items-center gap-3 border-b border-neutral-200 py-3 text-left hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-black"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold leading-tight">{option.title}</span>
                  <span className="mt-0.5 block text-neutral-600">
                    {option.items
                      .slice(0, 4)
                      .map((item) => item.name)
                      .join(", ")}
                  </span>
                </span>
                {option.title === now && <Check className="size-6 shrink-0" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function LeftToday({
  targets,
  eaten,
  trains,
}: {
  targets: MacroTargets;
  eaten: FoodEntry[];
  trains: boolean;
}) {
  const total = (key: "kcal" | "protein" | "carbs" | "fat") =>
    eaten.reduce((sum, entry) => sum + entry[key], 0);
  const left = Math.round(targets.kcal - total("kcal"));
  return (
    <div className="rounded-3xl bg-black p-6 text-white">
      <p className="font-semibold">{trains ? "Training day" : "Rest day"}</p>
      <p className="dp-wide mt-1 text-5xl text-gold">{Math.abs(left).toLocaleString("en-US")}</p>
      <p className="mt-1 text-lg">
        {left >= 0 ? "calories left" : "calories over"} of {targets.kcal.toLocaleString("en-US")}
      </p>
      <dl className="mt-5 grid grid-cols-3 gap-4">
        {(["protein", "carbs", "fat"] as const).map((key) => {
          const done = Math.round(total(key));
          return (
            <div key={key}>
              <dt className="capitalize text-neutral-300">{key}</dt>
              <dd className="font-semibold">
                {done} / {targets[key]} g
              </dd>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-700" aria-hidden>
                <div
                  className="h-full rounded-full bg-gold"
                  style={{ width: `${Math.min(100, (done / Math.max(1, targets[key])) * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function MealRow({
  meal,
  eaten,
  onEaten,
  onSwap,
}: {
  meal: PlannedMeal;
  eaten: boolean;
  onSwap: (() => void) | undefined;
  onEaten: (() => void) | undefined;
}) {
  return (
    <li className="flex items-start gap-3 border-b border-border">
      <details className="group min-w-0 flex-1">
        <summary className="flex cursor-pointer list-none items-center gap-3 py-4 focus-visible:outline-2 focus-visible:outline-foreground [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="block text-muted-foreground">
              {meal.slot}, {meal.kcal} cal
            </span>
            <span className="block text-lg font-bold leading-tight">{meal.title}</span>
          </span>
          <ChevronDown
            className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="pb-5">
          <ul>
            {meal.items.map((item, i) => (
              <li key={`${item.name}-${i}`} className="flex justify-between gap-3 py-1">
                <span>{item.name}</span>
                <span className="font-semibold">{item.amount}</span>
              </li>
            ))}
          </ul>
          {meal.steps.length > 0 && (
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-muted-foreground">
              {meal.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}
          <p className="mt-3 text-sm text-muted-foreground">
            Protein {meal.protein} g, carbs {meal.carbs} g, fat {meal.fat} g
          </p>
          {onSwap && (
            <button type="button" className={cn(SOFT_BUTTON, "mt-4")} onClick={onSwap}>
              Pick another meal
            </button>
          )}
        </div>
      </details>
      {onEaten && (
        <button
          type="button"
          aria-pressed={eaten}
          aria-label={`I ate ${meal.title}`}
          onClick={onEaten}
          className={cn(
            "mt-3 flex size-14 shrink-0 items-center justify-center rounded-2xl transition-colors",
            eaten ? "bg-black text-gold" : "bg-muted text-muted-foreground hover:bg-neutral-200",
          )}
        >
          <Check className="size-6" />
        </button>
      )}
    </li>
  );
}

/** Says what was left out, or why there is no meal plan. */
function AllergyNote({ allergies, hasMeals }: { allergies: Allergies; hasMeals: boolean }) {
  if (allergies.names.length === 0 && !allergies.unclear) return null;
  return (
    <div className="mt-4 rounded-2xl bg-black p-4 text-white">
      <p className="font-semibold text-gold">
        {allergies.unclear
          ? allergies.names.length > 0
            ? `Allergic to: ${allergies.names.join(", ")}`
            : "Tell us what you are allergic to"
          : `Left out: ${allergies.names.join(", ")}`}
      </p>
      <p className="mt-1 text-sm">
        {allergies.unclear && hasMeals
          ? "We can't check every food for that. Your coach made these meals, so read every label."
          : allergies.unclear
            ? "We can't check every food for that, so we don't suggest meals. Pick your own and read every label."
            : "Labels change. Always read them before you eat."}
      </p>
      {allergies.unclear && allergies.names.length === 0 && (
        <Link to="/onboarding" className="mt-2 inline-flex min-h-11 items-center underline">
          Change my answers
        </Link>
      )}
    </div>
  );
}

function Shopping({ mealsOn }: { mealsOn: (dayIndex: number) => PlannedMeal[] }) {
  const [week, setWeek] = React.useState(true);
  const [bought, setBought] = React.useState<string[]>([]);
  const list = buildGroceryList(mealsOn, week ? undefined : [new Date().getDay()]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        list
          .map(
            (item) =>
              `${inMyLanguage(item.name)}: ${inMyLanguage(shopAmount(item.name, item.qty, item.unit))}`,
          )
          .join("\n"),
      );
      toast.success("List copied.");
    } catch {
      toast.error("It could not be copied.");
    }
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <Choice active={week} onClick={() => setWeek(true)}>
          Whole week
        </Choice>
        <Choice active={!week} onClick={() => setWeek(false)}>
          Today
        </Choice>
      </div>
      {list.length === 0 && <p className="mt-5 text-lg">There are no meals to shop for.</p>}
      <ul className="mt-3">
        {list.map((item) => {
          const key = `${item.name}|${item.unit}`;
          const done = bought.includes(key);
          return (
            <li key={key} className="border-b border-border">
              <button
                type="button"
                role="checkbox"
                aria-checked={done}
                onClick={() =>
                  setBought((all) => (done ? all.filter((k) => k !== key) : [...all, key]))
                }
                className="flex min-h-14 w-full items-center gap-4 py-2 text-left focus-visible:outline-2 focus-visible:outline-foreground"
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-lg",
                    done ? "bg-black text-gold" : "bg-neutral-200",
                  )}
                >
                  {done && <Check className="size-4" strokeWidth={3} />}
                </span>
                <span
                  className={cn(
                    "min-w-0 flex-1 font-semibold",
                    done && "text-muted-foreground line-through",
                  )}
                >
                  {item.name}
                </span>
                <span className="text-muted-foreground">
                  {shopAmount(item.name, item.qty, item.unit)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {list.length > 0 && (
        <button type="button" className={cn(SOFT_BUTTON, "mt-5")} onClick={() => void copy()}>
          Copy the list
        </button>
      )}
    </div>
  );
}
