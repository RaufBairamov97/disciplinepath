/**
 * GET  /api/v1/users/streak — current streak, workout count and badges.
 * POST /api/v1/users/streak — record an active day (workout logged or daily
 *      targets hit) and return the recalculated streak plus any new badges.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { withApi } from "@/lib/api/handler.server";
import { authenticateToken } from "@/lib/api/auth.server";
import { bearerToken, userScopedClient } from "@/lib/api/supabase.server";
import { validateBody } from "@/lib/api/validate";
import { dayKey, daysBetween } from "@/lib/gamification";
import { getUserStreak, updateUserStreak } from "@/lib/api/streaks.server";

const activitySchema = z.object({
  activity: z.enum(["workout", "daily-targets"]).default("workout"),
  // The person's own date: at 9 PM in New York it is already tomorrow for the server.
  today: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((day) => Math.abs(daysBetween(dayKey(), day)) <= 1, "Not today")
    .optional(),
});

export const Route = createFileRoute("/api/v1/users/streak")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const supabase = userScopedClient(bearerToken(request));
        return { streak: await getUserStreak(supabase, user.id) };
      }),
      POST: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const body = await validateBody(request, activitySchema);
        const supabase = userScopedClient(bearerToken(request));
        return {
          streak: await updateUserStreak(supabase, user.id, {
            activity: body.activity ?? "workout",
            ...(body.today && { today: body.today }),
          }),
        };
      }),
    },
  },
});
