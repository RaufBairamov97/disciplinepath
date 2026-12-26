/**
 * GET    /api/v1/users/push-token — the public key a browser signs up with.
 * POST   /api/v1/users/push-token — save this device for the signed-in person.
 * DELETE /api/v1/users/push-token — stop sending to this device.
 *
 * Devices are stored per user under row-level security, so a caller can only
 * ever read or write their own.
 */
import { createFileRoute } from "@tanstack/react-router";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { authenticateToken } from "@/lib/api/auth.server";
import { pushKeys } from "@/lib/api/push.server";
import { bearerToken, userScopedClient } from "@/lib/api/supabase.server";
import { validateBody } from "@/lib/api/validate";
import { deviceSchema, deviceToken } from "@/lib/push-devices";

export const Route = createFileRoute("/api/v1/users/push-token")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: withApi(() => ({ publicKey: pushKeys().publicKey })),
      POST: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const device = await validateBody(request, deviceSchema);
        const { error } = await userScopedClient(bearerToken(request))
          .from("push_tokens")
          .upsert(
            {
              user_id: user.id,
              token: deviceToken(device),
              platform: "web",
              is_active: true,
              last_seen_at: new Date().toISOString(),
            },
            { onConflict: "token" },
          );
        if (error) throw AppError.badRequest("Could not save this device");
        return { saved: true };
      }),
      DELETE: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const device = await validateBody(request, deviceSchema);
        const { error } = await userScopedClient(bearerToken(request))
          .from("push_tokens")
          .delete()
          .eq("user_id", user.id)
          .eq("token", deviceToken(device));
        if (error) throw AppError.badRequest("Could not remove this device");
        return { removed: true };
      }),
    },
  },
});
