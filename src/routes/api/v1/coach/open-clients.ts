/**
 * Clients whose coach left them for another coach.
 *
 * GET   — the ones this coach can pick up. Only a name and the plan: the rest
 *         opens once they are this coach's client.
 * POST  — pick one up.
 * PATCH — leave own clients for another coach, or keep them after all.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AppError } from "@/lib/api/app-error";
import { authenticateToken } from "@/lib/api/auth.server";
import { withApi } from "@/lib/api/handler.server";
import { requireCoach } from "@/lib/api/messaging.server";
import { notify } from "@/lib/api/push.server";
import { bearerToken, serviceClient, userScopedClient } from "@/lib/api/supabase.server";
import { validateBody } from "@/lib/api/validate";

async function coachFrom(request: Request) {
  const user = await authenticateToken(request);
  const scoped = userScopedClient(bearerToken(request));
  await requireCoach(scoped, user.id);
  return { user, scoped };
}

export const Route = createFileRoute("/api/v1/coach/open-clients")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: withApi(async ({ request }) => {
        const { user } = await coachFrom(request);
        const admin = serviceClient();
        const open = await admin
          .from("client_coaches")
          .select("client_id")
          .not("open_since", "is", null)
          .neq("coach_id", user.id)
          .neq("client_id", user.id)
          .order("open_since")
          .limit(100);
        if (open.error) throw AppError.internal("Could not load the clients");
        const ids = open.data.map((row) => row.client_id);
        if (ids.length === 0) return { clients: [] };
        const [people, plans] = await Promise.all([
          admin.from("profiles").select("id, display_name").in("id", ids),
          admin.from("member_plans").select("user_id, monthly_amount").in("user_id", ids),
        ]);
        if (people.error || plans.error) throw AppError.internal("Could not load the clients");
        return {
          clients: ids.map((id) => ({
            id,
            name: people.data.find((row) => row.id === id)?.display_name?.split("@")[0] || "Client",
            monthlyAmount: plans.data.find((row) => row.user_id === id)?.monthly_amount ?? 0,
          })),
        };
      }),

      POST: withApi(async ({ request }) => {
        const { scoped } = await coachFrom(request);
        const { clientId } = await validateBody(request, z.object({ clientId: z.string().uuid() }));
        const { data: oldCoach, error } = await scoped.rpc("pick_up_client", {
          _client_id: clientId,
        });
        if (error) throw AppError.internal("Could not pick up the client");
        if (!oldCoach) throw AppError.conflict("Another coach already has this client");
        await Promise.all([
          notify(oldCoach, { kind: "client", event: "picked-up" }),
          notify(clientId, { kind: "client", event: "new-coach" }),
        ]);
        return { clientId };
      }),

      PATCH: withApi(async ({ request }) => {
        const { user } = await coachFrom(request);
        const { clientId, open } = await validateBody(
          request,
          // Without a client: all of them.
          z.object({ clientId: z.string().uuid().optional(), open: z.boolean() }),
        );
        const admin = serviceClient();
        let change = admin
          .from("client_coaches")
          .update({ open_since: open ? new Date().toISOString() : null })
          .eq("coach_id", user.id);
        if (clientId) change = change.eq("client_id", clientId);
        const { data, error } = await change.select("client_id");
        if (error) throw AppError.internal("Could not save it");
        if (open && data.length > 0) {
          const { data: coaches } = await admin
            .from("user_roles")
            .select("user_id")
            .eq("role", "coach")
            .neq("user_id", user.id)
            .limit(50);
          await Promise.all(
            (coaches ?? []).map((coach) =>
              notify(coach.user_id, { kind: "client", event: "needs-coach" }),
            ),
          );
        }
        return { changed: data.length };
      }),
    },
  },
});
