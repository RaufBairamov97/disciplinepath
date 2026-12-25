/**
 * POST   /api/v1/users/push-token — register (or refresh) a device token.
 * DELETE /api/v1/users/push-token — deactivate a device token on sign-out.
 *
 * Tokens are stored per user under row-level security, so a caller can only
 * ever read or write their own devices.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { authenticateToken } from "@/lib/api/auth.server";
import { bearerToken, userScopedClient } from "@/lib/api/supabase.server";
import { validateBody } from "@/lib/api/validate";

const tokenSchema = z.object({
  token: z.string().min(20).max(4096),
  platform: z.enum(["web", "ios", "android"]).default("web"),
});

export const Route = createFileRoute("/api/v1/users/push-token")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const body = await validateBody(request, tokenSchema);
        const supabase = userScopedClient(bearerToken(request));

        const { data, error } = await supabase
          .from("push_tokens")
          .upsert(
            {
              user_id: user.id,
              token: body.token,
              platform: body.platform ?? "web",
              is_active: true,
              last_seen_at: new Date().toISOString(),
            },
            { onConflict: "token" },
          )
          .select("id, platform, is_active")
          .single();

        if (error || !data)
          throw AppError.badRequest(error?.message ?? "Could not register this device");
        return { device: { id: data.id, platform: data.platform, isActive: data.is_active } };
      }),
      DELETE: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const body = await validateBody(request, tokenSchema.pick({ token: true }));
        const supabase = userScopedClient(bearerToken(request));

        const { error } = await supabase
          .from("push_tokens")
          .update({ is_active: false })
          .eq("user_id", user.id)
          .eq("token", body.token);

        if (error) throw AppError.badRequest(error.message);
        return { deactivated: true };
      }),
    },
  },
});
