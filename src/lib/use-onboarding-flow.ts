/**
 * Onboarding flow controller.
 *
 * Holds every answer in one central state object, validates per step, and
 * exposes Next/Back navigation plus progress. Nothing is submitted until the
 * final step, so users can move freely backwards without losing answers.
 */
import * as React from "react";
import { accountKey, DRAFT_KEY } from "@/lib/account-storage";
import { z } from "zod";
import { apiClient } from "@/lib/api/client";
import {
  calculateProgramFit,
  onboardingSubmissionSchema,
  type OnboardingSubmission,
  type ProgramFit,
} from "@/lib/program-fit";

export type OnboardingDraft = {
  goal: string;
  experienceLevel: string;
  equipment: string[];
  age: string;
  heightCm: string;
  currentWeightKg: string;
  targetWeightKg: string;
  activityLevel: string;
};

export const ONBOARDING_STEPS = [
  { id: "goal", label: "Goal" },
  { id: "equipment", label: "Equipment" },
  { id: "metrics", label: "Metrics" },
  { id: "fit", label: "Program fit" },
] as const;

const DEFAULT_DRAFT: OnboardingDraft = {
  goal: "weight-loss",
  experienceLevel: "intermediate",
  equipment: ["full-gym"],
  age: "28",
  heightCm: "178",
  currentWeightKg: "80",
  targetWeightKg: "76",
  activityLevel: "moderate",
};

function toSubmission(d: OnboardingDraft): OnboardingSubmission | null {
  const parsed = onboardingSubmissionSchema.safeParse({
    goal: d.goal,
    experienceLevel: d.experienceLevel,
    equipment: d.equipment,
    age: Number(d.age),
    heightCm: Number(d.heightCm),
    currentWeightKg: Number(d.currentWeightKg),
    targetWeightKg: Number(d.targetWeightKg),
    activityLevel: d.activityLevel,
  });
  return parsed.success ? parsed.data : null;
}

function stepError(step: number, d: OnboardingDraft): string | null {
  if (step === 0) {
    if (!d.goal) return "Pick the goal that matters most right now.";
    if (!d.experienceLevel) return "Pick your experience level.";
    return null;
  }
  if (step === 1) {
    return d.equipment.length ? null : "Pick at least one thing you can train with.";
  }
  if (step === 2) {
    const shape = z.object({
      age: z.number().int().min(13).max(99),
      heightCm: z.number().min(120).max(230),
      currentWeightKg: z.number().min(30).max(300),
      targetWeightKg: z.number().min(30).max(300),
    });
    const parsed = shape.safeParse({
      age: Number(d.age),
      heightCm: Number(d.heightCm),
      currentWeightKg: Number(d.currentWeightKg),
      targetWeightKg: Number(d.targetWeightKg),
    });
    if (!parsed.success)
      return "Check your age, height and weights — a value is missing or out of range.";
    if (!d.activityLevel) return "Pick your activity level.";
    return null;
  }
  return null;
}

export type SavedProfile = ProgramFit & { isOnboarded: boolean };

export function useOnboardingFlow(
  accountId: string | null,
  options?: { onSaved?: (profile: SavedProfile) => void },
) {
  const draftKey = accountKey(DRAFT_KEY, accountId);
  const [step, setStep] = React.useState(0);
  const [draft, setDraft] = React.useState<OnboardingDraft>(DEFAULT_DRAFT);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [profile, setProfile] = React.useState<SavedProfile | null>(null);
  const onSaved = options?.onSaved;

  // Restore an unfinished draft so a reload never costs answers.
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (raw) setDraft({ ...DEFAULT_DRAFT, ...(JSON.parse(raw) as Partial<OnboardingDraft>) });
    } catch {
      /* storage unavailable */
    }
  }, [draftKey]);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      /* storage unavailable */
    }
  }, [draft, draftKey]);

  const set = React.useCallback(
    <K extends keyof OnboardingDraft>(key: K, value: OnboardingDraft[K]) => {
      setDraft((d) => ({ ...d, [key]: value }));
      setError(null);
    },
    [],
  );

  const toggleEquipment = React.useCallback((id: string) => {
    setDraft((d) => ({
      ...d,
      equipment: d.equipment.includes(id)
        ? d.equipment.filter((e) => e !== id)
        : [...d.equipment, id],
    }));
    setError(null);
  }, []);

  const preview = React.useMemo(() => {
    const submission = toSubmission(draft);
    return submission ? calculateProgramFit(submission) : null;
  }, [draft]);

  /** Final submission: persists the profile and calculated targets. */
  const submit = React.useCallback(async () => {
    const submission = toSubmission(draft);
    if (!submission) {
      setError("Some answers are incomplete — step back and check them.");
      return null;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await apiClient.post<{ data: { profile: SavedProfile } }>(
        "/v1/user/onboarding",
        submission,
      );
      const profile = response?.data?.profile;
      if (!profile) throw new Error("Could not save your profile");
      setProfile(profile);
      onSaved?.(profile);
      return profile;
    } catch (err) {
      // Guests (no account yet) still see their calculated plan locally.
      const local = { ...calculateProgramFit(submission), isOnboarded: false };
      setProfile(local);
      setError(err instanceof Error ? err.message : "Could not save your profile");
      return local;
    } finally {
      setSaving(false);
    }
  }, [draft, onSaved]);

  const next = React.useCallback(() => {
    const issue = stepError(step, draft);
    if (issue) {
      setError(issue);
      return false;
    }
    setError(null);
    setStep((s) => Math.min(s + 1, ONBOARDING_STEPS.length - 1));
    return true;
  }, [step, draft]);

  const back = React.useCallback(() => {
    setError(null);
    setStep((s) => Math.max(s - 1, 0));
  }, []);

  return {
    step,
    steps: ONBOARDING_STEPS,
    progress: ((step + 1) / ONBOARDING_STEPS.length) * 100,
    draft,
    set,
    toggleEquipment,
    error,
    canContinue: stepError(step, draft) === null,
    next,
    back,
    submit,
    saving,
    profile,
    preview,
  };
}

export function clearOnboardingDraft(accountId: string | null) {
  try {
    window.localStorage.removeItem(accountKey(DRAFT_KEY, accountId));
  } catch {
    /* storage unavailable */
  }
}
