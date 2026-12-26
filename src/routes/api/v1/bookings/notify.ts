/**
 * POST /api/v1/bookings/notify — tells the other person about a booking that
 * was just made, answered or cancelled. What it says comes from the database,
 * never from the caller.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AppError } from "@/lib/api/app-error";
import { authenticateToken } from "@/lib/api/auth.server";
import { withApi } from "@/lib/api/handler.server";
import { notify } from "@/lib/api/push.server";
import { bearerToken, serviceClient, userScopedClient } from "@/lib/api/supabase.server";
import { validateBody } from "@/lib/api/validate";

const JUST_NOW = 2 * 60_000;
const statusSchema = z.enum(["requested", "confirmed", "declined", "cancelled"]);

export const Route = createFileRoute("/api/v1/bookings/notify")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const { id } = await validateBody(request, z.object({ id: z.string().uuid() }));
        // Row-level security: only the client and their coach can read a booking.
        const { data: booking, error } = await userScopedClient(bearerToken(request))
          .from("session_bookings")
          .select("client_id, status, updated_at")
          .eq("id", id)
          .maybeSingle();
        if (error || !booking) throw AppError.notFound("Booking not found");
        if (Date.now() - new Date(booking.updated_at).getTime() > JUST_NOW) return { told: 0 };

        const message = { kind: "booking", status: statusSchema.parse(booking.status) } as const;
        let people = [booking.client_id];
        if (booking.client_id === user.id) {
          const { data: coaches } = await serviceClient()
            .from("client_coaches")
            .select("coach_id")
            .eq("client_id", user.id);
          people = (coaches ?? []).map((row) => row.coach_id);
        }
        await Promise.all(people.map((person) => notify(person, message)));
        return { told: people.length };
      }),
    },
  },
});
