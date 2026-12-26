import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { SplitScreen } from "@/components/dp/plain";
import { LoadingScreen } from "@/components/dp/app-shell";
import { AssessmentWizard } from "@/components/dp/assessment-wizard";
import { useDP } from "@/lib/dp-store";
import { assessmentFrom, clearJoinChoice, readJoinChoice } from "@/lib/join-choice";

export const Route = createFileRoute("/onboarding")({
  staticData: { sitemap: false },
  validateSearch: z.object({ q: z.number().int().min(0).optional().catch(undefined) }),
  head: () => ({
    meta: [
      { title: "Client onboarding — DP" },
      {
        name: "description",
        content:
          "Tell DP your goal, sport, body metrics, sleep and full medical history so your programme is built around you.",
      },
      { property: "og:title", content: "Client onboarding — DP" },
      {
        property: "og:description",
        content: "Goal, metrics, body type and medical history — the inputs DP programmes from.",
      },
    ],
  }),
  component: OnboardingPage,
});

function OnboardingPage() {
  const { ready, authReady, state, setOnboarding, grantHealthConsent } = useDP();
  const navigate = useNavigate();
  const { q = 0 } = Route.useSearch();

  React.useEffect(() => {
    if (ready && authReady && !state.user) navigate({ to: "/auth" });
  }, [ready, authReady, state.user, navigate]);

  const known = React.useMemo(() => {
    const choice = ready ? readJoinChoice() : null;
    return choice ? assessmentFrom(choice) : undefined;
  }, [ready]);

  if (!ready || !authReady) return <LoadingScreen label="Preparing your onboarding…" />;

  return (
    <SplitScreen>
      <AssessmentWizard
        known={known}
        step={q}
        onStep={(next) => navigate({ to: "/onboarding", search: { q: next } })}
        onComplete={(data) => {
          // Consent is recorded (versioned + timestamped) BEFORE any health data is written.
          grantHealthConsent();
          setOnboarding(data);
          clearJoinChoice();
          navigate({ to: "/summary" });
        }}
      />
    </SplitScreen>
  );
}
