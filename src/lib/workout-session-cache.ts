/**
 * Offline cache for workout plans and the active session.
 *
 * Uses IndexedDB (no dependency, plain wrapper) so a session survives a reload
 * or a dropped connection mid-workout. localStorage is the fallback when
 * IndexedDB is unavailable (private mode, older browsers).
 */
import type { PlannedExercise, WorkoutPlan } from "./workout-library";
import { accountKey } from "./account-storage";

const DB_NAME = "dp-fitness";
const DB_VERSION = 1;
const STORE = "workout-cache";
const PLAN_KEY = "recommended-plan";
const SESSION_KEY = "active-session";

export type SetLog = {
  reps: number | null;
  weightKg: number | null;
  done: boolean;
};

export type SessionExercise = PlannedExercise & {
  swappedFrom?: string;
  logs: SetLog[];
};

export type ActiveSession = {
  id: string;
  dayId: string;
  title: string;
  startedAt: string;
  updatedAt: string;
  currentIndex: number;
  completed: boolean;
  exercises: SessionExercise[];
};

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) {
          request.result.createObjectStore(STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => resolve(null);
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(key);
}

function lsKey(key: string) {
  return `dp.cache.${key}`;
}

function lsSet(key: string, value: unknown) {
  try {
    localStorage.setItem(lsKey(key), JSON.stringify(value));
  } catch {
    /* quota or disabled storage — cache is best effort */
  }
}

function lsGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(lsKey(key));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function writeCache(key: string, value: unknown) {
  const ok = await idbSet(key, value);
  if (!ok) lsSet(key, value);
}

async function readCache<T>(key: string): Promise<T | null> {
  return (await idbGet<T>(key)) ?? lsGet<T>(key);
}

export type CachedPlan = { plan: WorkoutPlan; cachedAt: string };

async function clearCache(key: string) {
  await idbDelete(key);
  try {
    localStorage.removeItem(lsKey(key));
  } catch {
    /* ignore */
  }
}

/** Every entry belongs to one account; `null` is a guest. */
export const workoutCache = {
  savePlan: (accountId: string | null, plan: WorkoutPlan) =>
    writeCache(accountKey(PLAN_KEY, accountId), { plan, cachedAt: new Date().toISOString() }),
  loadPlan: (accountId: string | null) => readCache<CachedPlan>(accountKey(PLAN_KEY, accountId)),
  saveSession: (accountId: string | null, session: ActiveSession) =>
    writeCache(accountKey(SESSION_KEY, accountId), session),
  loadSession: (accountId: string | null) =>
    readCache<ActiveSession>(accountKey(SESSION_KEY, accountId)),
  clearSession: (accountId: string | null) => clearCache(accountKey(SESSION_KEY, accountId)),
  erase: async (accountId: string) => {
    await clearCache(accountKey(SESSION_KEY, accountId));
    await clearCache(accountKey(PLAN_KEY, accountId));
  },
  /** Hands an unfinished workout saved before keys included the account to its owner. */
  claimLegacy: async (accountId: string) => {
    const session = await readCache<ActiveSession>(SESSION_KEY);
    if (!session) return;
    const key = accountKey(SESSION_KEY, accountId);
    if (!(await readCache(key))) await writeCache(key, session);
    await clearCache(SESSION_KEY);
  },
};

export function buildSession(day: {
  id: string;
  title: string;
  exercises: PlannedExercise[];
}): ActiveSession {
  const now = new Date().toISOString();
  return {
    id: `${day.id}-${Date.now()}`,
    dayId: day.id,
    title: day.title,
    startedAt: now,
    updatedAt: now,
    currentIndex: 0,
    completed: false,
    exercises: day.exercises.map((e) => ({
      ...e,
      logs: Array.from({ length: e.sets }, () => ({ reps: null, weightKg: null, done: false })),
    })),
  };
}
