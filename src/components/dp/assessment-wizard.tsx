import * as React from "react";
import {
  Choice,
  ChoiceRow,
  MAIN_BUTTON,
  PLAIN_TEXTAREA,
  PlainField,
  Stepper,
  StepTop,
  Tick,
} from "@/components/dp/plain";
import { ALLERGENS } from "@/lib/allergies";
import type { Onboarding } from "@/lib/dp-types";
import { firstIssue, onboardingInputSchema } from "@/lib/dp-validation";
import { GOALS, goalFrom, SPORTS, TRAINING_DAYS } from "@/lib/join-choice";
import { feetToCm, lbToKg } from "@/lib/units";

/* Values are what the workout builder and the coach's page read. Labels are what people see. */
const EXPERIENCE = [
  { value: "Beginner", label: "New to it" },
  { value: "Intermediate", label: "1 to 3 years" },
  { value: "Advanced", label: "Over 3 years" },
  { value: "Returning", label: "Coming back" },
];

/** Bodies burn differently, so the calorie formula asks. */
const SEX = [
  { value: "Male", label: "Male" },
  { value: "Female", label: "Female" },
  { value: "Not said", label: "Skip" },
];

const ACTIVITY = [
  { value: "sedentary", label: "Sitting" },
  { value: "light", label: "Light" },
  { value: "moderate", label: "Medium" },
  { value: "high", label: "Active" },
  { value: "athlete", label: "Athlete" },
];

const BODY_TYPES = [
  { id: "ectomorph", label: "Slim", shoulders: 32, waist: 18 },
  { id: "athletic-lean", label: "Lean", shoulders: 38, waist: 22 },
  { id: "mesomorph", label: "Athletic", shoulders: 46, waist: 24 },
  { id: "muscular", label: "Muscular", shoulders: 56, waist: 30 },
  { id: "endomorph", label: "Soft", shoulders: 46, waist: 40 },
  { id: "higher-bf", label: "Heavy", shoulders: 56, waist: 56 },
];

const LOCATION = [
  { value: "Full gym", label: "Gym" },
  { value: "Home gym", label: "Home, with weights" },
  { value: "Bodyweight only", label: "No equipment" },
  { value: "Gym + field", label: "Gym and field" },
];

const SESSION_LENGTH = [
  { value: "30 min", label: "30" },
  { value: "45 min", label: "45" },
  { value: "60 min", label: "60" },
  { value: "90+ min", label: "90+" },
];

const DIET = [
  { value: "No restrictions", label: "Everything" },
  { value: "Vegetarian", label: "Vegetarian" },
  { value: "Vegan", label: "Vegan" },
  { value: "Halal", label: "Halal" },
  { value: "Low carb", label: "Low carb" },
];

const MEALS = [
  { value: "2 meals", label: "2" },
  { value: "3 meals", label: "3" },
  { value: "4 meals", label: "4" },
  { value: "5+ meals", label: "5+" },
];

/** Stored in liters, shown in cups. */
const WATER = [
  { value: "Under 1L", label: "0 to 4" },
  { value: "1-2L", label: "4 to 8" },
  { value: "2-3L", label: "8 to 12" },
  { value: "3L+", label: "12+" },
];

const SLEEP = [
  { value: 5, label: "5 or less" },
  { value: 6, label: "6" },
  { value: 7, label: "7" },
  { value: 8, label: "8+" },
];

const STRESS = [
  { value: "Low", label: "Low" },
  { value: "Moderate", label: "Medium" },
  { value: "High", label: "High" },
  { value: "Very high", label: "Very high" },
];

const SMOKING = [
  { value: "Never", label: "Never" },
  { value: "Occasionally", label: "Sometimes" },
  { value: "Regularly", label: "Every day" },
  { value: "Quit", label: "I quit" },
];

const JOINTS = ["Knee", "Shoulder", "Hip", "Ankle", "Wrist", "Elbow", "Lower back", "Neck"];

/** Each opens one short box, so the coach gets the detail and not just a yes. */
const CONDITIONS = [
  { key: "asthma", label: "Asthma", ask: "Your asthma: what sets it off?" },
  { key: "fractures", label: "Broken bone", ask: "Which bone, and when?" },
  { key: "medication", label: "Medication", ask: "What do you take?" },
] as const;

type ConditionKey = (typeof CONDITIONS)[number]["key"];

type Answers = {
  focus: string;
  days: number | null;
  sex: string;
  age: string;
  feet: string;
  inches: string;
  weight: string;
  bodyType: string;
  experience: string;
  activity: string;
  location: string;
  sessionLength: string;
  diet: string;
  allergies: string[];
  /** Allergies that are not on a button. */
  otherAllergies: string;
  meals: string;
  noAllergies: boolean;
  water: string;
  sleep: number | null;
  stress: string;
  smoking: string;
  nothingHurts: boolean;
  joints: string[];
  /** Missing means no. Text is optional. */
  conditions: Partial<Record<ConditionKey, string>>;
  note: string;
  consent: boolean;
};

const EMPTY: Answers = {
  focus: "",
  days: null,
  sex: "",
  age: "",
  feet: "",
  inches: "",
  weight: "",
  bodyType: "",
  experience: "",
  activity: "",
  location: "",
  sessionLength: "",
  diet: "",
  allergies: [],
  otherAllergies: "",
  meals: "",
  noAllergies: false,
  water: "",
  sleep: null,
  stress: "",
  smoking: "",
  nothingHurts: false,
  joints: [],
  conditions: {},
  note: "",
  consent: false,
};

type Screen = {
  title: string;
  done: boolean;
  /** Said under the button when an answer cannot be used. */
  problem?: string | false;
  node: React.ReactNode;
};

/** The health and training questions, a few taps per screen. */
export function AssessmentWizard({
  submitLabel = "Done",
  known,
  step: stepFromPage,
  onStep,
  onComplete,
}: {
  submitLabel?: string;
  /** Answers from the joining pages. Those questions are not asked again. */
  known?: { goal: string; sport: string; days: string } | undefined;
  /** Pages that keep the step in their address pass both, so the phone's back button works. */
  step?: number;
  onStep?: (step: number) => void;
  onComplete: (data: Onboarding) => void;
}) {
  const [a, setAnswers] = React.useState(EMPTY);
  const [ownStep, setOwnStep] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  const set = (change: Partial<Answers>) => {
    setAnswers((now) => ({ ...now, ...change }));
    setError(null);
  };
  const pick =
    <K extends keyof Answers>(key: K) =>
    (value: Answers[K]) =>
      set({ [key]: value } as Partial<Answers>);

  const age = Number(a.age);
  const heightCm = feetToCm(Number(a.feet), Number(a.inches));
  const weightKg = lbToKg(Number(a.weight));
  const ageOk = Number.isInteger(age) && age >= 18 && age <= 100;
  const heightOk =
    Number(a.feet) >= 3 && Number(a.inches) < 12 && heightCm >= 100 && heightCm < 250;
  const weightOk = weightKg >= 30 && weightKg <= 400;
  const somethingHurts =
    a.joints.length > 0 || Object.keys(a.conditions).length > 0 || a.note.trim().length > 0;

  const toggleCondition = (key: ConditionKey) => {
    const conditions = { ...a.conditions };
    if (key in conditions) delete conditions[key];
    else conditions[key] = "";
    set({ conditions, nothingHurts: false });
  };

  const screens: Screen[] = [
    ...(known
      ? []
      : [
          {
            title: "What are you training for?",
            done: !!a.focus && !!a.days,
            node: (
              <>
                <ChoiceRow label="Sport" options={SPORTS} value={a.focus} onPick={pick("focus")} />
                <ChoiceRow
                  label="Or a goal"
                  options={GOALS.map((g) => g.label)}
                  value={a.focus}
                  onPick={pick("focus")}
                />
                <ChoiceRow
                  label="Days a week"
                  options={TRAINING_DAYS}
                  value={a.days}
                  onPick={pick("days")}
                />
              </>
            ),
          },
        ]),
    {
      title: "About you",
      done: !!a.sex && ageOk && heightOk && weightOk,
      problem:
        a.age.length > 1 && !ageOk
          ? age < 18
            ? "You need to be 18 or older."
            : "Check your age."
          : a.feet && a.inches && !heightOk
            ? "Check your height."
            : a.weight.length > 2 && !weightOk && "Check your weight.",
      node: (
        <>
          <ChoiceRow
            label="Sex, for your calories"
            options={SEX}
            value={a.sex}
            onPick={pick("sex")}
          />
          <PlainField
            id="age"
            label="Age"
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            value={a.age}
            onChange={(e) => set({ age: digits(e.target.value) })}
          />
          <div className="grid grid-cols-2 gap-3">
            <PlainField
              id="feet"
              label="Height, feet"
              inputMode="numeric"
              autoComplete="off"
              maxLength={1}
              value={a.feet}
              onChange={(e) => set({ feet: digits(e.target.value) })}
            />
            <PlainField
              id="inches"
              label="Inches"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
              value={a.inches}
              onChange={(e) => set({ inches: digits(e.target.value) })}
            />
          </div>
          <Stepper
            id="weight"
            label="Weight"
            unit="lb"
            value={a.weight}
            onChange={pick("weight")}
            start={160}
          />
        </>
      ),
    },
    {
      title: "Closest to you today",
      done: !!a.bodyType,
      node: (
        <div className="grid grid-cols-3 gap-2">
          {BODY_TYPES.map((b) => (
            <Choice
              key={b.id}
              active={a.bodyType === b.id}
              onClick={() => set({ bodyType: b.id })}
              className="flex h-auto flex-col items-center gap-2 px-1 py-4"
            >
              <BodyShape shoulders={b.shoulders} waist={b.waist} />
              {b.label}
            </Choice>
          ))}
        </div>
      ),
    },
    {
      title: "Your training",
      done: !!a.experience && !!a.activity,
      node: (
        <>
          <ChoiceRow
            label="Experience"
            columns={2}
            options={EXPERIENCE}
            value={a.experience}
            onPick={pick("experience")}
          />
          <ChoiceRow
            label="A normal day"
            options={ACTIVITY}
            value={a.activity}
            onPick={pick("activity")}
          />
        </>
      ),
    },
    {
      title: "Where and how long?",
      done: !!a.location && !!a.sessionLength,
      node: (
        <>
          <ChoiceRow
            label="Where"
            columns={2}
            options={LOCATION}
            value={a.location}
            onPick={pick("location")}
          />
          <ChoiceRow
            label="Minutes"
            columns={4}
            options={SESSION_LENGTH}
            value={a.sessionLength}
            onPick={pick("sessionLength")}
          />
        </>
      ),
    },
    {
      title: "Food",
      done: !!a.diet && !!a.meals && !!a.water,
      node: (
        <>
          <ChoiceRow label="You eat" options={DIET} value={a.diet} onPick={pick("diet")} />
          <ChoiceRow
            label="Meals a day"
            columns={4}
            options={MEALS}
            value={a.meals}
            onPick={pick("meals")}
          />
          <ChoiceRow
            label="Cups of water a day"
            columns={4}
            options={WATER}
            value={a.water}
            onPick={pick("water")}
          />
        </>
      ),
    },
    {
      title: "Any food allergies?",
      done: a.noAllergies || a.allergies.length > 0 || !!a.otherAllergies.trim(),
      node: (
        <>
          <div className="grid grid-cols-3 gap-2">
            {ALLERGENS.map((allergen) => (
              <Choice
                key={allergen}
                active={a.allergies.includes(allergen)}
                className="px-1 text-[0.95rem]"
                onClick={() =>
                  set({
                    noAllergies: false,
                    allergies: a.allergies.includes(allergen)
                      ? a.allergies.filter((other) => other !== allergen)
                      : [...a.allergies, allergen],
                  })
                }
              >
                {allergen}
              </Choice>
            ))}
          </div>
          <Choice
            active={a.noAllergies}
            className="w-full"
            onClick={() => set({ noAllergies: !a.noAllergies, allergies: [], otherAllergies: "" })}
          >
            None
          </Choice>
          <PlainField
            id="allergies"
            label="Something else"
            maxLength={200}
            autoComplete="off"
            value={a.otherAllergies}
            onChange={(e) => set({ otherAllergies: e.target.value, noAllergies: false })}
          />
        </>
      ),
    },
    {
      title: "Your life",
      done: a.sleep !== null && !!a.stress && !!a.smoking,
      node: (
        <>
          <ChoiceRow
            label="Hours of sleep"
            columns={4}
            options={SLEEP}
            value={a.sleep}
            onPick={pick("sleep")}
          />
          <ChoiceRow
            label="Stress"
            columns={2}
            options={STRESS}
            value={a.stress}
            onPick={pick("stress")}
          />
          <ChoiceRow
            label="Smoke or vape"
            columns={2}
            options={SMOKING}
            value={a.smoking}
            onPick={pick("smoking")}
          />
        </>
      ),
    },
    {
      title: "Anything hurt?",
      done: (a.nothingHurts || somethingHurts) && a.consent,
      node: (
        <>
          <div className="grid grid-cols-3 gap-2">
            {JOINTS.map((joint) => (
              <Choice
                key={joint}
                active={a.joints.includes(joint)}
                className="px-1 text-[0.95rem]"
                onClick={() =>
                  set({
                    nothingHurts: false,
                    joints: a.joints.includes(joint)
                      ? a.joints.filter((j) => j !== joint)
                      : [...a.joints, joint],
                  })
                }
              >
                {joint}
              </Choice>
            ))}
            {CONDITIONS.map((c) => (
              <Choice
                key={c.key}
                active={c.key in a.conditions}
                className="px-1 text-[0.95rem]"
                onClick={() => toggleCondition(c.key)}
              >
                {c.label}
              </Choice>
            ))}
            <Choice
              active={a.nothingHurts}
              className="px-1 text-[0.95rem]"
              onClick={() =>
                set({ nothingHurts: !a.nothingHurts, joints: [], conditions: {}, note: "" })
              }
            >
              Nothing
            </Choice>
          </div>
          {CONDITIONS.filter((c) => c.key in a.conditions).map((c) => (
            <PlainField
              key={c.key}
              id={c.key}
              label={c.ask}
              maxLength={300}
              autoComplete="off"
              value={a.conditions[c.key] ?? ""}
              onChange={(e) => set({ conditions: { ...a.conditions, [c.key]: e.target.value } })}
            />
          ))}
          <textarea
            rows={2}
            maxLength={1000}
            aria-label="Tell your coach more"
            placeholder="Tell your coach more"
            className={PLAIN_TEXTAREA}
            value={a.note}
            onChange={(e) => set({ note: e.target.value, nothingHurts: false })}
          />
          <Tick checked={a.consent} onChange={pick("consent")}>
            <span className="text-sm">
              Save my health answers to build my plan. My coach can read them if my plan includes
              coaching. I can delete them any time.
            </span>
          </Tick>
        </>
      ),
    },
  ];

  // An address can point past questions that still need an answer (after a reload).
  const firstOpen = screens.findIndex((s) => !s.done);
  const last = screens.length - 1;
  const step = Math.min(stepFromPage ?? ownStep, firstOpen === -1 ? last : firstOpen);
  const goTo = onStep ?? setOwnStep;
  const current = screens[step]!;

  const lastStep = React.useRef(step);
  React.useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    headingRef.current?.focus();
  }, [step]);

  const submit = () => {
    const choice = known ?? { ...goalFrom(a.focus), days: `${a.days} days` };
    const condition = (key: ConditionKey) =>
      key in a.conditions ? a.conditions[key]?.trim() || "Yes" : "";
    const allergies = [...a.allergies, a.otherAllergies.replace(/\s+/g, " ").trim()].filter(
      Boolean,
    );
    // The workout builder reads this line, so the wording has to stay the same.
    const profileNotes = [
      `Sex: ${a.sex}`,
      `Experience: ${a.experience}`,
      `Training days: ${choice.days}`,
      `Session length: ${a.sessionLength}`,
      `Training setup: ${a.location}`,
      `Diet style: ${a.diet}`,
      `Meals per day: ${a.meals}`,
      `Water: ${a.water}`,
      `Stress: ${a.stress}`,
      `Nicotine: ${a.smoking}`,
    ].join(" · ");
    const parsed = onboardingInputSchema.safeParse({
      goal: choice.goal,
      sport: choice.sport,
      age,
      weight: weightKg,
      height: heightCm,
      activityLevel: a.activity,
      sleepHours: a.sleep,
      bodyType: a.bodyType,
      injuries: a.note,
      jointIssues: a.joints,
      fractures: condition("fractures"),
      asthma: condition("asthma"),
      medication: condition("medication"),
      otherConditions:
        allergies.length > 0 ? `${profileNotes}\nAllergies: ${allergies.join(", ")}` : profileNotes,
    });
    if (!parsed.success) {
      setError(firstIssue(parsed.error, "Check your answers."));
      return;
    }
    onComplete({ ...parsed.data, completedAt: new Date().toISOString() });
  };

  return (
    <div className="flex flex-1 flex-col">
      <StepTop
        step={step + 1}
        steps={screens.length}
        onBack={step > 0 ? () => goTo(step - 1) : undefined}
      />
      <form
        className="flex flex-1 flex-col pt-6 lg:justify-center"
        onSubmit={(e) => {
          e.preventDefault();
          if (!current.done) return;
          if (step === last) submit();
          else goTo(step + 1);
        }}
      >
        <h2 ref={headingRef} tabIndex={-1} className="dp-wide text-3xl outline-none xl:text-4xl">
          {current.title}
        </h2>
        <div className="mt-6 space-y-6">{current.node}</div>
        <div className="mt-auto pt-8 lg:mt-0">
          <p role="alert" className="mb-3 text-center font-semibold empty:hidden">
            {current.problem || error}
          </p>
          <button type="submit" className={MAIN_BUTTON} disabled={!current.done}>
            {step === last ? submitLabel : "Next"}
          </button>
        </div>
      </form>
    </div>
  );
}

const digits = (value: string) => value.replace(/\D/g, "");

/** Shoulders and waist change with the body type. The rest stays the same. */
function BodyShape({ shoulders, waist }: { shoulders: number; waist: number }) {
  const left = 40 - shoulders / 2;
  const right = 40 + shoulders / 2;
  const hip = Math.max(waist, 20) / 2;
  const leg = hip * 0.8;
  return (
    <svg viewBox="0 0 80 112" className="h-20 w-14" aria-hidden fill="currentColor">
      <circle cx="40" cy="11" r="9" />
      <path
        d={`M${left + 7} 24 H${right - 7} Q${right} 24 ${right} 32 V60 a3.5 3.5 0 0 1 -7 0 V38 Q${40 + waist / 2} 50 ${40 + hip} 66 L${41 + leg} 109 H41.5 V74 h-3 V109 H${39 - leg} L${40 - hip} 66 Q${40 - waist / 2} 50 ${left + 7} 38 V60 a3.5 3.5 0 0 1 -7 0 V32 Q${left} 24 ${left + 7} 24 z`}
      />
    </svg>
  );
}
