/**
 * Browser storage that belongs to one account.
 *
 * Several people can use DP on the same device, so anything personal is stored
 * under a key that includes the account id. Logging out hides that data without
 * deleting it: some of it exists nowhere else yet.
 */
import type { ClientState, DPState, DPUser, Onboarding } from "./dp-types";
import { emptyClientState } from "./dp-types";

export const STATE_KEY = "dp_state_v1";
export const SETTINGS_KEY = "dp_settings_v1";
export const DRAFT_KEY = "dp_onboarding_draft_v1";
export const STREAK_KEY = "dp.streak.local";
/** The account open on this device, so a reload can show its data straight away. */
const ACTIVE_KEY = "dp_active_account";

/** Storage id for a user: null for guests, who keep the plain key. */
export function accountIdOf(user: DPUser | null): string | null {
  if (!user) return null;
  return user.provider === "demo" ? "demo" : user.id;
}

export function accountKey(base: string, accountId: string | null): string {
  return accountId ? `${base}:${accountId}` : base;
}

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function loadClient(accountId: string): ClientState {
  const saved = read<Partial<DPState>>(accountKey(STATE_KEY, accountId));
  return { ...emptyClientState, ...(saved?.client ?? {}) };
}

/** The account that was open when the page was last used, or null. */
export function loadActiveState(): DPState | null {
  try {
    const id = window.localStorage.getItem(ACTIVE_KEY);
    if (!id) return null;
    const saved = read<Partial<DPState>>(accountKey(STATE_KEY, id));
    if (!saved?.user || accountIdOf(saved.user) !== id) return null;
    return { user: saved.user, client: { ...emptyClientState, ...(saved.client ?? {}) } };
  } catch {
    return null;
  }
}

/** Saves under the id inside `state`, so data can never land in another account. */
export function saveState(state: DPState) {
  const id = accountIdOf(state.user);
  try {
    if (!id) {
      window.localStorage.removeItem(ACTIVE_KEY);
      return;
    }
    window.localStorage.setItem(ACTIVE_KEY, id);
    window.localStorage.setItem(accountKey(STATE_KEY, id), JSON.stringify(state));
  } catch {
    /* quota or private mode — session continues in memory */
  }
}

export function eraseAccount(accountId: string) {
  try {
    for (const base of [STATE_KEY, SETTINGS_KEY, DRAFT_KEY, STREAK_KEY]) {
      window.localStorage.removeItem(accountKey(base, accountId));
    }
    window.localStorage.removeItem(ACTIVE_KEY);
  } catch {
    /* storage unavailable */
  }
}

// ── Data saved before keys included the account ─────────────────────────────

const ANSWER_FIELDS = [
  "goal",
  "sport",
  "age",
  "weight",
  "height",
  "activityLevel",
  "sleepHours",
  "bodyType",
  "injuries",
  "jointIssues",
  "fractures",
  "asthma",
  "medication",
  "otherConditions",
] as const satisfies readonly (keyof Onboarding)[];

function sameAnswers(a: Onboarding, b: Onboarding): boolean {
  return ANSWER_FIELDS.every((f) => JSON.stringify(a[f]) === JSON.stringify(b[f]));
}

export function hasLegacyState(): boolean {
  return read<Partial<DPState>>(STATE_KEY) !== null;
}

/**
 * True when the old shared data is known to belong to this account: it was
 * still logged in, or the saved questionnaire matches the account's own copy.
 * Anything else stays where it is, unseen, rather than going to the wrong person.
 */
export function ownsLegacyState(userId: string, assessment: Onboarding | null): boolean {
  const legacy = read<Partial<DPState>>(STATE_KEY);
  if (!legacy) return false;
  if (legacy.user) return legacy.user.id === userId;
  const answers = legacy.client?.onboarding;
  return !!answers && !!assessment && sameAnswers(answers, assessment);
}

/** Moves one old shared entry to the account. Never replaces what it already has. */
function move(base: string, accountId: string) {
  const target = accountKey(base, accountId);
  const raw = window.localStorage.getItem(base);
  if (raw === null || window.localStorage.getItem(target) !== null) return;
  // Free the space first: both copies may not fit in the browser's limit.
  window.localStorage.removeItem(base);
  try {
    window.localStorage.setItem(target, raw);
  } catch {
    window.localStorage.setItem(base, raw);
  }
}

export function claimLegacyState(accountId: string) {
  try {
    const language = read<{ language?: string }>(SETTINGS_KEY)?.language;
    for (const base of [STATE_KEY, SETTINGS_KEY, DRAFT_KEY, STREAK_KEY]) move(base, accountId);
    // The language is a device setting and is needed before anyone logs in.
    if (language && window.localStorage.getItem(SETTINGS_KEY) === null) {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ language }));
    }
  } catch {
    /* storage unavailable */
  }
}
