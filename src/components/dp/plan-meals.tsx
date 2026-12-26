/** Where a coach changes one client's daily targets and meals. */
import * as React from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EditDialog, EditRow, move, SaveBar, UndoAll } from "@/components/dp/plan-parts";
import {
  Choice,
  ChoiceRow,
  MAIN_BUTTON,
  PlainField,
  SOFT_BUTTON,
  Stepper,
} from "@/components/dp/plain";
import {
  caloriesOf,
  MAX_MEALS,
  mealProblems,
  mealsSchema,
  mealsToEdit,
  type CoachMeal,
  type CoachMeals,
  type CoachTargets,
} from "@/lib/coach-plan";
import type { Onboarding } from "@/lib/dp-types";
import { targetsForDay } from "@/lib/fuel";
import { allergiesOf, MEAL_SLOTS } from "@/lib/meal-plan";
import { DAY_NAMES, DAYS } from "@/lib/training-week";
import { useSaveClientPlan } from "@/lib/use-coach-plan";

/** Below this, a day of food is usually only right with a doctor involved. */
const LOW_CALORIES = 1200;

const today = () => DAYS[(new Date().getDay() + 6) % 7]!;

const pick = ({ protein, carbs, fat }: CoachTargets): CoachTargets => ({ protein, carbs, fat });

export function PlanMeals({
  clientId,
  clientName,
  onboarding,
  saved,
  trainingDays,
}: {
  clientId: string;
  clientName: string;
  onboarding: Onboarding;
  trainingDays: string[];
  saved: CoachMeals;
}) {
  const [draft, setDraft] = React.useState<CoachMeals | null>(null);
  const [day, setDay] = React.useState<(typeof DAYS)[number]>(today);
  const [editing, setEditing] = React.useState<number | "new" | null>(null);
  const [changingTargets, setChangingTargets] = React.useState(false);
  const save = useSaveClientPlan(clientId);

  const plan = draft ?? saved;
  // The app gives more food on training days. The coach's own numbers are the same every day.
  const targets = plan.targets ?? pick(targetsForDay(onboarding, trainingDays.includes(day)));
  const macros = { ...targets, kcal: caloriesOf(targets), overriddenByCoach: true };
  const meals = mealsToEdit(plan, macros, onboarding, day);
  const total = meals.reduce((sum, meal) => sum + caloriesOf(meal), 0);
  const allergies = allergiesOf(onboarding);

  const setMeals = (next: CoachMeal[]) =>
    setDraft({ ...plan, days: { ...plan.days, [day]: next } });

  const store = async (next: CoachMeals, done: string) => {
    try {
      await save.mutateAsync({ meals: next });
      setDraft(null);
      toast.success(done);
    } catch {
      toast.error("It was not saved. Please try again.");
    }
  };

  return (
    <div>
      <div className="rounded-3xl bg-muted p-5">
        <p className="text-lg font-bold">
          {caloriesOf(targets)} calories {plan.targets ? "every day" : `on ${DAY_NAMES[day]}`}
        </p>
        <p className="mt-1 text-muted-foreground">
          Protein {targets.protein} g, carbs {targets.carbs} g, fat {targets.fat} g
        </p>
        <button
          type="button"
          className={`${SOFT_BUTTON} mt-4 bg-background`}
          onClick={() => setChangingTargets(true)}
        >
          Change
        </button>
      </div>

      <div className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-7" role="group" aria-label="Day">
        {DAYS.map((name) => (
          <Choice
            key={name}
            active={name === day}
            onClick={() => setDay(name)}
            aria-label={DAY_NAMES[name]}
          >
            {name}
          </Choice>
        ))}
      </div>
      <p className="mt-3 text-muted-foreground">
        {draft
          ? "Not saved yet."
          : plan.days?.[day]
            ? "Changed by you."
            : allergies.unclear
              ? "The app makes no meals, because it can't check this allergy."
              : "Made by the app."}{" "}
        {meals.length > 0 && `${total} calories in all.`}
      </p>

      <ul className="mt-1">
        {meals.map((meal, i) => {
          const { allergic } = mealProblems(meal, onboarding);
          return (
            <EditRow
              key={`${day}-${i}`}
              name={meal.title}
              detail={`${meal.slot}, ${caloriesOf(meal)} calories`}
              warning={
                allergic.length > 0
                  ? `Hidden from ${clientName}: allergic to ${allergic.join(", ")}.`
                  : null
              }
              onOpen={() => setEditing(i)}
              onUp={i > 0 ? () => setMeals(move(meals, i, -1)) : undefined}
              onDown={i < meals.length - 1 ? () => setMeals(move(meals, i, 1)) : undefined}
              onRemove={() => setMeals(meals.filter((_, j) => j !== i))}
            />
          );
        })}
      </ul>
      <button
        type="button"
        className={`${SOFT_BUTTON} mt-4`}
        disabled={meals.length >= MAX_MEALS}
        onClick={() => setEditing("new")}
      >
        Add a meal
      </button>

      <SaveBar show={draft !== null}>
        <button
          type="button"
          className={MAIN_BUTTON}
          disabled={!draft || !mealsSchema.safeParse(draft).success || save.isPending}
          onClick={() => draft && void store(draft, "Meals saved.")}
        >
          {save.isPending ? "Saving…" : "Save meals"}
        </button>
      </SaveBar>
      {(saved.targets || saved.days) && (
        <UndoAll
          what="meals"
          clientName={clientName}
          disabled={save.isPending}
          onConfirm={() => void store({}, "The app's meals are back.")}
        />
      )}

      {changingTargets && (
        <TargetsDialog
          targets={targets}
          onClose={() => setChangingTargets(false)}
          onSave={(next) => {
            setDraft({ ...plan, targets: next });
            setChangingTargets(false);
          }}
        />
      )}
      {editing !== null && (
        <MealDialog
          meal={editing === "new" ? null : (meals[editing] ?? null)}
          clientName={clientName}
          onboarding={onboarding}
          onClose={() => setEditing(null)}
          onSave={(meal) => {
            setMeals(
              editing === "new"
                ? [...meals, meal]
                : meals.map((old, i) => (i === editing ? meal : old)),
            );
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function useGrams(start: CoachTargets) {
  const [protein, setProtein] = React.useState(String(start.protein));
  const [carbs, setCarbs] = React.useState(String(start.carbs));
  const [fat, setFat] = React.useState(String(start.fat));
  const whole = (text: string) => Math.round(Number(text) || 0);
  const grams = { protein: whole(protein), carbs: whole(carbs), fat: whole(fat) };
  const fields = (
    <>
      <Stepper
        id="grams-protein"
        label="Protein"
        unit="g"
        value={protein}
        onChange={setProtein}
        start={start.protein}
        step={5}
      />
      <Stepper
        id="grams-carbs"
        label="Carbs"
        unit="g"
        value={carbs}
        onChange={setCarbs}
        start={start.carbs}
        step={5}
      />
      <Stepper
        id="grams-fat"
        label="Fat"
        unit="g"
        value={fat}
        onChange={setFat}
        start={start.fat}
        step={5}
      />
      <p className="text-lg font-bold">{caloriesOf(grams)} calories</p>
    </>
  );
  return { grams, fields };
}

function TargetsDialog({
  targets,
  onSave,
  onClose,
}: {
  targets: CoachTargets;
  onSave: (targets: CoachTargets) => void;
  onClose: () => void;
}) {
  const { grams, fields } = useGrams(targets);
  const valid = mealsSchema.safeParse({ targets: grams }).success;
  return (
    <EditDialog
      title="Food for one day"
      description="These numbers count for every day. The app's meals change to fit them, and meals you wrote stay the same."
      problem={
        !valid
          ? "Protein goes from 30 to 500 g, carbs up to 1000 g, and fat from 10 to 250 g."
          : caloriesOf(grams) < LOW_CALORIES
            ? "This is very little food for a day. Their doctor should agree first."
            : null
      }
      canSave={valid}
      onClose={onClose}
      onSave={() => onSave(grams)}
    >
      {fields}
    </EditDialog>
  );
}

const NEW_FOOD = { name: "", amount: "" };

function MealDialog({
  meal,
  clientName,
  onboarding,
  onSave,
  onClose,
}: {
  meal: CoachMeal | null;
  clientName: string;
  onboarding: Onboarding;
  onSave: (meal: CoachMeal) => void;
  onClose: () => void;
}) {
  const [slot, setSlot] = React.useState<CoachMeal["slot"]>(meal?.slot ?? "Snack");
  const [title, setTitle] = React.useState(meal?.title ?? "");
  const [foods, setFoods] = React.useState(meal?.foods ?? [NEW_FOOD]);
  const [note, setNote] = React.useState(meal?.note ?? "");
  const { grams, fields } = useGrams(meal ?? { protein: 0, carbs: 0, fat: 0 });

  const written: CoachMeal = {
    slot,
    title: title.trim(),
    foods: foods
      .map((food) => ({ name: food.name.trim(), amount: food.amount.trim() }))
      .filter((food) => food.name),
    ...grams,
    ...(note.trim() && { note: note.trim() }),
  };
  const { allergic, notInDiet, diet } = mealProblems(written, onboarding);
  const allergies = allergiesOf(onboarding);
  const complete = mealsSchema.safeParse({ days: { Mon: [written] } }).success;

  return (
    <EditDialog
      title={meal ? "Change the meal" : "Add a meal"}
      description={
        allergies.names.length > 0
          ? `${clientName} is allergic to: ${allergies.names.join(", ")}. The app can't know every food, so check it yourself too.`
          : "Write what is in it, and how much."
      }
      problem={
        allergic.length > 0
          ? `${clientName} can't have ${allergic.join(", ")}. Take it out to save this meal.`
          : notInDiet.length > 0
            ? `${clientName} eats ${diet?.toLowerCase()}. Check ${notInDiet.join(", ")}.`
            : null
      }
      canSave={complete && allergic.length === 0}
      onClose={onClose}
      onSave={() => onSave(written)}
    >
      <ChoiceRow label="When" options={MEAL_SLOTS} value={slot} onPick={setSlot} columns={2} />
      <PlainField
        id="meal-name"
        label="Name"
        maxLength={80}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div>
        <p className="mb-1.5 text-sm font-semibold">Foods</p>
        <ul className="space-y-2">
          {foods.map((food, i) => {
            const set = (patch: Partial<typeof food>) =>
              setFoods((all) => all.map((old, j) => (j === i ? { ...old, ...patch } : old)));
            return (
              <li key={i} className="flex gap-2">
                <input
                  aria-label={`Food ${i + 1}`}
                  placeholder="Food"
                  maxLength={60}
                  value={food.name}
                  onChange={(e) => set({ name: e.target.value })}
                  className="h-12 min-w-0 flex-1 rounded-2xl bg-neutral-100 px-4 focus-visible:outline-2 focus-visible:outline-black"
                />
                <input
                  aria-label={`Amount ${i + 1}`}
                  placeholder="5 oz"
                  maxLength={30}
                  value={food.amount}
                  onChange={(e) => set({ amount: e.target.value })}
                  className="h-12 w-24 rounded-2xl bg-neutral-100 px-3 focus-visible:outline-2 focus-visible:outline-black"
                />
                <button
                  type="button"
                  aria-label={`Remove food ${i + 1}`}
                  onClick={() => setFoods((all) => all.filter((_, j) => j !== i))}
                  className="flex size-12 shrink-0 items-center justify-center rounded-full hover:bg-neutral-100"
                >
                  <Trash2 className="size-5" />
                </button>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          className={`${SOFT_BUTTON} mt-2`}
          disabled={foods.length >= 15}
          onClick={() => setFoods((all) => [...all, NEW_FOOD])}
        >
          Add a food
        </button>
      </div>
      {fields}
      <PlainField
        id="meal-note"
        label="How to make it (optional)"
        maxLength={300}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
    </EditDialog>
  );
}
