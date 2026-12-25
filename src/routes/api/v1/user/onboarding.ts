/**
 * POST /api/v1/user/onboarding
 *
 * Receives the full questionnaire submission, calculates BMR / TDEE and daily
 * macro targets, marks the account as onboarded and returns the saved profile.
 * Requires a Bearer access token; the row is written as the signed-in user so
 * row-level security keeps profiles private.
 */
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { authenticateToken } from "@/lib/api/auth.server";
import { validateBody } from "@/lib/api/validate";
import { calculateProgramFit, onboardingSubmissionSchema } from "@/lib/program-fit";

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

export const Route = createFileRoute("/api/v1/user/onboarding")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const token = (request.headers.get("authorization") ?? "").split(" ")[1] ?? "";

        const body = await validateBody(request, onboardingSubmissionSchema);
        const fit = calculateProgramFit(body);

        const supabase = userScopedClient(token);
        const { data, error } = await supabase
          .from("user_profiles")
          .upsert(
            {
              user_id: user.id,
              goal: body.goal,
              experience_level: body.experienceLevel,
              equipment: body.equipment,
              age: body.age,
              height_cm: body.heightCm,
              current_weight_kg: body.currentWeightKg,
              target_weight_kg: body.targetWeightKg,
              activity_level: body.activityLevel,
              bmr: fit.bmr,
              tdee: fit.tdee,
              target_kcal: fit.targetKcal,
              protein_g: fit.protein,
              carbs_g: fit.carbs,
              fat_g: fit.fat,
              is_onboarded: true,
            },
            { onConflict: "user_id" },
          )
          .select()
          .single();

        if (error || !data)
          throw AppError.badRequest(error?.message ?? "Could not save your profile");

        return {
          profile: {
            userId: data.user_id,
            goal: data.goal,
            experienceLevel: data.experience_level,
            equipment: data.equipment,
            age: data.age,
            heightCm: Number(data.height_cm),
            currentWeightKg: Number(data.current_weight_kg),
            targetWeightKg: Number(data.target_weight_kg),
            activityLevel: data.activity_level,
            bmr: data.bmr,
            tdee: data.tdee,
            targetKcal: data.target_kcal,
            protein: data.protein_g,
            carbs: data.carbs_g,
            fat: data.fat_g,
            isOnboarded: data.is_onboarded,
            updatedAt: data.updated_at,
          },
        };
      }),
    },
  },
});
