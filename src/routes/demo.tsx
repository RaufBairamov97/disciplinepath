import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DPMark } from "@/components/dp/motivation";
import { AssessmentWizard } from "@/components/dp/assessment-wizard";
import { computeMacros, useDP } from "@/lib/dp-store";
import { readGuestAssessment, writeGuestAssessment } from "@/lib/dp-assessments";
import { buildPlan, medicalFlags } from "@/lib/dp-workouts";
import type { Onboarding } from "@/lib/dp-types";

export const Route = createFileRoute("/demo")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Demo preview — DP" },
      {
        name: "description",
        content:
          "Answer the DP assessment and see a preview of the targets, training split and check-in plan you would get as a DP client.",
      },
      { property: "og:title", content: "Demo preview — DP" },
      {
        property: "og:description",
        content: "Take the assessment, preview what DP builds for you.",
      },
    ],
  }),
  component: DemoPage,
});

function DemoPage() {
  const { state, ready, grantHealthConsent, setOnboarding } = useDP();
  const navigate = useNavigate();
  const [answers, setAnswers] = React.useState<Onboarding | null>(null);

  // The demo is for guests only. Anyone who already has an account skips it:
  // unpaid clients go to the subscription step, paid ones to the dashboard.
  React.useEffect(() => {
    if (!ready || !state.user) return;
    if (state.user.role === "coach") navigate({ to: "/coach" });
    else if (state.client.payment) navigate({ to: "/dashboard" });
    else navigate({ to: "/subscribe" });
  }, [ready, state.user, state.client.payment, navigate]);

  // Guests get the copy kept on this device until they create an account.
  React.useEffect(() => {
    if (!ready || state.user || answers) return;
    const restored = readGuestAssessment();
    if (restored) setAnswers(restored);
  }, [ready, state.user, answers]);

  const handleComplete = (data: Onboarding) => {
    setAnswers(data);
    if (state.user) {
      grantHealthConsent();
      setOnboarding(data);
    } else {
      writeGuestAssessment(data);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2">
            <DPMark />
            <span className="dp-display text-sm font-black uppercase tracking-[0.28em]">DP</span>
          </Link>
          <Button asChild size="sm">
            <Link to="/auth" search={{ redirect: "demo" }}>
              Create account
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10">
        {!answers ? (
          <AssessmentWizard submitLabel="See my preview" onComplete={handleComplete} />
        ) : (
          <Preview onboarding={answers} saved={!!state.user} />
        )}
      </main>
    </div>
  );
}

function Preview({ onboarding, saved }: { onboarding: Onboarding; saved: boolean }) {
  const macros = computeMacros(onboarding);
  const plan = buildPlan(onboarding);
  const flags = medicalFlags(onboarding);
  const ctaRef = React.useRef<HTMLDivElement>(null);
  const pumpTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pumped, setPumped] = React.useState(false);

  // Any tap on the preview pumps the "Create account to unlock" button: it
  // pulses, and scrolls into view when the guest clicked further down the page.
  React.useEffect(
    () => () => {
      if (pumpTimer.current) clearTimeout(pumpTimer.current);
    },
    [],
  );

  const pumpCta = () => {
    if (saved) return;
    const el = ctaRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const visible = rect.top >= 0 && rect.bottom <= window.innerHeight;
      if (!visible) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setPumped(false);
    // Restart the animation even if a previous pulse is mid-flight.
    requestAnimationFrame(() => setPumped(true));
    if (pumpTimer.current) clearTimeout(pumpTimer.current);
    pumpTimer.current = setTimeout(() => setPumped(false), 1800);
  };

  return (
    <div onClick={saved ? undefined : pumpCta}>
      <p className="dp-kicker">Preview</p>
      <h1 className="dp-display mt-3 text-3xl font-black uppercase tracking-tight">
        What to expect
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        As a DP client you get daily calorie and macro targets calculated from your own metrics, a
        progressive training week built around your goal, sport and injury history, weekly check-ins
        that track weight, energy and recovery, and direct coach feedback that adjusts the plan as
        you progress.{" "}
        {saved
          ? "Your answers are saved to your DP account, so this is here every time you come back."
          : "Create an account to unlock your numbers and keep them with you."}
      </p>

      {!saved && (
        <div ref={ctaRef} className="mt-6">
          <Button asChild className={`h-11 px-6 font-bold ${pumped ? "dp-cta-pumped" : ""}`}>
            <Link to="/auth" search={{ redirect: "demo" }}>
              Create account to unlock
            </Link>
          </Button>
        </div>
      )}

      {(() => {
        const targets = (
          <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
            {[
              { k: "Calories", v: macros.kcal },
              { k: "Protein", v: `${macros.protein}g` },
              { k: "Carbs", v: `${macros.carbs}g` },
              { k: "Fat", v: `${macros.fat}g` },
            ].map((m) => (
              <div key={m.k} className="bg-card p-4">
                <p className="dp-kicker">{m.k}</p>
                <p className="dp-display mt-1 text-2xl font-black">{m.v}</p>
              </div>
            ))}
          </div>
        );
        return saved ? (
          <section className="mt-8 border border-border bg-card">
            <div className="border-b border-border p-4">
              <p className="dp-kicker">Daily targets</p>
            </div>
            {targets}
          </section>
        ) : (
          <LockedPanel
            title="Daily targets"
            note="Your exact calorie and macro numbers unlock when you sign up."
          >
            {targets}
          </LockedPanel>
        );
      })()}

      {flags.length > 0 && (
        <LockedPanel
          title="Adaptations we'd apply"
          note="Your injury, joint and medical adjustments unlock when you sign up."
        >
          <div className="bg-card p-4">
            <ul className="space-y-1 text-sm text-muted-foreground">
              {flags.map((f) => (
                <li key={f}>— {f}</li>
              ))}
            </ul>
          </div>
        </LockedPanel>
      )}

      <LockedPanel
        title="Your training week"
        note="Full sessions, sets, reps and rest timers unlock with an account."
      >
        <div className="grid gap-px bg-border sm:grid-cols-2">
          {plan.slice(0, 4).map((s) => (
            <div key={s.day} className="bg-card p-4">
              <p className="dp-kicker">
                {s.day} · {s.block}
              </p>
              <p className="dp-display mt-1 text-base font-bold uppercase">{s.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {s.focus} · {s.minutes} min
              </p>
              <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                {s.exercises.slice(0, 4).map((e, i) => (
                  <li key={i}>— {e.name}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </LockedPanel>

      <LockedPanel
        title="Your weekly nutrition plan"
        note="Full meal-by-macro plan for all 7 days unlocks with an account."
      >
        <div className="grid gap-px bg-border sm:grid-cols-2">
          {weeklyNutrition(macros).map((d) => (
            <div key={d.day} className="bg-card p-4">
              <p className="dp-kicker">
                {d.day} · {d.kind}
              </p>
              <p className="dp-display mt-1 text-base font-bold">
                {d.kcal} kcal · P{d.protein} C{d.carbs} F{d.fat}
              </p>
              <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                {d.meals.map((m) => (
                  <li key={m.label}>
                    {m.label} — {m.name} ({m.kcal} kcal)
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </LockedPanel>

      <LockedPanel
        title="Weekly check-ins & coach messages"
        note="Weight trends, photos, ratings and direct coach replies."
      >
        <div className="grid gap-px bg-border sm:grid-cols-3">
          {["Weight trend", "Energy · Hunger · Recovery", "Coach thread"].map((t) => (
            <div key={t} className="bg-card p-6">
              <p className="dp-kicker">{t}</p>
              <div className="mt-4 h-20 bg-surface/60" />
            </div>
          ))}
        </div>
      </LockedPanel>
    </div>
  );
}

type MacroTargets = { kcal: number; protein: number; carbs: number; fat: number };

type NutritionDay = {
  day: string;
  kind: "Training day" | "Rest day";
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  meals: { label: string; name: string; kcal: number }[];
};

// Sample week the preview blurs: training days get a carb-focused refeed,
// rest days trim carbs slightly while protein stays constant.
function weeklyNutrition(macros: MacroTargets): NutritionDay[] {
  const plan: { day: string; training: boolean; meals: [string, string][] }[] = [
    {
      day: "Monday",
      training: true,
      meals: [
        ["Breakfast", "Protein oatmeal bowl with berries"],
        ["Lunch", "Grilled chicken, rice & mixed greens"],
        ["Snack", "Greek yogurt with honey"],
        ["Dinner", "Salmon, sweet potato & greens"],
      ],
    },
    {
      day: "Tuesday",
      training: true,
      meals: [
        ["Breakfast", "Egg white scramble & toast"],
        ["Lunch", "Turkey & rice bowl"],
        ["Snack", "Protein shake & banana"],
        ["Dinner", "Lean beef stir-fry with noodles"],
      ],
    },
    {
      day: "Wednesday",
      training: false,
      meals: [
        ["Breakfast", "Greek yogurt, granola & fruit"],
        ["Lunch", "Tuna salad wrap"],
        ["Snack", "Cottage cheese & almonds"],
        ["Dinner", "Baked cod, quinoa & vegetables"],
      ],
    },
    {
      day: "Thursday",
      training: true,
      meals: [
        ["Breakfast", "Protein pancakes with yogurt"],
        ["Lunch", "Chicken burrito bowl"],
        ["Snack", "Rice cakes with peanut butter"],
        ["Dinner", "Steak, potatoes & salad"],
      ],
    },
    {
      day: "Friday",
      training: true,
      meals: [
        ["Breakfast", "Overnight oats with whey"],
        ["Lunch", "Chicken pita with hummus"],
        ["Snack", "Trail mix"],
        ["Dinner", "Shrimp, rice & roasted veg"],
      ],
    },
    {
      day: "Saturday",
      training: false,
      meals: [
        ["Breakfast", "Veggie omelette & fruit"],
        ["Lunch", "Chicken & avocado salad"],
        ["Snack", "Protein bar"],
        ["Dinner", "Turkey chili with rice"],
      ],
    },
    {
      day: "Sunday",
      training: false,
      meals: [
        ["Breakfast", "Eggs, toast & berries"],
        ["Lunch", "Roast chicken & vegetables"],
        ["Snack", "Skyr with cinnamon"],
        ["Dinner", "Baked salmon & quinoa bowl"],
      ],
    },
  ];

  return plan.map(({ day, training, meals }) => {
    // Training days: full targets. Rest days: ~10% fewer carbs (~6% fewer kcal).
    const factor = training ? 1 : 0.94;
    const kcal = Math.round((macros.kcal * factor) / 10) * 10;
    const protein = macros.protein;
    const carbs = Math.round(macros.carbs * (training ? 1 : 0.82));
    const fat = macros.fat;
    const kcalSplit = [0.28, 0.3, 0.14] as const;
    const mealKcal = [
      Math.round(kcal * kcalSplit[0]),
      Math.round(kcal * kcalSplit[1]),
      Math.round(kcal * kcalSplit[2]),
      Math.max(
        0,
        kcal -
          Math.round(kcal * kcalSplit[0]) -
          Math.round(kcal * kcalSplit[1]) -
          Math.round(kcal * kcalSplit[2]),
      ),
    ];
    return {
      day,
      kind: training ? ("Training day" as const) : ("Rest day" as const),
      kcal,
      protein,
      carbs,
      fat,
      meals: meals.map((m, i) => ({ label: m[0], name: m[1], kcal: mealKcal[i] ?? kcal })),
    };
  });
}

function LockedPanel({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6 cursor-pointer border border-border bg-card">
      <div className="border-b border-border p-4">
        <p className="dp-kicker">{title}</p>
      </div>
      <div className="relative">
        <div aria-hidden className="pointer-events-none select-none blur-[6px] opacity-70">
          {children}
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/40 p-4 text-center">
          <Lock className="h-5 w-5" />
          <p className="text-xs text-muted-foreground">{note}</p>
        </div>
      </div>
    </section>
  );
}
