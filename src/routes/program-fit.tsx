import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { DPMark } from "@/components/dp/motivation";
import { OnboardingWizard } from "@/components/dp/onboarding-wizard";

export const Route = createFileRoute("/program-fit")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Program fit questionnaire — DP" },
      {
        name: "description",
        content:
          "Four quick steps — goal, experience, equipment and body metrics — and DP calculates your daily calorie and macro targets.",
      },
      { property: "og:title", content: "Program fit questionnaire — DP" },
      {
        property: "og:description",
        content: "Answer four steps and get your personalized calories, protein, carbs and fats.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProgramFitPage,
});

function ProgramFitPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="flex items-center gap-3">
          <DPMark />
          <div>
            <p className="dp-kicker text-xs text-muted-foreground">Onboarding</p>
            <h1 className="dp-display text-2xl font-black uppercase tracking-tight">Program fit</h1>
          </div>
        </div>

        <div className="mt-4">
          <OnboardingWizard
            onFinished={(profile) => {
              if (profile.isOnboarded) {
                toast.success("Profile saved. Your targets are locked in.");
                setTimeout(() => navigate({ to: "/summary" }), 1600);
              }
            }}
          />
        </div>
      </main>
    </div>
  );
}
