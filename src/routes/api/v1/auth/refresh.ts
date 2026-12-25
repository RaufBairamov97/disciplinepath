import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { createAuthClient, sessionPayload, userPayload } from "@/lib/api/auth.server";

const refreshSchema = z.object({
  refreshToken: z.string().min(10, "Refresh token is required").max(2048),
});

export const Route = createFileRoute("/api/v1/auth/refresh")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        const parsed = refreshSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          throw AppError.validation("Invalid refresh payload", parsed.error.flatten());
        }

        const supabase = createAuthClient();
        // Rotation: the old refresh token is revoked and a new pair is issued.
        const { data, error } = await supabase.auth.refreshSession({
          refresh_token: parsed.data.refreshToken,
        });

        if (error || !data.session) {
          throw AppError.unauthorized("Refresh token is invalid or has been revoked");
        }

        return { user: userPayload(data.user), session: sessionPayload(data.session) };
      }),
    },
  },
});
