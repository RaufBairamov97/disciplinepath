import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { DPMark } from "@/components/dp/motivation";
import { LoadingScreen } from "@/components/dp/app-shell";
import { AssessmentWizard } from "@/components/dp/assessment-wizard";
import { useDP } from "@/lib/dp-store";
import { assessmentFrom, clearJoinChoice, readJoinChoice } from "@/lib/join-choice";

export const Route = createFileRoute("/onboarding")({
  staticData: { sitemap: false },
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

  React.useEffect(() => {
    if (ready && authReady && !state.user) navigate({ to: "/auth" });
  }, [ready, authReady, state.user, navigate]);

  const known = React.useMemo(() => {
    const choice = ready ? readJoinChoice() : null;
    return choice ? assessmentFrom(choice) : undefined;
  }, [ready]);

  if (!ready || !authReady) return <LoadingScreen label="Preparing your onboarding…" />;

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="flex items-center gap-3">
          <DPMark />
          <div>
            <p className="dp-kicker text-xs text-muted-foreground">Assessment</p>
            <h1 className="dp-display text-2xl font-black uppercase tracking-tight">
              Client onboarding
            </h1>
          </div>
        </div>

        <div className="mt-4">
          <AssessmentWizard
            submitLabel="Save & continue"
            known={known}
            onComplete={(data) => {
              // Consent is recorded (versioned + timestamped) BEFORE any health data is written.
              grantHealthConsent();
              setOnboarding(data);
              clearJoinChoice();
              toast.success("Assessment saved. Here is what DP builds for you.");
              navigate({ to: "/summary" });
            }}
          />
        </div>
      </main>
    </div>
  );
}
