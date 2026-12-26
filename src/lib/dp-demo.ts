import { HEALTH_CONSENT_VERSION, WAIVER_VERSION } from "./dp-types";
import type { CheckIn, ClientState, FoodEntry, SupplementDose } from "./dp-types";

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

export const DEFAULT_SUPPLEMENTS: SupplementDose[] = [
  {
    id: "s1",
    name: "Hydrolyzed Whey Protein (or Whey Isolate)",
    dose: "30 g",
    time: "Post-training",
    takenDates: [],
  },
  { id: "s2", name: "Creatine Monohydrate", dose: "5 g", time: "Morning, daily", takenDates: [] },
  {
    id: "s3",
    name: "Vitamin D3 + K2",
    dose: "1000 IU D3 / 100 mcg K2",
    time: "With breakfast (with fat)",
    takenDates: [],
  },
  {
    id: "s4",
    name: "Magnesium Glycinate",
    dose: "300-400 mg",
    time: "60 min before sleep",
    takenDates: [],
  },
  {
    id: "s5",
    name: "Omega-3 (EPA/DHA)",
    dose: "2 g combined EPA+DHA",
    time: "With dinner",
    takenDates: [],
  },
  {
    id: "s6",
    name: "Vitamin C (ascorbic acid)",
    dose: "500 mg",
    time: "With breakfast",
    takenDates: [],
  },
];

const demoFood: FoodEntry[] = [
  {
    id: "f1",
    date: daysAgo(0),
    meal: "Breakfast",
    name: "Oats, whey, blueberries",
    kcal: 520,
    protein: 42,
    carbs: 62,
    fat: 11,
  },
  {
    id: "f2",
    date: daysAgo(0),
    meal: "Lunch",
    name: "Chicken, rice, greens",
    kcal: 680,
    protein: 58,
    carbs: 74,
    fat: 14,
  },
  {
    id: "f3",
    date: daysAgo(0),
    meal: "Snack",
    name: "Greek yogurt + almonds",
    kcal: 310,
    protein: 24,
    carbs: 18,
    fat: 16,
  },
];

const demoCheckIns: CheckIn[] = [
  {
    id: "c1",
    date: daysAgo(0),
    weight: 82.1,
    energy: 7,
    hunger: 4,
    recovery: 8,
    photos: [],
    notes: "Sleep improved, sessions felt strong.",
    reviewed: false,
  },
  {
    id: "c2",
    date: daysAgo(7),
    weight: 82.9,
    energy: 6,
    hunger: 6,
    recovery: 6,
    photos: [],
    notes: "Busy week, missed one session.",
    reviewed: true,
  },
  {
    id: "c3",
    date: daysAgo(14),
    weight: 83.8,
    energy: 5,
    hunger: 7,
    recovery: 5,
    photos: [],
    notes: "Hungry in the evenings.",
    reviewed: true,
  },
  {
    id: "c4",
    date: daysAgo(21),
    weight: 84.6,
    energy: 6,
    hunger: 5,
    recovery: 6,
    photos: [],
    notes: "Good start.",
    reviewed: true,
  },
];

export function demoClientState(): ClientState {
  return {
    onboarding: {
      goal: "fat-loss",
      sport: "Football",
      age: 28,
      weight: 82,
      height: 180,
      activityLevel: "moderate",
      sleepHours: 7,
      bodyType: "mesomorph",
      injuries: "Left hamstring strain, 2023 — fully rehabbed.",
      jointIssues: ["Knee", "Shoulder"],
      fractures: "Right wrist fracture, 2019.",
      asthma: "Mild, exercise-induced. Inhaler carried.",
      medication: "Salbutamol inhaler as needed.",
      otherConditions: "None reported.",
      completedAt: daysAgo(21),
    },
    waiver: {
      agreed: true,
      signature: "",
      signedAt: daysAgo(21),
      fullName: "Demo Athlete",
      version: WAIVER_VERSION,
      recordHash: "demo-record",
    },
    payment: { status: "paid", amount: 45, promo: null, method: "Card (demo)", at: daysAgo(21) },
    macros: { kcal: 2340, protein: 180, carbs: 220, fat: 65, overriddenByCoach: false },
    food: demoFood,
    supplements: DEFAULT_SUPPLEMENTS.map((s) => ({ ...s, takenDates: [daysAgo(1)] })),
    checkins: demoCheckIns,
    messages: [
      {
        id: "m1",
        from: "coach",
        text: "Week 3 review is in. Weight trend is exactly where we want it.",
        at: daysAgo(2),
      },
      {
        id: "m2",
        from: "client",
        text: "Evening hunger is the hard part. Any swap ideas?",
        at: daysAgo(2),
      },
      {
        id: "m3",
        from: "coach",
        text: "Move 40g of your lunch carbs to dinner. Same total, better adherence. DISCIPLINE, not restriction.",
        at: daysAgo(1),
      },
    ],
    dmEnabled: true,
    workoutNote: "",
    mealChoices: {},
    completedWorkouts: [],
    healthConsent: {
      version: HEALTH_CONSENT_VERSION,
      grantedAt: daysAgo(21),
      scope: "health-data",
    },
    audit: [
      {
        id: "a1",
        at: daysAgo(21),
        type: "health-consent-granted",
        detail: `Health-data consent ${HEALTH_CONSENT_VERSION} granted (demo record)`,
      },
      {
        id: "a2",
        at: daysAgo(21),
        type: "health-data-stored",
        detail: "Onboarding health history stored after consent (demo record)",
      },
      {
        id: "a3",
        at: daysAgo(21),
        type: "waiver-signed",
        detail: `Waiver ${WAIVER_VERSION} signed (demo record)`,
      },
      { id: "a4", at: daysAgo(21), type: "payment-recorded", detail: "Demo payment recorded" },
    ],
  };
}

export type RosterClient = {
  id: string;
  name: string;
  goal: string;
  compliance: number;
  lastCheckIn: string;
  weights: number[];
  flag: string | null;
  pendingReview: boolean;
  kcal: number;
  protein: number;
};

export const DEMO_ROSTER: RosterClient[] = [
  {
    id: "r1",
    name: "Demo Athlete",
    goal: "Fat loss",
    compliance: 92,
    lastCheckIn: daysAgo(0),
    weights: [84.6, 83.8, 82.9, 82.1],
    flag: null,
    pendingReview: true,
    kcal: 2340,
    protein: 180,
  },
  {
    id: "r2",
    name: "A. Rahman",
    goal: "Muscle gain",
    compliance: 78,
    lastCheckIn: daysAgo(3),
    weights: [71.2, 71.8, 72.1, 72.9],
    flag: "Shoulder impingement",
    pendingReview: true,
    kcal: 3010,
    protein: 165,
  },
  {
    id: "r3",
    name: "M. Costa",
    goal: "Performance",
    compliance: 64,
    lastCheckIn: daysAgo(9),
    weights: [68.4, 68.2, 68.5, 68.3],
    flag: "Missed 2 check-ins",
    pendingReview: false,
    kcal: 2680,
    protein: 150,
  },
  {
    id: "r4",
    name: "L. Petrova",
    goal: "Fat loss",
    compliance: 97,
    lastCheckIn: daysAgo(1),
    weights: [77.0, 76.1, 75.4, 74.6],
    flag: null,
    pendingReview: true,
    kcal: 1980,
    protein: 150,
  },
  {
    id: "r5",
    name: "J. Okoye",
    goal: "Recomposition",
    compliance: 45,
    lastCheckIn: daysAgo(16),
    weights: [95.2, 95.0, 95.4, 95.6],
    flag: "Asthma — monitor conditioning",
    pendingReview: false,
    kcal: 2500,
    protein: 190,
  },
];
