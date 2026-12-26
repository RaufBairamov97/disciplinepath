import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppShell, EmptyState, LoadingScreen, useDPGate } from "@/components/dp/app-shell";

import { Textarea } from "@/components/ui/textarea";
import { useDP, todayKey, uid } from "@/lib/dp-store";
import { CoachingLocked, SampleRows } from "@/components/dp/coaching-locked";
import { usePlanAccess } from "@/lib/coaching";
import { NUTRITION_MIN } from "@/lib/plans";
import type { Allergies } from "@/lib/allergies";
import { DEFAULT_SUPPLEMENTS } from "@/lib/dp-demo";

import { mealsOnDay, type CoachMeals } from "@/lib/coach-plan";
import { useMyCoachPlan } from "@/lib/use-coach-plan";
import { CouldNotLoad } from "@/components/dp/home-parts";
import { allergiesOf, buildGroceryList, type PlannedMeal } from "@/lib/meal-plan";
import type { MacroTargets, Onboarding } from "@/lib/dp-types";
export const Route = createFileRoute("/nutrition")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Nutrition & food log — DP" },
      {
        name: "description",
        content:
          "Log meals against your DP macro targets and track your supplement schedule day by day.",
      },
      { property: "og:title", content: "Nutrition & food log — DP" },
      { property: "og:description", content: "Food log, macro targets and supplement adherence." },
    ],
  }),
  component: NutritionPage,
});

const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack", "Pre-training", "Post-training"];

type QuickAddItem = { name: string; kcal: number; protein: number; carbs: number; fat: number };

const QUICK_ADD_GROUPS: { label: string; items: QuickAddItem[] }[] = [
  {
    label: "Protein",
    items: [
      { name: "Chicken breast 200g", kcal: 330, protein: 62, carbs: 0, fat: 8 },
      { name: "Lean beef 5% 170g", kcal: 250, protein: 43, carbs: 0, fat: 9 },
      { name: "Turkey mince 93% 170g", kcal: 240, protein: 42, carbs: 0, fat: 8 },
      { name: "Salmon fillet 170g", kcal: 350, protein: 37, carbs: 0, fat: 22 },
      { name: "Tuna in water, 1 can", kcal: 110, protein: 25, carbs: 0, fat: 1 },
      { name: "White fish 200g (cod)", kcal: 190, protein: 41, carbs: 0, fat: 2 },
      { name: "Shrimp 170g", kcal: 170, protein: 36, carbs: 1, fat: 2 },
      { name: "Whole eggs ×3", kcal: 215, protein: 19, carbs: 1, fat: 15 },
      { name: "Egg whites 250ml", kcal: 130, protein: 26, carbs: 2, fat: 0 },
      { name: "Greek yogurt 0% 250g", kcal: 145, protein: 25, carbs: 9, fat: 1 },
      { name: "Cottage cheese 2% 200g", kcal: 180, protein: 26, carbs: 8, fat: 4 },
      { name: "Whey shake, 1 scoop", kcal: 120, protein: 25, carbs: 3, fat: 1 },
      { name: "Casein shake, 1 scoop", kcal: 120, protein: 24, carbs: 3, fat: 1 },
      { name: "Tofu, firm 200g", kcal: 180, protein: 20, carbs: 4, fat: 9 },
      { name: "Lentils, 1 cup cooked", kcal: 230, protein: 18, carbs: 40, fat: 1 },
      { name: "Protein bar", kcal: 210, protein: 20, carbs: 22, fat: 7 },
    ],
  },
  {
    label: "Carbs",
    items: [
      { name: "White rice, 1 cup cooked", kcal: 205, protein: 4, carbs: 45, fat: 0 },
      { name: "Oats, 80g dry", kcal: 300, protein: 10, carbs: 54, fat: 6 },
      { name: "Sweet potato 300g", kcal: 258, protein: 5, carbs: 60, fat: 0 },
      { name: "Pasta, 1 cup cooked", kcal: 220, protein: 8, carbs: 43, fat: 1 },
      { name: "Quinoa, 1 cup cooked", kcal: 222, protein: 8, carbs: 39, fat: 4 },
      { name: "Sourdough bread, 2 slices", kcal: 190, protein: 7, carbs: 36, fat: 1 },
      { name: "Bagel, plain", kcal: 260, protein: 10, carbs: 52, fat: 1 },
      { name: "Wrap, whole wheat", kcal: 170, protein: 5, carbs: 30, fat: 3 },
    ],
  },
  {
    label: "Fats",
    items: [
      { name: "Olive oil, 1 tbsp", kcal: 119, protein: 0, carbs: 0, fat: 14 },
      { name: "Avocado, half", kcal: 160, protein: 2, carbs: 8, fat: 15 },
      { name: "Almonds 30g", kcal: 172, protein: 6, carbs: 6, fat: 15 },
      { name: "Peanut butter, 2 tbsp", kcal: 190, protein: 8, carbs: 7, fat: 16 },
      { name: "Walnuts 30g", kcal: 196, protein: 5, carbs: 4, fat: 20 },
      { name: "Dark chocolate 20g", kcal: 110, protein: 1, carbs: 10, fat: 8 },
    ],
  },
  {
    label: "Fruit & veg",
    items: [
      { name: "Banana", kcal: 105, protein: 1, carbs: 27, fat: 0 },
      { name: "Apple", kcal: 95, protein: 0, carbs: 25, fat: 0 },
      { name: "Berries, 1 cup", kcal: 85, protein: 1, carbs: 21, fat: 1 },
      { name: "Orange", kcal: 62, protein: 1, carbs: 15, fat: 0 },
      { name: "Medjool dates ×3", kcal: 200, protein: 1, carbs: 54, fat: 0 },
      { name: "Mixed greens salad", kcal: 35, protein: 2, carbs: 6, fat: 0 },
      { name: "Broccoli, 1 cup", kcal: 55, protein: 4, carbs: 11, fat: 1 },
      { name: "Cucumber & tomato salad", kcal: 60, protein: 2, carbs: 12, fat: 1 },
    ],
  },
  {
    label: "Quick meals",
    items: [
      { name: "Chicken burrito bowl", kcal: 620, protein: 42, carbs: 68, fat: 18 },
      { name: "Tuna salad sandwich", kcal: 380, protein: 28, carbs: 38, fat: 12 },
      { name: "Steak & potatoes plate", kcal: 650, protein: 48, carbs: 45, fat: 28 },
      { name: "Protein oatmeal bowl", kcal: 450, protein: 32, carbs: 58, fat: 10 },
      { name: "Greek yogurt parfait", kcal: 350, protein: 28, carbs: 42, fat: 8 },
      { name: "Rice cakes ×2 + PB", kcal: 230, protein: 7, carbs: 26, fat: 11 },
    ],
  },
];

function NutritionPage() {
  const { ready, allowed } = useDPGate();
  const { state, addFood, removeFood, toggleSupplement, addSupplement, removeSupplement, update } =
    useDP();
  const today = todayKey();

  const [meal, setMeal] = React.useState("Breakfast");
  const [name, setName] = React.useState("");
  const [kcal, setKcal] = React.useState("");
  const [protein, setProtein] = React.useState("");
  const [carbs, setCarbs] = React.useState("");
  const [fat, setFat] = React.useState("");
  const [suppName, setSuppName] = React.useState("");
  const [suppDose, setSuppDose] = React.useState("");
  const [suppTime, setSuppTime] = React.useState("");
  const [suppNote, setSuppNote] = React.useState("");

  const access = usePlanAccess(NUTRITION_MIN);

  const coachPlan = useMyCoachPlan();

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

  const c = state.client;
  const macros = c.macros;
  const todays = c.food.filter((f) => f.date === today);
  const totals = todays.reduce(
    (a, f) => ({
      kcal: a.kcal + f.kcal,
      protein: a.protein + f.protein,
      carbs: a.carbs + f.carbs,
      fat: a.fat + f.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !kcal) return;
    addFood({
      id: uid(),
      date: today,
      meal,
      name: name.trim(),
      kcal: Number(kcal) || 0,
      protein: Number(protein) || 0,
      carbs: Number(carbs) || 0,
      fat: Number(fat) || 0,
    });
    setName("");
    setKcal("");
    setProtein("");
    setCarbs("");
    setFat("");
    toast.success("Logged. Untracked is untrained.");
  };

  const allergies = allergiesOf(c.onboarding);
  const loadStack = () => {
    const safe = DEFAULT_SUPPLEMENTS.filter((s) => !allergies.unclear && !allergies.blocks(s.name));
    if (safe.length === 0) {
      toast.error("We can't check these for your allergies. Ask your doctor first.");
      return;
    }
    update((cs) => ({ ...cs, supplements: safe.map((s) => ({ ...s })) }));
    toast.success("DP starter stack loaded.");
  };

  const addCustomSupp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!suppName.trim()) return;
    addSupplement({
      id: uid(),
      name: suppName.trim(),
      dose: suppDose.trim() || "As directed",
      time: suppTime.trim() || "Anytime",
      note: suppNote.trim(),
      custom: true,
    });
    setSuppName("");
    setSuppDose("");
    setSuppTime("");
    setSuppNote("");
    toast.success("Supplement added to your schedule.");
  };

  return (
    <AppShell>
      <p className="dp-kicker">DP Nutrition</p>
      <h1 className="dp-display text-3xl font-black uppercase tracking-tight">
        Food log &amp; supplements
      </h1>

      <Tabs defaultValue="food" className="mt-6">
        <TabsList>
          <TabsTrigger value="food">Food log</TabsTrigger>
          <TabsTrigger value="supps">Supplements</TabsTrigger>
        </TabsList>

        <TabsContent value="food" className="mt-4 space-y-4">
          <div className="border border-border bg-card p-5">
            <p className="dp-kicker">Remaining today</p>
            {!macros ? (
              <p className="mt-3 text-sm text-muted-foreground">No targets set yet.</p>
            ) : (
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { l: "Calories", v: totals.kcal, t: macros.kcal, u: "kcal" },
                  { l: "Protein", v: totals.protein, t: macros.protein, u: "g" },
                  { l: "Carbs", v: totals.carbs, t: macros.carbs, u: "g" },
                  { l: "Fat", v: totals.fat, t: macros.fat, u: "g" },
                ].map((m) => (
                  <div key={m.l}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="dp-kicker">{m.l}</span>
                      <span>
                        {Math.max(0, Math.round(m.t - m.v))} {m.u} left
                      </span>
                    </div>
                    <Progress
                      value={Math.min(100, (m.v / Math.max(1, m.t)) * 100)}
                      className="mt-2 h-2"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            {!coachPlan.data && <CouldNotLoad onRetry={coachPlan.retry} />}
            {macros && coachPlan.data && (
              <MealPlanCard
                coachMeals={coachPlan.data.meals}
                macros={macros}
                onboarding={c.onboarding}
                onLog={(m) => {
                  addFood({
                    id: uid(),
                    date: today,
                    meal: m.slot,
                    name: m.title,
                    kcal: m.kcal,
                    protein: m.protein,
                    carbs: m.carbs,
                    fat: m.fat,
                  });
                  toast.success(`${m.title} logged.`);
                }}
              />
            )}
            <div className="border border-border bg-card p-5">
              <p className="dp-kicker">Add an entry</p>
              <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-6">
                <div className="space-y-1 sm:col-span-2">
                  <Label>Meal</Label>
                  <Select value={meal} onValueChange={setMeal}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MEALS.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1 sm:col-span-4">
                  <Label>Food</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="What did you eat?"
                  />
                </div>
                {[
                  { l: "kcal", v: kcal, s: setKcal },
                  { l: "Protein g", v: protein, s: setProtein },
                  { l: "Carbs g", v: carbs, s: setCarbs },
                  { l: "Fat g", v: fat, s: setFat },
                ].map((f) => (
                  <div key={f.l} className="space-y-1 sm:col-span-1">
                    <Label>{f.l}</Label>
                    <Input
                      inputMode="numeric"
                      value={f.v}
                      onChange={(e) => f.s(e.target.value.replace(/[^0-9.]/g, ""))}
                    />
                  </div>
                ))}
                <div className="sm:col-span-2 sm:self-end">
                  <Button
                    type="submit"
                    className="w-full font-bold"
                    disabled={!name.trim() || !kcal}
                  >
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                </div>
              </form>
              <div className="mt-4 space-y-3">
                <p className="dp-kicker">Quick add</p>
                {QUICK_ADD_GROUPS.map((group) => (
                  <div key={group.label}>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {group.items.filter((q) => !allergies.blocks(q.name)).map((q) => (
                        <Button
                          key={q.name}
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            addFood({ id: uid(), date: today, meal, ...q });
                            toast.success(`${q.name} logged`);
                          }}
                        >
                          {q.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border p-4">
                <p className="dp-kicker">Today · {today}</p>
                <p className="text-sm text-muted-foreground">{todays.length} entries</p>
              </div>
              {todays.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="Nothing logged today"
                    body="Log your first meal. The plan only works when the data is honest."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {todays.map((f) => (
                    <li key={f.id} className="flex items-center justify-between gap-3 p-4">
                      <div>
                        <p className="text-sm font-medium">{f.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {f.meal} · {f.kcal} kcal · P{f.protein} C{f.carbs} F{f.fat}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeFood(f.id)}
                        aria-label="Remove entry"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="supps" className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
          <div className="border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
              <p className="dp-kicker">Daily supplement schedule</p>
              {c.supplements.length === 0 && (
                <Button size="sm" variant="outline" onClick={loadStack}>
                  Load DP starter stack
                </Button>
              )}
            </div>
            {c.supplements.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No supplements scheduled"
                  body="Load the DP starter stack — exact forms, not generic names — or add your own below."
                  action={
                    <Button size="sm" onClick={loadStack}>
                      Load DP starter stack
                    </Button>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {c.supplements.map((s) => {
                  const taken = s.takenDates.includes(today);
                  return (
                    <li
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{s.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.dose} · {s.time} · taken {s.takenDates.length} days
                        </p>
                        {s.note && (
                          <p className="mt-1 text-xs text-muted-foreground">Note: {s.note}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant={taken ? "default" : "outline"}
                          size="sm"
                          className="min-h-11"
                          onClick={() => toggleSupplement(s.id, today)}
                        >
                          {taken ? "Taken today" : "Mark taken"}
                        </Button>
                        {s.custom && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11"
                            aria-label={`Remove ${s.name}`}
                            onClick={() => removeSupplement(s.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border border-border bg-card p-5">
            <p className="dp-kicker">Add your own</p>
            <form onSubmit={addCustomSupp} className="mt-3 space-y-3">
              <div className="space-y-1">
                <Label>Supplement</Label>
                <Input
                  value={suppName}
                  onChange={(e) => setSuppName(e.target.value)}
                  placeholder="e.g. Ashwagandha KSM-66"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Dosage</Label>
                  <Input
                    value={suppDose}
                    onChange={(e) => setSuppDose(e.target.value)}
                    placeholder="600 mg"
                  />
                </div>
                <div className="space-y-1">
                  <Label>When</Label>
                  <Input
                    value={suppTime}
                    onChange={(e) => setSuppTime(e.target.value)}
                    placeholder="Evening"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Notes</Label>
                <Textarea
                  rows={2}
                  value={suppNote}
                  onChange={(e) => setSuppNote(e.target.value)}
                  placeholder="Cycle, brand, with food…"
                />
              </div>
              <Button
                type="submit"
                className="min-h-11 w-full font-bold"
                disabled={!suppName.trim()}
              >
                <Plus className="mr-1 h-4 w-4" /> Add supplement
              </Button>
            </form>
            <p className="mt-3 text-xs text-muted-foreground">
              DP recommends exact forms — Vitamin D3 + K2, Creatine Monohydrate, Hydrolyzed Whey (or
              Isolate), Magnesium Glycinate, Omega-3 EPA/DHA and Vitamin C. Supplements are
              guidance, not medical advice.
            </p>
          </div>
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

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

function MealPlanCard({
  coachMeals,
  macros,
  onboarding,
  onLog,
}: {
  coachMeals: CoachMeals;
  macros: MacroTargets;
  onboarding: Onboarding | null;
  onLog: (m: PlannedMeal) => void;
}) {
  const [day, setDay] = React.useState(() => new Date().getDay());
  const allergies = React.useMemo(() => allergiesOf(onboarding), [onboarding]);
  const plan = React.useMemo(
    () => mealsOnDay(coachMeals, macros, onboarding, day),
    [coachMeals, macros, onboarding, day],
  );
  const total = plan.reduce(
    (a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carbs: a.carbs + m.carbs, fat: a.fat + m.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  return (
    <div className="border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="dp-kicker">Your meal plan</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {coachMeals.days || coachMeals.targets ? "Changed by your coach" : "Built from your answers"} · target {macros.kcal} kcal · P {macros.protein}g · C{" "}
            {macros.carbs}g · F {macros.fat}g
          </p>
        </div>
        <Select value={String(day)} onValueChange={(v) => setDay(Number(v))}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DAY_NAMES.map((d, i) => (
              <SelectItem key={d} value={String(i)}>
                {d}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <AllergyNote allergies={allergies} hasMeals={plan.length > 0} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {plan.map((m, i) => (
          <div key={`${m.slot}-${i}`} className="flex flex-col border border-border p-4">
            <p className="dp-kicker">{m.slot}</p>
            <p className="dp-display mt-1 text-base font-bold uppercase">{m.title}</p>
            <ul className="mt-2 flex-1 space-y-1 text-sm">
              {m.items.map((it) => (
                <li key={it.name} className="flex justify-between gap-2">
                  <span>{it.name}</span>
                  <span className="text-muted-foreground">{it.amount}</span>
                </li>
              ))}
            </ul>
            {m.steps.length > 0 && <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider">
                Recipe
              </summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
                {m.steps.map((st) => (
                  <li key={st}>{st}</li>
                ))}
              </ol>
            </details>}
            <p className="mt-3 text-xs text-muted-foreground">
              {m.kcal} kcal · P {m.protein}g · C {m.carbs}g · F {m.fat}g
            </p>
            <Button size="sm" variant="outline" className="mt-3 font-bold" onClick={() => onLog(m)}>
              <Plus className="mr-1 h-4 w-4" /> Log this meal
            </Button>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Plan total: {total.kcal} kcal · P {total.protein}g · C {total.carbs}g · F {total.fat}g
      </p>
      <GroceryList coachMeals={coachMeals} macros={macros} onboarding={onboarding} day={day} />
    </div>
  );
}

const fmtQty = (q: number, unit: string) =>
  unit === "g" && q >= 1000
    ? `${(q / 1000).toFixed(1)}kg`
    : unit === "ml" && q >= 1000
      ? `${(q / 1000).toFixed(1)}L`
      : `${q}${/^(g|ml)$/.test(unit) ? "" : " "}${unit}`;

function GroceryList({
  coachMeals,
  macros,
  onboarding,
  day,
}: {
  coachMeals: CoachMeals;
  macros: MacroTargets;
  onboarding: Onboarding | null;
  day: number;
}) {
  const [scope, setScope] = React.useState<"week" | "day">("week");
  const [checked, setChecked] = React.useState<Set<string>>(new Set());
  const list = React.useMemo(
    () => buildGroceryList(macros, onboarding, scope === "week" ? undefined : [day], (d) =>
        mealsOnDay(coachMeals, macros, onboarding, d),
      ),
    [coachMeals, macros, onboarding, scope, day],
  );
  const copy = async () => {
    const text = list.map((g) => `- ${g.name}: ${fmtQty(g.qty, g.unit)}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Grocery list copied.");
    } catch {
      toast.error("Couldn't copy — select the list manually.");
    }
  };
  return (
    <div className="mt-5 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="dp-kicker">Grocery list</p>
        <div className="flex gap-2">
          <Button size="sm" variant={scope === "week" ? "default" : "outline"} onClick={() => setScope("week")}>
            Whole week
          </Button>
          <Button size="sm" variant={scope === "day" ? "default" : "outline"} onClick={() => setScope("day")}>
            {DAY_NAMES[day]}
          </Button>
          <Button size="sm" variant="outline" onClick={copy}>
            Copy
          </Button>
        </div>
      </div>
      <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {list.map((g) => {
          const key = `${g.name}|${g.unit}`;
          const on = checked.has(key);
          return (
            <li key={key}>
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      setChecked((s) => {
                        const n = new Set(s);
                        if (n.has(key)) n.delete(key);
                        else n.add(key);
                        return n;
                      })
                    }
                    className="accent-foreground"
                  />
                  <span className={on ? "text-muted-foreground line-through" : ""}>{g.name}</span>
                </span>
                <span className="text-muted-foreground">{fmtQty(g.qty, g.unit)}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
