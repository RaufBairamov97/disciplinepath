import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { MAIN_BUTTON, SplitScreen } from "@/components/dp/plain";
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
    <SplitScreen brandBar>
      <h1 className="dp-wide text-3xl xl:text-4xl">Your plan is ready</h1>

      <h2 className="mt-8 font-semibold">Every day</h2>
      <dl className="mt-3 grid grid-cols-2 gap-2">
        {[
          { name: "Calories", value: macros.kcal },
          { name: "Protein", value: `${macros.protein}g` },
          { name: "Carbs", value: `${macros.carbs}g` },
          { name: "Fat", value: `${macros.fat}g` },
        ].map((target) => (
          <div key={target.name} className="flex flex-col-reverse rounded-2xl bg-neutral-100 p-4">
            <dt className="text-neutral-600">{target.name}</dt>
            <dd className="dp-wide text-3xl">{target.value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-8 font-semibold">Every week</h2>
      <ul className="mt-3 flex gap-2">
        {plan.map((session) => (
          <li
            key={session.day}
            className="dp-wide flex h-14 flex-1 items-center justify-center rounded-2xl bg-black text-gold"
          >
            {session.day}
          </li>
        ))}
      </ul>

      {flags.length > 0 && (
        <>
          <h2 className="mt-8 font-semibold">We keep in mind</h2>
          <ul className="mt-2 space-y-1 text-neutral-600">
            {flags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-auto pt-8 lg:mt-0">
        <button type="button" className={MAIN_BUTTON} onClick={() => navigate({ to: "/waiver" })}>
          Next
        </button>
      </div>
    </SplitScreen>
  );
}
