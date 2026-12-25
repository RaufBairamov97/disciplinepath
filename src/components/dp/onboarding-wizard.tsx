import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  ACTIVITY_LEVELS,
  EQUIPMENT_OPTIONS,
  EXPERIENCE_LEVELS,
  FITNESS_GOALS,
} from "@/lib/program-fit";
import { useOnboardingFlow, type SavedProfile } from "@/lib/use-onboarding-flow";
import { accountIdOf } from "@/lib/account-storage";
import { useDP } from "@/lib/dp-store";
import { cn } from "@/lib/utils";

function Choice({
  active,
  title,
  body,
  onClick,
}: {
  active: boolean;
  title: string;
  body: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "min-h-11 border p-4 text-left transition-colors",
        active ? "border-foreground bg-surface" : "border-border hover:border-muted-foreground",
      )}
    >
      <span className="dp-display block text-sm font-bold uppercase tracking-tight">{title}</span>
      <span className="mt-1 block text-xs text-muted-foreground">{body}</span>
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
  suffix,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  suffix: string;
}) {
  return (
    <div>
      <Label className="dp-kicker text-xs text-muted-foreground">{label}</Label>
      <div className="mt-1 flex items-center gap-2">
        <Input
          type="number"
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <span className="w-10 text-xs text-muted-foreground">{suffix}</span>
      </div>
    </div>
  );
}

/** Step 4 — animated calculation screen before the targets appear. */
function ProgramFitStep({
  saving,
  profile,
  run,
}: {
  saving: boolean;
  profile: SavedProfile | null;
  run: () => void;
}) {
  const lines = [
    "Reading your goal and experience",
    "Matching exercises to your equipment",
    "Calculating resting burn (BMR)",
    "Scaling for activity (TDEE)",
    "Splitting protein, carbs and fats",
  ];
  const [tick, setTick] = React.useState(0);
  const started = React.useRef(false);

  React.useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
  }, [run]);

  React.useEffect(() => {
    if (profile && tick >= lines.length) return;
    const t = setTimeout(() => setTick((n) => Math.min(n + 1, lines.length)), 420);
    return () => clearTimeout(t);
  }, [tick, profile, lines.length]);

  const done = Boolean(profile) && tick >= lines.length && !saving;

  if (!done) {
    return (
      <div className="py-8">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-border border-t-foreground" />
        <p className="dp-display mt-6 text-center text-lg font-black uppercase tracking-tight">
          Building your program fit
        </p>
        <ul className="mx-auto mt-6 max-w-sm space-y-2">
          {lines.map((line, i) => (
            <li
              key={line}
              className={cn(
                "flex items-center gap-3 text-sm transition-opacity duration-300",
                i < tick ? "opacity-100" : "opacity-30",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  i < tick ? "bg-foreground" : "bg-muted-foreground",
                )}
              />
              {line}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div>
      <p className="dp-display text-lg font-black uppercase tracking-tight">Your daily targets</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { k: "Calories", v: `${profile?.targetKcal}` },
          { k: "Protein", v: `${profile?.protein} g` },
          { k: "Carbs", v: `${profile?.carbs} g` },
          { k: "Fats", v: `${profile?.fat} g` },
        ].map((m) => (
          <div key={m.k} className="border border-border bg-surface p-4">
            <p className="dp-kicker text-[11px] text-muted-foreground">{m.k}</p>
            <p className="dp-display mt-1 text-xl font-black">{m.v}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Resting burn {profile?.bmr} kcal · total daily needs {profile?.tdee} kcal. These update with
        every check-in.
      </p>
    </div>
  );
}

type WizardProps = { onFinished?: (profile: SavedProfile) => void };

/** Waits for the account, and starts fresh whenever a different one opens. */
export function OnboardingWizard(props: WizardProps) {
  const { ready, authReady, state } = useDP();
  if (!ready || !authReady) return null;
  const accountId = accountIdOf(state.user);
  return <WizardForm key={accountId ?? "guest"} accountId={accountId} {...props} />;
}

function WizardForm({ accountId, onFinished }: WizardProps & { accountId: string | null }) {
  const flow = useOnboardingFlow(accountId);

  return (
    <section className="border border-border bg-surface/40 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="dp-kicker text-xs text-muted-foreground">
          Step {flow.step + 1} of {flow.steps.length} · {flow.steps[flow.step]?.label}
        </p>
        <p className="text-xs text-muted-foreground">{Math.round(flow.progress)}%</p>
      </div>
      <Progress value={flow.progress} className="mt-2 h-1" />

      <div className="mt-6 space-y-6">
        {flow.step === 0 && (
          <>
            <div>
              <h2 className="dp-display text-lg font-black uppercase tracking-tight">
                What is your main goal?
              </h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {FITNESS_GOALS.map((g) => (
                  <Choice
                    key={g.id}
                    active={flow.draft.goal === g.id}
                    title={g.label}
                    body={g.body}
                    onClick={() => flow.set("goal", g.id)}
                  />
                ))}
              </div>
            </div>
            <div>
              <h2 className="dp-display text-lg font-black uppercase tracking-tight">
                Experience level
              </h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {EXPERIENCE_LEVELS.map((e) => (
                  <Choice
                    key={e.id}
                    active={flow.draft.experienceLevel === e.id}
                    title={e.label}
                    body={e.body}
                    onClick={() => flow.set("experienceLevel", e.id)}
                  />
                ))}
              </div>
            </div>
          </>
        )}

        {flow.step === 1 && (
          <div>
            <h2 className="dp-display text-lg font-black uppercase tracking-tight">
              What can you train with?
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Pick everything you have access to.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {EQUIPMENT_OPTIONS.map((e) => (
                <Choice
                  key={e.id}
                  active={flow.draft.equipment.includes(e.id)}
                  title={e.label}
                  body={e.body}
                  onClick={() => flow.toggleEquipment(e.id)}
                />
              ))}
            </div>
          </div>
        )}

        {flow.step === 2 && (
          <>
            <h2 className="dp-display text-lg font-black uppercase tracking-tight">Your numbers</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Age"
                value={flow.draft.age}
                onChange={(v) => flow.set("age", v)}
                suffix="yrs"
              />
              <Field
                label="Height"
                value={flow.draft.heightCm}
                onChange={(v) => flow.set("heightCm", v)}
                suffix="cm"
              />
              <Field
                label="Current weight"
                value={flow.draft.currentWeightKg}
                onChange={(v) => flow.set("currentWeightKg", v)}
                suffix="kg"
              />
              <Field
                label="Target weight"
                value={flow.draft.targetWeightKg}
                onChange={(v) => flow.set("targetWeightKg", v)}
                suffix="kg"
              />
            </div>
            <div>
              <h3 className="dp-kicker text-xs text-muted-foreground">Activity level</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {ACTIVITY_LEVELS.map((a) => (
                  <Choice
                    key={a.id}
                    active={flow.draft.activityLevel === a.id}
                    title={a.label}
                    body={a.body}
                    onClick={() => flow.set("activityLevel", a.id)}
                  />
                ))}
              </div>
            </div>
          </>
        )}

        {flow.step === 3 && (
          <ProgramFitStep
            saving={flow.saving}
            profile={flow.profile}
            run={async () => {
              const saved = await flow.submit();
              if (saved) onFinished?.(saved);
            }}
          />
        )}
      </div>

      {flow.error && flow.step < 3 && (
        <p
          role="alert"
          className="mt-4 border border-border bg-background p-3 text-sm text-destructive"
        >
          {flow.error}
        </p>
      )}

      <div className="mt-6 flex items-center gap-3">
        {flow.step > 0 && (
          <Button variant="outline" className="min-h-11" onClick={flow.back} disabled={flow.saving}>
            Back
          </Button>
        )}
        {flow.step < 3 && (
          <Button className="min-h-11 flex-1" onClick={flow.next}>
            Next
          </Button>
        )}
      </div>
    </section>
  );
}
