import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { useRoster } from "@/components/dp/coach-sessions";
import { CouldNotLoad } from "@/components/dp/home-parts";
import { PlanMeals } from "@/components/dp/plan-meals";
import { PlanWorkouts } from "@/components/dp/plan-workouts";
import { Choice } from "@/components/dp/plain";
import { useAuth } from "@/lib/auth-context";
import { workoutsInWeek } from "@/lib/coach-plan";
import { fetchAssessment } from "@/lib/dp-assessments";
import type { Onboarding } from "@/lib/dp-types";
import { allergiesOf } from "@/lib/meal-plan";
import { COACHING_MIN } from "@/lib/plans";
import { useClientPlan } from "@/lib/use-coach-plan";

export const Route = createFileRoute("/plan")({
  staticData: { sitemap: false },
  validateSearch: z.object({
    client: z.string().uuid().optional().catch(undefined),
    show: z.enum(["workouts", "meals"]).optional().catch(undefined),
  }),
  head: () => ({
    meta: [
      { title: "Client plan — DP" },
      { name: "description", content: "Change a client's workouts and meals." },
      { property: "og:title", content: "Client plan — DP" },
      { property: "og:description", content: "Change a client's workouts and meals." },
    ],
  }),
  component: PlanPage,
});

function PlanPage() {
  const { ready, allowed } = useDPGate({ requireRole: "coach", requireFunnel: false });
  const { user } = useAuth();
  const { client: clientId, show = "workouts" } = Route.useSearch();
  const navigate = useNavigate();
  const roster = useRoster(user?.id);
  const plan = useClientPlan(clientId);
  const answers = useQuery({
    queryKey: ["coach", "answers", clientId],
    enabled: Boolean(clientId),
    queryFn: () => fetchAssessment(clientId!),
  });

  if (!ready || !allowed || roster.isLoading || plan.isLoading || answers.isLoading)
    return <LoadingScreen label="Opening the plan…" />;

  const client = roster.data?.find((c) => c.id === clientId);
  const name = client?.name.split(/[\s@]/)[0] ?? "";

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl">
        <Link
          to="/clients"
          search={{ client: clientId }}
          className="inline-flex min-h-11 items-center gap-1 font-semibold"
        >
          <ChevronLeft className="size-5" aria-hidden /> {client?.name ?? "Clients"}
        </Link>
        {roster.isError || plan.isError ? (
          <CouldNotLoad
            onRetry={() => {
              void roster.refetch();
              void plan.refetch();
            }}
          />
        ) : !client || !clientId || !plan.data ? (
          <p className="mt-4 text-lg">Pick a client first.</p>
        ) : !answers.data ? (
          <p className="mt-4 text-lg">
            {client.monthlyAmount < COACHING_MIN
              ? `You can change ${name}'s plan from $${COACHING_MIN} a month. Until then, the app makes it.`
              : `${name} has not shared their health answers with you yet. You need them before you change anything.`}
          </p>
        ) : (
          <>
            <h1 className="dp-wide mt-2 text-3xl">{`${name}'s plan`}</h1>
            <CareNote onboarding={answers.data} />
            <div className="mb-6 mt-5 grid grid-cols-2 gap-2">
              {(["workouts", "meals"] as const).map((tab) => (
                <Choice
                  key={tab}
                  active={show === tab}
                  onClick={() =>
                    void navigate({ to: "/plan", search: { client: clientId, show: tab } })
                  }
                >
                  {tab === "workouts" ? "Workouts" : "Meals"}
                </Choice>
              ))}
            </div>
            {/* Both stay open, so switching does not lose changes that are not saved. */}
            <div hidden={show !== "workouts"}>
              <PlanWorkouts
                key={clientId}
                clientId={clientId}
                clientName={name}
                onboarding={answers.data}
                saved={plan.data.workouts}
              />
            </div>
            <div hidden={show !== "meals"}>
              <PlanMeals
                key={clientId}
                clientId={clientId}
                clientName={name}
                onboarding={answers.data}
                saved={plan.data.meals}
                trainingDays={workoutsInWeek(plan.data.workouts, answers.data).sessions.map(
                  (session) => session.day,
                )}
              />
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

/** What the coach must keep in mind while changing anything. */
function CareNote({ onboarding }: { onboarding: Onboarding }) {
  const allergies = allergiesOf(onboarding);
  const said = (text: string) => (/^\s*(no(ne)?)?\s*$/i.test(text) ? "" : text.trim());
  const rows = [
    ["Allergies", allergies.names.join(", ") || (allergies.unclear ? "Yes, but not which" : "")],
    ["Joints", onboarding.jointIssues.join(", ")],
    ["Pain", said(onboarding.injuries)],
    ["Broken bones", said(onboarding.fractures)],
    ["Asthma", said(onboarding.asthma)],
    ["Medication", said(onboarding.medication)],
  ].filter(([, value]) => value);
  if (rows.length === 0) return <p className="mt-3 text-muted-foreground">No health problems.</p>;
  return (
    <dl className="mt-4 space-y-1 rounded-2xl bg-black p-4 text-white">
      {rows.map(([label, value]) => (
        <div key={label} className="flex gap-2">
          <dt className="shrink-0 font-semibold text-gold">{label}:</dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
