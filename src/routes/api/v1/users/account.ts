/**
 * DELETE /api/v1/users/account — deletes the signed-in client's own account.
 *
 * The order matters. The plan ends first: if Stripe does not confirm, nothing
 * is deleted, so nobody keeps paying for an account that is gone. Every step
 * can be repeated, so trying again after a failure is safe.
 *
 * What stays: the signed form, without its link to an account, and Stripe's
 * own payment records.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AppError } from "@/lib/api/app-error";
import { authenticateToken } from "@/lib/api/auth.server";
import { endAllPlans } from "@/lib/api/billing.server";
import { withApi } from "@/lib/api/handler.server";
import { notify } from "@/lib/api/push.server";
import { serviceClient } from "@/lib/api/supabase.server";
import { validateBody } from "@/lib/api/validate";
import { PHOTO_BUCKET } from "@/lib/photo-bucket";
import { getStripe } from "@/lib/stripe.server";

/** Photos are not part of the database, so they have to go one by one. */
async function deletePhotos(supabase: ReturnType<typeof serviceClient>, userId: string) {
  const bucket = supabase.storage.from(PHOTO_BUCKET);
  const inside = async (folder: string) => {
    const { data, error } = await bucket.list(folder, { limit: 1000 });
    if (error) throw AppError.internal("Could not find the photos");
    return data.map(({ name }) => `${folder}/${name}`);
  };
  // A folder is gone once its photos are, so this ends when none are left.
  for (let checkIns = await inside(userId); checkIns.length; checkIns = await inside(userId)) {
    const photos: string[] = [];
    for (const checkIn of checkIns) photos.push(...(await inside(checkIn)));
    const { data, error } = await bucket.remove(photos.length ? photos : checkIns);
    if (error || data.length === 0) throw AppError.internal("Could not delete the photos");
  }
}

export const Route = createFileRoute("/api/v1/users/account")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      DELETE: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        await validateBody(request, z.object({ confirm: z.literal("DELETE") }));
        const supabase = serviceClient();

        const roles = await supabase.from("user_roles").select("role").eq("user_id", user.id);
        if (roles.error) throw AppError.internal("Could not check the account");
        if (roles.data.some(({ role }) => role !== "client")) {
          // Their clients, notes and plans would lose their coach.
          throw AppError.forbidden("A coach account can't be deleted here");
        }

        if (user.email) await endAllPlans(getStripe(), { id: user.id, email: user.email });

        await deletePhotos(supabase, user.id);

        const [coaches, sessions] = await Promise.all([
          supabase.from("client_coaches").select("coach_id").eq("client_id", user.id),
          supabase
            .from("session_bookings")
            .select("id")
            .eq("client_id", user.id)
            .in("status", ["requested", "confirmed"])
            .gt("starts_at", new Date().toISOString())
            .limit(1),
        ]);

        // Everything else in the database goes with the account.
        const { error } = await supabase.auth.admin.deleteUser(user.id);
        if (error) throw AppError.internal("Could not delete the account");

        if (sessions.data?.length) {
          await Promise.all(
            (coaches.data ?? []).map(({ coach_id }) =>
              notify(coach_id, { kind: "booking", status: "cancelled" }),
            ),
          );
        }
        return { deleted: true };
      }),
    },
  },
});
