import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  emptyClientState,
  HEALTH_CONSENT_VERSION,
  WAIVER_VERSION,
  type AuditEvent,
  type CheckIn,
  type ClientState,
  type Consent,
  type DPState,
  type DPUser,
  type FoodEntry,
  type MacroTargets,
  type Message,
  type Onboarding,
  type Payment,
  type Role,
  type SupplementDose,
  type Waiver,
} from "./dp-types";
import { demoClientState } from "./dp-demo";
import {
  accountIdOf,
  accountKey,
  claimLegacyState,
  eraseAccount,
  hasLegacyState,
  loadActiveState,
  loadClient,
  ownsLegacyState,
  saveState,
  STATE_KEY,
} from "./account-storage";
import { workoutCache } from "./workout-session-cache";
import { supabase } from "@/integrations/supabase/client";
import {
  deleteAssessment,
  fetchAssessment,
  readGuestAssessment,
  saveAssessment,
  writeGuestAssessment,
} from "./dp-assessments";
import {
  clampNumber,
  isSafeSignature,
  sanitizeImageList,
  sanitizeLine,
  sanitizeText,
} from "./dp-validation";

const initialState: DPState = { user: null, client: emptyClientState };

type Ctx = {
  ready: boolean;
  authReady: boolean;
  state: DPState;
  signIn: (
    email: string,
    opts?: { name?: string; role?: Role; provider?: DPUser["provider"] },
  ) => void;
  signOut: () => void;
  loadDemo: (role: Role) => void;
  update: (fn: (c: ClientState) => ClientState) => void;
  grantHealthConsent: () => void;
  setOnboarding: (o: Onboarding) => void;
  setWaiver: (w: Omit<Waiver, "version" | "recordHash">) => void;
  setPayment: (p: Payment) => void;
  setMacros: (m: MacroTargets) => void;
  addFood: (f: FoodEntry) => void;
  removeFood: (id: string) => void;
  toggleSupplement: (id: string, date: string) => void;
  addSupplement: (s: Omit<SupplementDose, "takenDates">) => void;
  removeSupplement: (id: string) => void;
  addCheckIn: (c: CheckIn) => void;
  addMessage: (m: Message) => void;
  exportData: () => string;
  eraseAllData: () => void;
};

const DPContext = React.createContext<Ctx | null>(null);

export function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function uid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto)
    return crypto.randomUUID().slice(0, 12);
  return Math.random().toString(36).slice(2, 10);
}

/** Non-cryptographic, tamper-evident checksum for waiver records (demo-grade). */
export function recordChecksum(input: string) {
  let h = 5381;
  for (let i = 0; i < input.length; i++) h = ((h << 5) + h + input.charCodeAt(i)) >>> 0;
  return `dp1-${h.toString(16)}-${input.length}`;
}

export function computeMacros(o: Onboarding): MacroTargets {
  const bmr = 10 * o.weight + 6.25 * o.height - 5 * o.age + 5;
  const mult =
    { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725, athlete: 1.9 }[o.activityLevel] ??
    1.4;
  let kcal = bmr * mult;
  if (o.goal === "fat-loss") kcal -= 450;
  if (o.goal === "muscle-gain") kcal += 350;
  if (o.sleepHours < 6) kcal -= 100;
  kcal = Math.round(kcal / 10) * 10;
  const protein = Math.round(o.weight * (o.goal === "fat-loss" ? 2.2 : 2));
  const fat = Math.round((kcal * 0.25) / 9);
  const carbs = Math.max(60, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat, overriddenByCoach: false };
}

/** Audit entries are append-only: this helper is the only writer and never mutates history. */
function appendAudit(c: ClientState, type: AuditEvent["type"], detail: string): ClientState {
  const entry: AuditEvent = {
    id: uid(),
    at: new Date().toISOString(),
    type,
    detail: sanitizeLine(detail, 180),
  };
  return { ...c, audit: [...c.audit, entry] };
}

export function DPProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<DPState>(initialState);
  const [ready, setReady] = React.useState(false);
  // True once the signed-in session check AND the account's stored assessment
  // hydration have resolved — route gates must wait for this or returning
  // users on a fresh device get bounced to /auth before their data arrives.
  const [authReady, setAuthReady] = React.useState(false);
  const queryClient = useQueryClient();
  // Taken from the same state as the data, so the two can never disagree.
  const remoteUserId = state.user && state.user.provider !== "demo" ? state.user.id : null;

  React.useEffect(() => {
    const saved = loadActiveState();
    if (saved) setState(saved);
    setReady(true);
  }, []);

  React.useEffect(() => {
    if (ready) saveState(state);
  }, [state, ready]);

  // Coach visibility: mirror a per-day progress summary (weight, check-in
  // rating, workouts done, calories vs target) for signed-in accounts only.
  React.useEffect(() => {
    if (!ready || !state.user || state.user.provider === "demo" || !state.client.healthConsent)
      return;
    const t = window.setTimeout(async () => {
      const { data: u } = await supabase.auth.getUser();
      // Another account may have logged in while this was waiting.
      if (!u.user || u.user.id !== state.user?.id) return;
      const c = state.client;
      const days = new Map<string, Record<string, unknown>>();
      for (const ci of c.checkins) {
        const day = ci.date.slice(0, 10);
        days.set(day, {
          ...days.get(day),
          weight: ci.weight,
          checkin_rating: Math.round(((ci.energy + ci.recovery) / 2) * 10) / 10,
        });
      }
      const today = new Date().toISOString().slice(0, 10);
      const kcalFor = (d: string) =>
        c.food.filter((f) => f.date.slice(0, 10) === d).reduce((a, f) => a + f.kcal, 0);
      days.set(today, { ...days.get(today), workouts_completed: c.completedWorkouts.length });
      const rows = [...days.entries()].slice(-60).map(([day, v]) => ({
        user_id: u.user!.id,
        day,
        kcal: kcalFor(day),
        kcal_target: c.macros?.kcal ?? null,
        ...v,
      }));
      await supabase
        .from("client_daily_progress")
        .upsert(rows as never, { onConflict: "user_id,day", defaultToNull: false });
    }, 2000);
    return () => window.clearTimeout(t);
  }, [state, ready]);

  // Auto-refresh: when the app state changes in another open tab or window
  // (food logged, supplement ticked, waiver signed…), pull the latest copy in
  // here so every open view reflects the modification without a reload.
  React.useEffect(() => {
    if (!ready) return;
    const onStorage = (event: StorageEvent) => {
      if (!event.key || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as Partial<DPState>;
        const next: DPState = {
          user: parsed.user ?? null,
          client: { ...emptyClientState, ...(parsed.client ?? {}) },
        };
        setState((current) => {
          // Only follow changes to the account that is open in this tab.
          const id = accountIdOf(current.user);
          if (!id || event.key !== accountKey(STATE_KEY, id) || accountIdOf(next.user) !== id)
            return current;
          return JSON.stringify(current) === JSON.stringify(next) ? current : next;
        });
      } catch {
        /* malformed payload from another tab — ignore */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [ready]);

  const update = React.useCallback((fn: (c: ClientState) => ClientState) => {
    setState((s) => ({ ...s, client: fn(s.client) }));
  }, []);

  // Real account session: the signed-in user and their stored assessment come
  // from the backend, so answers survive across sessions and devices.
  React.useEffect(() => {
    let active = true;
    // The account of the latest session event: undefined until the first one.
    let latestId: string | null | undefined;

    const applySession = async (
      session: {
        user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> };
      } | null,
    ) => {
      if (!active) return;
      const sessionId = session?.user.id ?? null;
      // Coach plans, messages and other fetched data belong to one account.
      if (latestId !== undefined && latestId !== sessionId) queryClient.clear();
      latestId = sessionId;
      if (!session?.user) {
        setState((s) => (s.user?.provider === "demo" ? s : initialState));
        return;
      }
      const u = session.user;
      const stale = () => !active || latestId !== u.id;
      // A different account: hide the previous one before anything loads.
      setState((s) => (s.user && s.user.id !== u.id ? initialState : s));
      const meta = u.user_metadata ?? {};
      const email = sanitizeLine(u.email ?? "", 254).toLowerCase();
      // Role comes from the account's role records, never from client storage.
      const { data: roleRows } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", u.id);
      const roleNames = ((roleRows ?? []) as { role: string }[]).map((r) => r.role);
      const accountRole: Role =
        roleNames.includes("coach") || roleNames.includes("admin") ? "coach" : "client";
      if (stale()) return;
      let stored: Onboarding | null | undefined;
      if (hasLegacyState()) {
        stored = await fetchAssessment(u.id);
        if (stale()) return;
        if (ownsLegacyState(u.id, stored)) {
          claimLegacyState(u.id);
          // A broken workout cache must never stop someone from logging in.
          await workoutCache.claimLegacy(u.id).catch(() => undefined);
          if (stale()) return;
        }
      }
      setState((s) => ({
        client: s.user?.id === u.id ? s.client : loadClient(u.id),
        user: {
          id: u.id,
          email,
          name:
            sanitizeLine((meta["full_name"] as string) || (meta["name"] as string) || "", 80) ||
            email.split("@")[0] ||
            "Athlete",
          role: accountRole,
          provider: (meta["provider"] as DPUser["provider"]) ?? "password",
        },
      }));
      stored ??= await fetchAssessment(u.id);
      if (stale()) return;
      if (!stored) {
        // Answers given as a guest are carried into the new account, then cleared.
        const guest = readGuestAssessment();
        if (guest) {
          await saveAssessment(u.id, guest);
          writeGuestAssessment(null);
          stored = guest;
        }
      }
      if (stale() || !stored) return;

      const answers = stored;
      setState((s) =>
        s.user?.id !== u.id
          ? s
          : {
              ...s,
              client: {
                ...s.client,
                onboarding: answers,
                healthConsent: s.client.healthConsent ?? {
                  version: HEALTH_CONSENT_VERSION,
                  grantedAt: answers.completedAt,
                  scope: "health-data",
                },
                macros: s.client.macros?.overriddenByCoach
                  ? s.client.macros
                  : computeMacros(answers),
              },
            },
      );
    };

    // Safety net: never let a slow or failed backend call strand the UI on a
    // loading screen — the gates fall back to the local snapshot.
    const failSafe = window.setTimeout(() => {
      if (active) setAuthReady(true);
    }, 8000);

    void supabase.auth
      .getSession()
      .then(async ({ data }) => {
        await applySession(data.session);
      })
      .catch(() => {
        /* offline or auth unreachable — continue with local state */
      })
      .finally(() => {
        if (active) setAuthReady(true);
        window.clearTimeout(failSafe);
      });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        void applySession(session);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [queryClient]);

  const value = React.useMemo<Ctx>(
    () => ({
      ready,
      authReady,
      state,
      signIn: (email, opts) =>
        setState((s) => {
          const safeEmail = sanitizeLine(email, 254).toLowerCase();
          return {
            client: s.user ? emptyClientState : s.client,
            user: {
              id: uid(),
              email: safeEmail,
              name: sanitizeLine(opts?.name, 80) || safeEmail.split("@")[0] || "Athlete",
              role: opts?.role ?? "client",
              provider: opts?.provider ?? "password",
            },
          };
        }),
      signOut: () => {
        void supabase.auth.signOut();
        // Hidden, not deleted: it comes back when this account logs in again.
        setState(initialState);
      },
      loadDemo: (role) =>
        setState({
          user: {
            id: uid(),
            email: role === "coach" ? "coach@dp.demo" : "athlete@dp.demo",
            name: role === "coach" ? "DP Coach (Demo)" : "Demo Athlete",
            role,
            provider: "demo",
          },
          client: demoClientState(),
        }),
      update,
      grantHealthConsent: () =>
        update((c) => {
          if (c.healthConsent) return c;
          const consent: Consent = {
            version: HEALTH_CONSENT_VERSION,
            grantedAt: new Date().toISOString(),
            scope: "health-data",
          };
          return appendAudit(
            { ...c, healthConsent: consent },
            "health-consent-granted",
            `Health-data consent ${HEALTH_CONSENT_VERSION} granted`,
          );
        }),
      setOnboarding: (o) =>
        update((c) => {
          // Hard rule: no health data is persisted before explicit, versioned consent.
          if (!c.healthConsent) return c;
          const safe: Onboarding = {
            ...o,
            goal: sanitizeLine(o.goal, 40),
            sport: sanitizeLine(o.sport, 60) || "General fitness",
            age: clampNumber(o.age, 13, 100, 18),
            weight: clampNumber(o.weight, 30, 400, 70),
            height: clampNumber(o.height, 100, 250, 170),
            activityLevel: sanitizeLine(o.activityLevel, 30),
            sleepHours: clampNumber(o.sleepHours, 3, 12, 7),
            bodyType: sanitizeLine(o.bodyType, 30),
            injuries: sanitizeText(o.injuries, 1000),
            jointIssues: (o.jointIssues ?? []).slice(0, 12).map((j) => sanitizeLine(j, 30)),
            fractures: sanitizeText(o.fractures, 1000),
            asthma: sanitizeText(o.asthma, 1000),
            medication: sanitizeText(o.medication, 1000),
            otherConditions: sanitizeText(o.otherConditions, 1000),
          };
          if (remoteUserId) void saveAssessment(remoteUserId, safe);
          const next = {
            ...c,
            onboarding: safe,
            macros: c.macros?.overriddenByCoach ? c.macros : computeMacros(safe),
          };
          return appendAudit(
            next,
            "health-data-stored",
            "Onboarding health history stored after consent",
          );
        }),
      setWaiver: (w) =>
        update((c) => {
          const fullName = sanitizeLine(w.fullName, 80);
          const signature = isSafeSignature(w.signature) ? w.signature : "";
          if (!w.agreed || !fullName || !signature) return c;
          const signedAt = new Date().toISOString();
          const record: Waiver = {
            agreed: true,
            fullName,
            signature,
            signedAt,
            version: WAIVER_VERSION,
            recordHash: recordChecksum(
              `${fullName}|${WAIVER_VERSION}|${signedAt}|${signature.length}`,
            ),
          };
          // Existing signed waivers are immutable — a new signature is never overwritten silently.
          if (c.waiver) return c;
          return appendAudit(
            { ...c, waiver: record },
            "waiver-signed",
            `Waiver ${WAIVER_VERSION} signed by ${fullName} · ${record.recordHash}`,
          );
        }),
      setPayment: (p) =>
        update((c) =>
          appendAudit(
            {
              ...c,
              payment: {
                status: p.status === "paid" ? "paid" : "skipped",
                amount: clampNumber(p.amount, 0, 10_000, 0),
                promo: p.promo ? sanitizeLine(p.promo, 24) : null,
                method: sanitizeLine(p.method, 40),
                at: new Date().toISOString(),
              },
            },
            "payment-recorded",
            `Subscription ${p.status} (demo, no card processed)`,
          ),
        ),
      setMacros: (m) =>
        update((c) => ({
          ...c,
          macros: {
            kcal: clampNumber(m.kcal, 800, 8000, 2000),
            protein: clampNumber(m.protein, 30, 500, 150),
            carbs: clampNumber(m.carbs, 0, 1200, 200),
            fat: clampNumber(m.fat, 10, 400, 60),
            overriddenByCoach: !!m.overriddenByCoach,
          },
        })),
      addFood: (f) =>
        update((c) => ({
          ...c,
          food: [
            {
              ...f,
              name: sanitizeLine(f.name, 80),
              meal: sanitizeLine(f.meal, 24),
              kcal: clampNumber(f.kcal, 0, 10_000, 0),
              protein: clampNumber(f.protein, 0, 1000, 0),
              carbs: clampNumber(f.carbs, 0, 1000, 0),
              fat: clampNumber(f.fat, 0, 1000, 0),
            },
            ...c.food,
          ].slice(0, 500),
        })),
      removeFood: (id) => update((c) => ({ ...c, food: c.food.filter((f) => f.id !== id) })),
      toggleSupplement: (id, date) =>
        update((c) => ({
          ...c,
          supplements: c.supplements.map((s) =>
            s.id === id
              ? {
                  ...s,
                  takenDates: s.takenDates.includes(date)
                    ? s.takenDates.filter((d) => d !== date)
                    : [...s.takenDates, date],
                }
              : s,
          ),
        })),
      addSupplement: (s) =>
        update((c) => {
          const name = sanitizeLine(s.name, 80);
          if (!name) return c;
          return {
            ...c,
            supplements: [
              ...c.supplements,
              {
                id: s.id,
                name,
                dose: sanitizeLine(s.dose, 40) || "—",
                time: sanitizeLine(s.time, 40) || "Anytime",
                note: sanitizeText(s.note ?? "", 300),
                custom: true,
                takenDates: [],
              },
            ].slice(0, 40),
          };
        }),
      removeSupplement: (id) =>
        update((c) => ({ ...c, supplements: c.supplements.filter((s) => s.id !== id) })),
      addCheckIn: (ci) =>
        update((c) =>
          appendAudit(
            {
              ...c,
              checkins: [
                {
                  ...ci,
                  weight: clampNumber(ci.weight, 30, 400, 70),
                  energy: clampNumber(ci.energy, 1, 10, 5),
                  hunger: clampNumber(ci.hunger, 1, 10, 5),
                  recovery: clampNumber(ci.recovery, 1, 10, 5),
                  notes: sanitizeText(ci.notes, 1000),
                  photos: sanitizeImageList(ci.photos, 3),
                  reviewed: false,
                },
                ...c.checkins,
              ].slice(0, 200),
            },
            "checkin-submitted",
            "Weekly check-in stored",
          ),
        ),
      addMessage: (m) =>
        update((c) => {
          const text = sanitizeText(m.text, 2000);
          if (!text) return c;
          return { ...c, messages: [...c.messages, { ...m, text }].slice(-300) };
        }),
      exportData: () => {
        const payload = {
          exportedAt: new Date().toISOString(),
          storage: "browser-localStorage-demo",
          waiverVersion: WAIVER_VERSION,
          healthConsentVersion: HEALTH_CONSENT_VERSION,
          account: state.user,
          data: state.client,
        };
        update((c) => appendAudit(c, "data-exported", "Full personal-data export generated"));
        return JSON.stringify(payload, null, 2);
      },
      eraseAllData: () => {
        if (remoteUserId) void deleteAssessment(remoteUserId);
        void supabase.auth.signOut();
        const accountId = accountIdOf(state.user);
        if (accountId) {
          eraseAccount(accountId);
          void workoutCache.erase(accountId);
        }
        setState(initialState);
      },
    }),
    [ready, authReady, state, update, remoteUserId],
  );

  return <DPContext.Provider value={value}>{children}</DPContext.Provider>;
}

export function useDP() {
  const ctx = React.useContext(DPContext);
  if (!ctx) throw new Error("useDP must be used inside DPProvider");
  return ctx;
}

export type {
  AuditEvent,
  CheckIn,
  ClientState,
  Consent,
  DPUser,
  FoodEntry,
  MacroTargets,
  Message,
  Onboarding,
  Payment,
  Role,
  SupplementDose,
  Waiver,
};
