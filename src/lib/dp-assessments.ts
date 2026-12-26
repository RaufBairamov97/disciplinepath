import { supabase } from "@/integrations/supabase/client";
import { ASSESSMENT_COLUMNS, toOnboarding, type AssessmentRow } from "./assessment-row";
import { HEALTH_CONSENT_VERSION, type Onboarding } from "./dp-types";

/**
 * Assessment persistence. Rows live in `public.assessments` and are protected by
 * row-level security: a signed-in athlete can only read or write their own row.
 */

const DEMO_KEY = "dp_demo_assessment_v1";

export async function fetchAssessment(userId: string): Promise<Onboarding | null> {
  const { data, error } = await supabase
    .from("assessments")
    .select(ASSESSMENT_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return toOnboarding(data as AssessmentRow);
}

export async function saveAssessment(
  userId: string,
  o: Onboarding,
): Promise<{ error: string | null }> {
  const { error } = await supabase.from("assessments").upsert(
    {
      user_id: userId,
      goal: o.goal,
      sport: o.sport,
      age: o.age,
      weight: o.weight,
      height: o.height,
      activity_level: o.activityLevel,
      sleep_hours: o.sleepHours,
      body_type: o.bodyType,
      injuries: o.injuries,
      joint_issues: o.jointIssues,
      fractures: o.fractures,
      asthma: o.asthma,
      medication: o.medication,
      other_conditions: o.otherConditions,
      consent_version: HEALTH_CONSENT_VERSION,
    },
    { onConflict: "user_id" },
  );
  return { error: error ? error.message : null };
}

export async function deleteAssessment(userId: string) {
  await supabase.from("assessments").delete().eq("user_id", userId);
}

/** Guest answers kept on the device only, so an unfinished demo survives a reload. */
export function readGuestAssessment(): Onboarding | null {
  try {
    const raw = window.localStorage.getItem(DEMO_KEY);
    return raw ? (JSON.parse(raw) as Onboarding) : null;
  } catch {
    return null;
  }
}

export function writeGuestAssessment(o: Onboarding | null) {
  try {
    if (o) window.localStorage.setItem(DEMO_KEY, JSON.stringify(o));
    else window.localStorage.removeItem(DEMO_KEY);
  } catch {
    /* storage unavailable */
  }
}
