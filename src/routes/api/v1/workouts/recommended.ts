/**
 * GET /api/v1/workouts/recommended
 *
 * Reads the signed-in user's saved assessment (goal, sport, activity, training
 * setup) and returns a tailored plan built only from exercises their equipment
 * supports. Falls back to the legacy onboarding profile for older accounts.
 */
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { authenticateToken } from "@/lib/api/auth.server";
import {
  recommendWorkoutPlan,
  type ExperienceId,
  type GoalId,
  type EquipmentId,
} from "@/lib/workout-library";

function userScopedClient(token: string) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
  if (!url || !key) throw AppError.internal("Database is not configured");

  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("apikey", key);
        headers.set("Authorization", `Bearer ${token}`);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

/** Assessment goal string → plan-engine GoalId. */
function mapGoal(goal: string | null | undefined): GoalId {
  switch ((goal ?? "").toLowerCase()) {
    case "fat-loss":
    case "weight-loss":
      return "weight-loss";
    case "muscle-gain":
      return "muscle-gain";
    case "performance":
    case "endurance":
      return "endurance";
    default:
      return "general-health";
  }
}

/** Activity level → experience band, since the assessment measures life activity. */
function mapExperience(activity: string | null | undefined): ExperienceId {
  switch ((activity ?? "").toLowerCase()) {
    case "sedentary":
    case "light":
      return "beginner";
    case "active":
    case "very-active":
    case "athlete":
      return "advanced";
    default:
      return "intermediate";
  }
}

/** "Training setup: Full gym" (stored in other_conditions) → supported equipment. */
function mapEquipment(otherConditions: string | null | undefined): EquipmentId[] {
  const match = /Training setup:\s*([^\n.;]+)/i.exec(otherConditions ?? "");
  const setup = (match?.[1] ?? "Full gym").trim().toLowerCase();
  if (setup.includes("bodyweight")) return ["bodyweight"];
  if (setup.includes("home")) return ["dumbbells", "resistance-bands", "bodyweight"];
  return ["full-gym", "dumbbells", "barbell", "resistance-bands", "bodyweight"];
}

export const Route = createFileRoute("/api/v1/workouts/recommended")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: withApi(async ({ request }) => {
        await authenticateToken(request);
        const token = (request.headers.get("authorization") ?? "").split(" ")[1] ?? "";

        const supabase = userScopedClient(token);

        // Primary source: the 20-question assessment (current funnel).
        const { data: assessment, error: aErr } = await supabase
          .from("assessments")
          .select("goal, activity_level, other_conditions")
          .maybeSingle();

        if (!aErr && assessment) {
          const plan = recommendWorkoutPlan({
            goal: mapGoal(assessment.goal),
            experienceLevel: mapExperience(assessment.activity_level),
            equipment: mapEquipment(assessment.other_conditions),
          });
          return { plan };
        }

        // Legacy source: the original onboarding profile.
        const { data, error } = await supabase
          .from("user_profiles")
          .select("goal, experience_level, equipment, is_onboarded")
          // Placeholder rows created by the streak service are not real
          // questionnaire data, so they must not drive a plan.
          .eq("is_onboarded", true)
          .maybeSingle();

        if (error) throw AppError.badRequest(error.message);
        if (!data)
          throw AppError.notFound("Finish the questionnaire before we can build your plan");

        const plan = recommendWorkoutPlan({
          goal: data.goal as GoalId,
          experienceLevel: data.experience_level as ExperienceId,
          equipment: data.equipment ?? [],
        });

        return { plan };
      }),
    },
  },
});
