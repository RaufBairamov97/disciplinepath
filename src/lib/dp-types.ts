export type Role = "client" | "coach";

export type DPUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  provider: "password" | "google" | "apple" | "demo";
};

export type Onboarding = {
  goal: string;
  sport: string;
  age: number;
  weight: number;
  height: number;
  activityLevel: string;
  sleepHours: number;
  bodyType: string;
  injuries: string;
  jointIssues: string[];
  fractures: string;
  asthma: string;
  medication: string;
  otherConditions: string;
  completedAt: string;
};

export const WAIVER_VERSION = "2026.12-v2";
export const HEALTH_CONSENT_VERSION = "2026.12-v2";

export type Waiver = {
  agreed: boolean;
  signature: string;
  signedAt: string;
  fullName: string;
  /** Version of the waiver text that was actually displayed and signed. */
  version: string;
  /** Tamper-evident checksum of name + version + timestamp + signature. */
  recordHash: string;
};

export type Consent = {
  version: string;
  grantedAt: string;
  scope: "health-data";
};

/** Append-only, timestamped audit record. Entries are never edited or removed. */
export type AuditEvent = {
  id: string;
  at: string;
  type:
    | "health-consent-granted"
    | "health-data-stored"
    | "waiver-signed"
    | "payment-recorded"
    | "checkin-submitted"
    | "data-exported"
    | "data-erased";
  detail: string;
};

export type Payment = {
  status: "paid" | "skipped";
  amount: number;
  promo: string | null;
  method: string;
  at: string;
};

export type FoodEntry = {
  id: string;
  date: string;
  meal: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type SupplementDose = {
  id: string;
  name: string;
  dose: string;
  time: string;
  takenDates: string[];
  /** Free-text dosage/usage note from the client. */
  note?: string;
  custom?: boolean;
};

export type CheckIn = {
  id: string;
  date: string;
  weight: number;
  energy: number;
  hunger: number;
  recovery: number;
  photos: string[];
  notes: string;
  reviewed: boolean;
};

export type Message = {
  id: string;
  from: "client" | "coach";
  text: string;
  at: string;
};

export type MacroTargets = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  overriddenByCoach: boolean;
};

export type ClientState = {
  onboarding: Onboarding | null;
  waiver: Waiver | null;
  payment: Payment | null;
  macros: MacroTargets | null;
  food: FoodEntry[];
  supplements: SupplementDose[];
  checkins: CheckIn[];
  messages: Message[];
  dmEnabled: boolean;
  workoutNote: string;
  /** Meals they picked instead of the app's own choice. */
  mealChoices: Record<string, string>;
  /** The dates of the finished workouts, like "2026-12-28". */
  completedWorkouts: string[];
  healthConsent: Consent | null;
  audit: AuditEvent[];
};

export type DPState = {
  user: DPUser | null;
  client: ClientState;
};

export const emptyClientState: ClientState = {
  onboarding: null,
  waiver: null,
  payment: null,
  macros: null,
  food: [],
  supplements: [],
  checkins: [],
  messages: [],
  dmEnabled: true,
  workoutNote: "",
  mealChoices: {},
  completedWorkouts: [],
  healthConsent: null,
  audit: [],
};
