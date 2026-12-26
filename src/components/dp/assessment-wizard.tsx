import * as React from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { HEALTH_CONSENT_VERSION } from "@/lib/dp-types";
import type { Onboarding } from "@/lib/dp-types";
import { firstIssue, onboardingInputSchema } from "@/lib/dp-validation";
import { cn } from "@/lib/utils";

const GOALS = [
  { id: "fat-loss", label: "Fat loss", body: "Drop body fat, keep strength." },
  { id: "muscle-gain", label: "Muscle gain", body: "Add size and strength." },
  { id: "performance", label: "Performance", body: "Faster, stronger for sport." },
  { id: "recomposition", label: "Recomposition", body: "Leaner at the same weight." },
  { id: "health", label: "General health", body: "Feel better, move better." },
];

const ACTIVITY = [
  { id: "sedentary", label: "Sedentary", body: "Desk job, little movement" },
  { id: "light", label: "Light", body: "1-2 sessions / week" },
  { id: "moderate", label: "Moderate", body: "3-4 sessions / week" },
  { id: "high", label: "High", body: "5-6 sessions / week" },
  { id: "athlete", label: "Athlete", body: "Twice daily / competitive" },
];

const BODY_TYPES = [
  { id: "ectomorph", label: "Ectomorph", desc: "Lean, narrow frame", w: 26 },
  { id: "mesomorph", label: "Mesomorph", desc: "Athletic, broad shoulders", w: 40 },
  { id: "endomorph", label: "Endomorph", desc: "Softer, wider midsection", w: 52 },
  { id: "athletic-lean", label: "Athletic lean", desc: "Defined, low body fat", w: 34 },
  { id: "muscular", label: "Muscular", desc: "Dense, high muscle mass", w: 46 },
  { id: "higher-bf", label: "Higher body fat", desc: "Building from scratch", w: 60 },
];

const JOINTS = ["Knee", "Shoulder", "Hip", "Ankle", "Wrist", "Elbow", "Lower back", "Neck"];

const EXPERIENCE = [
  { id: "Beginner", label: "Beginner", body: "Under a year of consistent training." },
  { id: "Intermediate", label: "Intermediate", body: "1-3 years, know the basics." },
  { id: "Advanced", label: "Advanced", body: "3+ years, structured programmes." },
  { id: "Returning", label: "Returning", body: "Trained before, coming back." },
];

const DAYS = [
  { id: "2 days", label: "2 days", body: "Minimum effective dose." },
  { id: "3 days", label: "3 days", body: "Full-body or upper/lower." },
  { id: "4 days", label: "4 days", body: "Balanced split." },
  { id: "5 days", label: "5 days", body: "High frequency." },
  { id: "6+ days", label: "6+ days", body: "Athlete volume." },
];

const SESSION_LENGTH = [
  { id: "30 min", label: "30 min", body: "Short and dense." },
  { id: "45 min", label: "45 min", body: "Efficient sessions." },
  { id: "60 min", label: "60 min", body: "Standard session." },
  { id: "90+ min", label: "90+ min", body: "Full warm-up and accessories." },
];

const LOCATION = [
  { id: "Full gym", label: "Full gym", body: "Racks, machines, free weights." },
  { id: "Home gym", label: "Home gym", body: "Dumbbells, bands, bench." },
  { id: "Bodyweight only", label: "Bodyweight only", body: "No equipment needed." },
  { id: "Gym + field", label: "Gym + field", body: "Weights plus pitch or track." },
];

const DIET = [
  { id: "No restrictions", label: "No restrictions", body: "Eat everything." },
  { id: "Vegetarian", label: "Vegetarian", body: "No meat or fish." },
  { id: "Vegan", label: "Vegan", body: "Fully plant-based." },
  { id: "Halal", label: "Halal", body: "Halal sources only." },
  { id: "Low carb", label: "Low carb", body: "Carb-conscious approach." },
  { id: "Allergies", label: "Allergies", body: "Note them in the last step." },
];

const MEALS = [
  { id: "2 meals", label: "2 meals", body: "Compressed eating window." },
  { id: "3 meals", label: "3 meals", body: "Classic structure." },
  { id: "4 meals", label: "4 meals", body: "Three plus a snack." },
  { id: "5+ meals", label: "5+ meals", body: "Frequent smaller feeds." },
];

const WATER = [
  { id: "Under 1L", label: "Under 1L", body: "Well below target." },
  { id: "1-2L", label: "1-2L", body: "Getting there." },
  { id: "2-3L", label: "2-3L", body: "Solid baseline." },
  { id: "3L+", label: "3L+", body: "Well hydrated." },
];

const STRESS = [
  { id: "Low", label: "Low", body: "Calm most weeks." },
  { id: "Moderate", label: "Moderate", body: "Busy but managed." },
  { id: "High", label: "High", body: "Work or study pressure." },
  { id: "Very high", label: "Very high", body: "Constantly stretched." },
];

const SMOKING = [
  { id: "Never", label: "Never", body: "No nicotine." },
  { id: "Occasionally", label: "Occasionally", body: "Socially only." },
  { id: "Regularly", label: "Regularly", body: "Daily habit." },
  { id: "Quit", label: "Quit", body: "Stopped, staying off it." },
];

const SECTIONS = ["Goal", "Body", "Training", "Nutrition", "Lifestyle", "Medical"] as const;
export const ASSESSMENT_STEPS = SECTIONS as unknown as string[];
export const ASSESSMENT_QUESTION_COUNT = 20;

export function AssessmentWizard({
  submitLabel = "Save & continue",
  known,
  onComplete,
}: {
  submitLabel?: string;
  /** Answers from the joining pages. Those questions are not asked again. */
  known?: { goal: string; sport: string; days: string } | undefined;
  onComplete: (data: Onboarding) => void;
}) {
  const [step, setStep] = React.useState(0);
  const [goal, setGoal] = React.useState(known?.goal ?? "fat-loss");
  const [sport, setSport] = React.useState(known?.sport ?? "");
  const [experience, setExperience] = React.useState("Intermediate");
  const [age, setAge] = React.useState("28");
  const [weight, setWeight] = React.useState("80");
  const [height, setHeight] = React.useState("178");
  const [activityLevel, setActivity] = React.useState("moderate");
  const [sleepHours, setSleep] = React.useState([7]);
  const [bodyType, setBodyType] = React.useState("mesomorph");
  const [days, setDays] = React.useState(known?.days ?? "4 days");
  const [sessionLength, setSessionLength] = React.useState("60 min");
  const [location, setLocation] = React.useState("Full gym");
  const [diet, setDiet] = React.useState("No restrictions");
  const [meals, setMeals] = React.useState("3 meals");
  const [water, setWater] = React.useState("2-3L");
  const [stress, setStress] = React.useState("Moderate");
  const [smoking, setSmoking] = React.useState("Never");
  const [injuries, setInjuries] = React.useState("");
  const [jointIssues, setJoints] = React.useState<string[]>([]);
  const [fractures, setFractures] = React.useState("");
  const [asthma, setAsthma] = React.useState("");
  const [medication, setMedication] = React.useState("");
  const [otherConditions, setOther] = React.useState("");
  const [healthConsent, setHealthConsent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const ageValid = Number(age) >= 18 && Number(age) < 100;
  const heightValid = Number(height) > 100 && Number(height) < 250;
  const weightValid = Number(weight) > 25 && Number(weight) < 300;

  const submit = () => {
    if (!healthConsent) {
      setError("Tick the health-data consent box — DP stores nothing until you do.");
      return;
    }
    const profileNotes = [
      `Experience: ${experience}`,
      `Training days: ${days}`,
      `Session length: ${sessionLength}`,
      `Training setup: ${location}`,
      `Diet style: ${diet}`,
      `Meals per day: ${meals}`,
      `Water: ${water}`,
      `Stress: ${stress}`,
      `Nicotine: ${smoking}`,
    ].join(" · ");

    const parsed = onboardingInputSchema.safeParse({
      goal,
      sport: sport.trim() || "General fitness",
      age: Number(age),
      weight: Number(weight),
      height: Number(height),
      activityLevel,
      sleepHours: sleepHours[0] as number,
      bodyType,
      injuries,
      jointIssues,
      fractures,
      asthma,
      medication,
      otherConditions: [otherConditions.trim(), profileNotes].filter(Boolean).join("\n"),
    });
    if (!parsed.success) {
      setError(firstIssue(parsed.error, "Check your answers — some values are out of range."));
      return;
    }
    setError(null);
    onComplete({ ...parsed.data, completedAt: new Date().toISOString() } as Onboarding);
  };

  type Question = {
    section: (typeof SECTIONS)[number];
    title: string;
    hint?: string;
    node: React.ReactNode;
    canContinue?: boolean;
    /** Already answered on the joining pages. */
    skip?: boolean;
  };

  const grid = (
    items: { id: string; label: string; body: string }[],
    value: string,
    set: (v: string) => void,
  ) => (
    <div className="grid gap-2 sm:grid-cols-2">
      {items.map((i) => (
        <Option
          key={i.id}
          active={value === i.id}
          onClick={() => set(i.id)}
          title={i.label}
          body={i.body}
        />
      ))}
    </div>
  );

  const allQuestions: Question[] = [
    {
      section: "Goal",
      title: "What is your primary fitness goal?",
      node: grid(GOALS, goal, setGoal),
      skip: !!known,
    },
    {
      section: "Goal",
      title: "Sport or discipline",
      hint: "Required — write 'General fitness' if you do not train for a sport.",
      node: (
        <Input
          value={sport}
          onChange={(e) => setSport(e.target.value)}
          placeholder="Football, powerlifting, running…"
        />
      ),
      canContinue: sport.trim().length > 0,
      skip: !!known,
    },
    {
      section: "Goal",
      title: "How much training experience do you have?",
      node: grid(EXPERIENCE, experience, setExperience),
    },
    {
      section: "Body",
      title: "How old are you?",
      hint: "You need to be 18 or older.",
      node: <Input type="number" value={age} onChange={(e) => setAge(e.target.value)} />,
      canContinue: ageValid,
    },
    {
      section: "Body",
      title: "Height (cm)",
      node: <Input type="number" value={height} onChange={(e) => setHeight(e.target.value)} />,
      canContinue: heightValid,
    },
    {
      section: "Body",
      title: "Weight (kg)",
      node: <Input type="number" value={weight} onChange={(e) => setWeight(e.target.value)} />,
      canContinue: weightValid,
    },
    {
      section: "Body",
      title: "Pick the body type closest to you today",
      hint: "Used for the starting point only — the plan updates from your check-ins.",
      node: (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {BODY_TYPES.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBodyType(b.id)}
              className={cn(
                "flex flex-col items-center gap-2 border p-4 text-center transition-colors",
                bodyType === b.id
                  ? "border-foreground bg-surface"
                  : "border-border hover:border-muted-foreground",
              )}
            >
              <BodySilhouette width={b.w} active={bodyType === b.id} />
              <span className="dp-display text-xs font-bold uppercase">{b.label}</span>
              <span className="text-[11px] text-muted-foreground">{b.desc}</span>
            </button>
          ))}
        </div>
      ),
    },
    {
      section: "Training",
      title: "What is your daily activity level?",
      node: grid(ACTIVITY, activityLevel, setActivity),
    },
    {
      section: "Training",
      title: "How many days a week can you train?",
      node: grid(DAYS, days, setDays),
      skip: !!known,
    },
    {
      section: "Training",
      title: "How long can each session be?",
      node: grid(SESSION_LENGTH, sessionLength, setSessionLength),
    },
    {
      section: "Training",
      title: "Where will you train?",
      node: grid(LOCATION, location, setLocation),
    },
    {
      section: "Nutrition",
      title: "Any dietary style or restriction?",
      node: grid(DIET, diet, setDiet),
    },
    {
      section: "Nutrition",
      title: "How many meals a day suit you?",
      node: grid(MEALS, meals, setMeals),
    },
    {
      section: "Nutrition",
      title: "How much water do you drink daily?",
      node: grid(WATER, water, setWater),
    },
    {
      section: "Lifestyle",
      title: `Average sleep: ${sleepHours[0]} hours per night`,
      node: (
        <>
          <Slider min={3} max={11} step={1} value={sleepHours} onValueChange={setSleep} />
          <p className="mt-2 text-xs text-muted-foreground">
            Sleep is a training variable. Under 6 hours and DP adjusts your load and calories.
          </p>
        </>
      ),
    },
    {
      section: "Lifestyle",
      title: "What is your usual stress level?",
      node: grid(STRESS, stress, setStress),
    },
    {
      section: "Lifestyle",
      title: "Do you smoke or vape?",
      node: grid(SMOKING, smoking, setSmoking),
    },
    {
      section: "Medical",
      title: "Past or current injuries",
      node: (
        <ScreenItem
          label="I have an injury history"
          placeholder="e.g. Left hamstring strain 2023, rehabbed"
          value={injuries}
          onChange={setInjuries}
        />
      ),
    },
    {
      section: "Medical",
      title: "Joint issues",
      hint: "Tick anything that gives you pain or restriction.",
      node: (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {JOINTS.map((j) => {
            const on = jointIssues.includes(j);
            return (
              <label
                key={j}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-2 border p-2 text-sm",
                  on ? "border-foreground bg-surface" : "border-border",
                )}
              >
                <Checkbox
                  checked={on}
                  onCheckedChange={(v) =>
                    setJoints((prev) => (v === true ? [...prev, j] : prev.filter((x) => x !== j)))
                  }
                />
                {j}
              </label>
            );
          })}
        </div>
      ),
    },
    {
      section: "Medical",
      title: "Medical screening",
      hint: "Be complete and honest — your coach reviews this before writing a single session.",
      node: (
        <div className="space-y-6">
          <ScreenItem
            label="Fractures"
            placeholder="e.g. Right wrist, 2019"
            value={fractures}
            onChange={setFractures}
          />
          <ScreenItem
            label="Asthma or breathing conditions"
            placeholder="e.g. Exercise-induced, inhaler carried"
            value={asthma}
            onChange={setAsthma}
          />
          <ScreenItem
            label="Active medication"
            placeholder="List anything you take regularly"
            value={medication}
            onChange={setMedication}
          />
          <Field label="Anything else DP should know">
            <Textarea value={otherConditions} onChange={(e) => setOther(e.target.value)} rows={2} />
          </Field>
          <label className="flex cursor-pointer items-start gap-3 border border-border bg-surface/50 p-3">
            <Checkbox
              checked={healthConsent}
              onCheckedChange={(v) => setHealthConsent(v === true)}
              aria-label="Consent to DP storing my health information"
              className="mt-0.5 h-5 w-5"
            />
            <span className="text-sm text-foreground">
              I explicitly consent to DP storing the health information above (
              {HEALTH_CONSENT_VERSION}) so my training and nutrition can be tailored to me, and to
              my DP coach reading it if my plan includes coaching. Nothing is stored until I tick
              this box, and I can export or permanently erase it from Privacy &amp; data at any
              time.
            </span>
          </label>
        </div>
      ),
    },
  ];

  const questions = allQuestions.filter((q) => !q.skip);
  const total = questions.length;
  const current = questions[Math.min(step, total - 1)]!;
  const isLast = step === total - 1;

  return (
    <div>
      <p className="text-sm text-muted-foreground">
        Question {step + 1} of {total} · {current.section}
      </p>
      <Progress value={((step + 1) / total) * 100} className="mt-3 h-1" />
      <div className="mt-2 flex flex-wrap gap-2">
        {SECTIONS.map((s) => {
          const first = questions.findIndex((q) => q.section === s);
          const done = questions.every((q, i) => q.section !== s || i < step);
          return (
            <span
              key={s}
              className={cn(
                "border px-2 py-1 text-[11px] uppercase tracking-wide",
                current.section === s
                  ? "border-foreground bg-surface text-foreground"
                  : done && first < step
                    ? "border-border text-foreground"
                    : "border-border text-muted-foreground",
              )}
            >
              {s}
            </span>
          );
        })}
      </div>

      <div className="mt-6 border border-border bg-card p-5 sm:p-6">
        <Field label={current.title} hint={current.hint}>
          {current.node}
        </Field>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-foreground">
          {error}
        </p>
      )}

      <div className="mt-4 flex items-center justify-between gap-3">
        <Button
          variant="outline"
          className="min-h-11"
          disabled={step === 0}
          onClick={() => setStep((s) => s - 1)}
        >
          Back
        </Button>
        {!isLast ? (
          <Button
            className="min-h-11 font-bold"
            disabled={current.canContinue === false}
            onClick={() => setStep((s) => s + 1)}
          >
            Continue
          </Button>
        ) : (
          <Button className="min-h-11 font-bold" disabled={!healthConsent} onClick={submit}>
            {submitLabel}
          </Button>
        )}
      </div>
    </div>
  );
}

function ScreenItem({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [on, setOn] = React.useState(value.trim().length > 0);
  return (
    <div className="space-y-2">
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <Checkbox
          checked={on}
          className="h-5 w-5"
          onCheckedChange={(v) => {
            const next = v === true;
            setOn(next);
            if (!next) onChange("");
          }}
        />
        <span className="dp-display text-sm font-bold uppercase tracking-wide">{label}</span>
      </label>
      {on && (
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={2}
          aria-label={`${label} details`}
        />
      )}
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label className="dp-display text-sm font-bold uppercase tracking-wide">{label}</Label>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {children}
    </div>
  );
}

function Option({
  active,
  onClick,
  title,
  body,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  body: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "border p-3 text-left transition-colors",
        active ? "border-foreground bg-surface" : "border-border hover:border-muted-foreground",
      )}
    >
      <p className="dp-display text-sm font-bold uppercase">{title}</p>
      <p className="text-xs text-muted-foreground">{body}</p>
    </button>
  );
}

function BodySilhouette({ width, active }: { width: number; active: boolean }) {
  return (
    <svg viewBox="0 0 80 100" className="h-20 w-14" aria-hidden>
      <g
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        opacity={active ? 1 : 0.55}
      >
        <circle cx="40" cy="12" r="8" />
        <path
          d={`M${40 - width / 2} 26 h${width} l-4 30 q-${width / 6} 6 -${width / 6} 14 v26 h-10 v-24 h-${width - 24 > 0 ? width - 24 : 4} v24 h-10 v-26 q0-8 -${width / 6} -14 z`}
        />
      </g>
    </svg>
  );
}
