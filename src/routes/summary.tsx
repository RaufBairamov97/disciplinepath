import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { DPMark } from "@/components/dp/motivation";
import { LoadingScreen } from "@/components/dp/app-shell";
import { computeMacros, useDP } from "@/lib/dp-store";
import { buildPlan, medicalFlags } from "@/lib/dp-workouts";

export const Route = createFileRoute("/summary")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Your program summary — DP" },
      {
        name: "description",
        content:
          "Review the daily targets, training split and adaptations DP built from your assessment before signing the waiver.",
      },
      { property: "og:title", content: "Your program summary — DP" },
      {
        property: "og:description",
        content: "What to expect from your DP program, built from your own answers.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SummaryPage,
});

function SummaryPage() {
  const { ready, state } = useDP();
  const navigate = useNavigate();
  const onboarding = state.client.onboarding;

  React.useEffect(() => {
    if (!ready) return;
    if (!state.user) navigate({ to: "/auth" });
    else if (!onboarding) navigate({ to: "/onboarding" });
    else if (state.client.waiver)
      navigate({ to: state.client.payment ? "/dashboard" : "/subscribe" });
  }, [ready, state, onboarding, navigate]);

  if (!ready || !onboarding) return <LoadingScreen label="Building your program…" />;

  const macros = computeMacros(onboarding);
  const plan = buildPlan(onboarding);
  const flags = medicalFlags(onboarding);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-4xl items-center px-4 py-4">
          <div className="flex items-center gap-2">
            <DPMark />
            <span className="dp-display text-sm font-black uppercase tracking-[0.28em]">DP</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10">
        <p className="dp-kicker">Program summary</p>
        <h1 className="dp-display mt-3 text-3xl font-black uppercase tracking-tight">
          What to expect
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          Built from your assessment: daily calorie and macro targets from your own metrics, a
          progressive training week around your goal, sport and injury history, and weekly check-ins
          with direct coach feedback.
        </p>

        <section className="mt-8 border border-border bg-card">
          <div className="border-b border-border p-4">
            <p className="dp-kicker">Daily targets</p>
          </div>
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
        </section>

        <section className="mt-6 border border-border bg-card">
          <div className="border-b border-border p-4">
            <p className="dp-kicker">Your training week</p>
          </div>
          <div className="relative">
            <div
              aria-hidden
              className="grid select-none gap-px bg-border blur-[6px] sm:grid-cols-2"
            >
              {plan.slice(0, 4).map((s) => (
                <div key={s.day} className="bg-card p-4">
                  <p className="dp-kicker">
                    {s.day} · {s.block}
                  </p>
                  <p className="dp-display mt-1 text-base font-bold uppercase">{s.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {s.focus} · {s.minutes} min
                  </p>
                </div>
              ))}
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-background/40 p-4 text-center">
              <p className="dp-display text-sm font-black uppercase tracking-[0.2em]">
                Split locked
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Your {plan.length}-day progressive split is built and waiting. Sign the waiver and
                set up your account to unlock every session.
              </p>
            </div>
          </div>
        </section>

        {flags.length > 0 && (
          <section className="mt-6 border border-border bg-card p-4">
            <p className="dp-kicker">Adaptations we'll apply</p>
            <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
              {flags.map((f) => (
                <li key={f}>— {f}</li>
              ))}
            </ul>
          </section>
        )}

        <Button
          className="mt-8 h-11 w-full font-bold sm:w-auto sm:px-10"
          onClick={() => navigate({ to: "/waiver" })}
        >
          Continue to waiver
        </Button>
      </main>
    </div>
  );
}
