/**
 * POST /api/v1/exercises/substitutes
 *
 * Returns alternative exercises that hit the same primary muscle group and
 * only need equipment the user has. Falls back to the saved profile when the
 * request does not override equipment / experience.
 */
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { authenticateToken } from "@/lib/api/auth.server";
import { validateBody } from "@/lib/api/validate";
import {
  findSubstitutes,
  getExercise,
  substitutesRequestSchema,
  type ExperienceId,
  type GoalId,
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

export const Route = createFileRoute("/api/v1/exercises/substitutes")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        await authenticateToken(request);
        const token = (request.headers.get("authorization") ?? "").split(" ")[1] ?? "";
        const body = await validateBody(request, substitutesRequestSchema);

        if (!getExercise(body.exerciseId)) {
          throw AppError.notFound("Unknown exercise");
        }

        let equipment = body.equipment ?? null;
        let experienceLevel = body.experienceLevel as ExperienceId | undefined;
        let goal: GoalId | undefined;

        if (!equipment || !experienceLevel) {
          const supabase = userScopedClient(token);
          const { data } = await supabase
            .from("user_profiles")
            .select("goal, experience_level, equipment")
            .maybeSingle();
          equipment ??= data?.equipment ?? ["bodyweight"];
          experienceLevel ??= (data?.experience_level as ExperienceId) ?? "beginner";
          goal = data?.goal as GoalId | undefined;
        }

        const substitutes = findSubstitutes({
          exerciseId: body.exerciseId,
          equipment: equipment ?? ["bodyweight"],
          experienceLevel: experienceLevel ?? "beginner",
          goal,
          limit: body.limit ?? 5,
        });

        return { exerciseId: body.exerciseId, substitutes };
      }),
    },
  },
});
