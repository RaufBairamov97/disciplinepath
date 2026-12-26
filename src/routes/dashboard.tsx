import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ratingLabel } from "@/lib/ratings";
import { formatWeight } from "@/lib/units";
import { AssessmentWizard } from "@/components/dp/assessment-wizard";
import { Activity, Apple, CalendarCheck, Dumbbell, MessageSquare, Pill } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { AppShell, EmptyState, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { DailyMotivationCard } from "@/components/dp/motivation";
import { CoachAssignedCard } from "@/components/dp/coach-plan-editor";
import { StreakCounter } from "@/components/dp/streak-counter";
import { BadgesModal } from "@/components/dp/badges-modal";
import { useStreak } from "@/lib/use-streak";
import { badgeById } from "@/lib/gamification";
import { useDP, todayKey } from "@/lib/dp-store";
import { isTrial, trialDaysLeft } from "@/lib/dp-access";
import { DEFAULT_SUPPLEMENTS } from "@/lib/dp-demo";
import { buildPlan, medicalFlags } from "@/lib/dp-workouts";

export const Route = createFileRoute("/dashboard")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Your dashboard — DP" },
      {
        name: "description",
        content:
          "Daily macro targets, food log, supplement schedule and today's training in one DP dashboard.",
      },
      { property: "og:title", content: "Your dashboard — DP" },
      { property: "og:description", content: "Targets, macros, supplements and today's session." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { ready, allowed } = useDPGate();
  const { state, update, toggleSupplement, setOnboarding, grantHealthConsent } = useDP();
  const [assessmentOpen, setAssessmentOpen] = React.useState(false);
  const [badgesOpen, setBadgesOpen] = React.useState(false);
  const { stats, recordActivity, isRecording } = useStreak();

  const logActiveDay = async () => {
    const result = await recordActivity("workout");
    if (result.unlockedNow.length > 0) {
      for (const id of result.unlockedNow) {
        toast.success(`Badge unlocked — ${badgeById(id)?.title ?? id}`);
      }
    } else {
      toast.success(`Logged. ${result.stats.currentStreak}-day streak.`);
    }
  };

  if (!ready || !allowed) return <LoadingScreen />;

  const c = state.client;
  const today = todayKey();
  const macros = c.macros;
  const todaysFood = c.food.filter((f) => f.date === today);
  const eaten = todaysFood.reduce(
    (a, f) => ({
      kcal: a.kcal + f.kcal,
      protein: a.protein + f.protein,
      carbs: a.carbs + f.carbs,
      fat: a.fat + f.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const plan = buildPlan(c.onboarding);
  const dayName = new Date().toLocaleDateString("en-US", { weekday: "short" });
  const session = plan.find((s) => s.day === dayName) ?? plan[0];
  const flags = medicalFlags(c.onboarding);

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="dp-kicker flex items-center gap-2">
            DP Dashboard
            <span
              className="inline-block h-1.5 w-1.5 rounded-full bg-foreground motion-safe:animate-pulse"
              aria-hidden="true"
            />
            <span className="sr-only">Updates automatically as you log</span>
          </p>
          <h1 className="dp-display text-3xl font-black uppercase tracking-tight">
            {state.user?.name?.split(" ")[0] ?? "Athlete"}, today counts.
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{labelFor(c.onboarding?.goal)}</Badge>
          <Badge variant="outline">{c.onboarding?.sport}</Badge>
          <Badge variant="outline">
            {isTrial(c.payment)
              ? `Trial · ${trialDaysLeft(c.payment)} day${trialDaysLeft(c.payment) === 1 ? "" : "s"} left`
              : c.payment?.status === "paid"
                ? "Member"
                : "Free tier"}
          </Badge>
        </div>
      </div>

      {/* HERO — the one dominant call to action: today's session */}
      <section className="mt-6 border border-border bg-card">
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="dp-kicker flex items-center gap-2">
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full bg-foreground motion-safe:animate-pulse"
                  aria-hidden="true"
                />
                Do this first
              </p>
              <h2 className="dp-display mt-2 text-2xl font-black uppercase tracking-tight sm:text-3xl">
                {session?.title}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {session?.focus} · {session?.minutes} min · {session?.exercises.length} exercises
              </p>
            </div>
            <Button size="lg" asChild className="font-black uppercase tracking-wide">
              <Link to="/workouts">
                <Dumbbell className="mr-2 h-4 w-4" /> Start today&rsquo;s workout
              </Link>
            </Button>
          </div>
          <ul className="mt-5 grid gap-x-8 sm:grid-cols-2">
            {session?.exercises.slice(0, 6).map((ex) => (
              <li
                key={ex.name}
                className="flex items-start justify-between gap-3 border-b border-border py-2 text-sm"
              >
                <span className="text-foreground">{ex.name}</span>
                <span className="shrink-0 text-muted-foreground">
                  {ex.sets} × {ex.reps}
                </span>
              </li>
            ))}
          </ul>
          {flags.length > 0 && (
            <div className="mt-4 border border-border bg-surface/50 p-3">
              <p className="dp-kicker">Medical adaptations active</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {flags.map((f) => (
                  <Badge key={f} variant="secondary" className="font-normal">
                    {f}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Quick actions — every one-tap action directly under the workout */}
      <section aria-label="Quick actions" className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Button
          variant="outline"
          onClick={() => void logActiveDay()}
          disabled={isRecording}
          className="h-auto min-h-14 flex-col items-start gap-0.5 px-4 py-3"
        >
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Streak
          </span>
          <span className="text-sm font-bold">{isRecording ? "Saving…" : "Mark today active"}</span>
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-auto min-h-14 flex-col items-start gap-0.5 px-4 py-3"
        >
          <Link to="/nutrition">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Nutrition
            </span>
            <span className="text-sm font-bold">Log food</span>
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-auto min-h-14 flex-col items-start gap-0.5 px-4 py-3"
        >
          <Link to="/checkins">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Weekly
            </span>
            <span className="text-sm font-bold">Check-in</span>
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          disabled={!c.dmEnabled}
          className="h-auto min-h-14 flex-col items-start gap-0.5 px-4 py-3"
        >
          <Link to="/messages">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Coach
            </span>
            <span className="text-sm font-bold">Message ({c.messages.length})</span>
          </Link>
        </Button>
      </section>

      {/* Daily focus — motivation sits under the actions */}
      <div className="mt-6">
        <DailyMotivationCard />
        <CoachAssignedCard />
      </div>

      {/* Progress — streak and badges, full width */}
      <section className="mt-6">
        <StreakCounter stats={stats} onOpenBadges={() => setBadgesOpen(true)} />
      </section>
      <BadgesModal open={badgesOpen} onOpenChange={setBadgesOpen} stats={stats} />

      <section id="assessment" className="mt-6 border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="dp-kicker">Phase 1 · Assessment</p>
            <h2 className="dp-display mt-1 text-lg font-black uppercase tracking-tight">
              {c.onboarding ? "Your assessment" : "Complete your assessment"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Goal and sport, physical metrics, sleep and activity, body type, then medical
              screening.
            </p>
          </div>
          {c.onboarding && (
            <Button size="sm" variant="outline" onClick={() => setAssessmentOpen((v) => !v)}>
              {assessmentOpen ? "Close" : "Update assessment"}
            </Button>
          )}
        </div>
        {(assessmentOpen || !c.onboarding) && (
          <div className="mt-6">
            <AssessmentWizard
              submitLabel="Save assessment"
              onComplete={(data) => {
                grantHealthConsent();
                setOnboarding(data);
                setAssessmentOpen(false);
                toast.success("Assessment saved to your DP profile.");
              }}
            />
          </div>
        )}
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="dp-kicker">Daily targets</p>
            {macros?.overriddenByCoach && <Badge>Coach override</Badge>}
          </div>
          {!macros ? (
            <EmptyState
              title="No targets yet"
              body="Finish onboarding and DP will calculate your macros."
            />
          ) : (
            <div className="mt-4 space-y-4">
              <MacroBar label="Calories" unit="kcal" value={eaten.kcal} target={macros.kcal} />
              <div className="grid gap-4 sm:grid-cols-3">
                <MacroBar label="Protein" unit="g" value={eaten.protein} target={macros.protein} />
                <MacroBar label="Carbs" unit="g" value={eaten.carbs} target={macros.carbs} />
                <MacroBar label="Fat" unit="g" value={eaten.fat} target={macros.fat} />
              </div>
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link to="/nutrition">
                <Apple className="mr-1 h-4 w-4" /> Log food
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to="/checkins">
                <CalendarCheck className="mr-1 h-4 w-4" /> Weekly check-in
              </Link>
            </Button>
          </div>
        </div>

        <div className="border border-border bg-card p-5">
          <p className="dp-kicker">Supplement schedule</p>
          {c.supplements.length === 0 ? (
            <EmptyState
              title="No supplements scheduled"
              body="Your coach hasn't added a supplement schedule yet."
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    update((cs) => ({
                      ...cs,
                      supplements: DEFAULT_SUPPLEMENTS.map((s) => ({ ...s })),
                    }))
                  }
                >
                  Load DP starter stack
                </Button>
              }
            />
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {c.supplements.map((s) => {
                const taken = s.takenDates.includes(today);
                return (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-start gap-3">
                      <Pill className="mt-0.5 h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium text-foreground">{s.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.dose} · {s.time}
                        </p>
                      </div>
                    </div>
                    <Switch
                      checked={taken}
                      onCheckedChange={() => toggleSupplement(s.id, today)}
                      aria-label={`Mark ${s.name} taken`}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="border border-border bg-card p-5">
          <p className="dp-kicker">Coach messaging</p>
          <div className="mt-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Direct messages with your coach</p>
              <p className="text-xs text-muted-foreground">
                {c.dmEnabled ? "On — your coach can reach you any time." : "Off — check-ins only."}
              </p>
            </div>
            <Switch
              checked={c.dmEnabled}
              onCheckedChange={(v) => update((cs) => ({ ...cs, dmEnabled: v }))}
              aria-label="Toggle coach direct messages"
            />
          </div>
          <Button asChild variant="outline" size="sm" className="mt-4" disabled={!c.dmEnabled}>
            <Link to="/messages">
              <MessageSquare className="mr-1 h-4 w-4" /> Open messages ({c.messages.length})
            </Link>
          </Button>
        </div>

        <div className="border border-border bg-card p-5">
          <p className="dp-kicker">Latest check-in</p>
          {c.checkins.length === 0 ? (
            <EmptyState
              title="No check-ins yet"
              body="Your first weekly check-in sets the baseline. Weight, photos and three honest ratings."
              action={
                <Button asChild size="sm">
                  <Link to="/checkins">Start check-in</Link>
                </Button>
              }
            />
          ) : (
            <div className="mt-3 space-y-3">
              <div className="flex items-baseline gap-2">
                <Activity className="h-4 w-4 text-muted-foreground" />
                <span className="dp-display text-2xl font-black">
                  {formatWeight(c.checkins[0]?.weight ?? 0)}
                </span>
                <span className="text-xs text-muted-foreground">on {c.checkins[0]?.date}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {(["energy", "hunger", "recovery"] as const).map((k) => (
                  <div key={k} className="border border-border p-2">
                    <p className="dp-kicker">{k}</p>
                    <p className="dp-display text-lg font-black">
                      {ratingLabel(c.checkins[0]?.[k] ?? 0)}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{c.checkins[0]?.notes}</p>
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}

function labelFor(goal?: string) {
  return (
    {
      "fat-loss": "Fat loss",
      "muscle-gain": "Muscle gain",
      performance: "Performance",
      recomposition: "Recomposition",
      health: "General health",
    }[goal ?? ""] ?? "Goal set"
  );
}

function MacroBar({
  label,
  unit,
  value,
  target,
}: {
  label: string;
  unit: string;
  value: number;
  target: number;
}) {
  const pct = Math.min(100, Math.round((value / Math.max(1, target)) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="dp-kicker">{label}</span>
        <span className="text-sm text-foreground">
          {Math.round(value)} / {target} {unit}
        </span>
      </div>
      <Progress value={pct} className="mt-2 h-2" />
    </div>
  );
}
