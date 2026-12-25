import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { createAuthClient, sessionPayload, userPayload } from "@/lib/api/auth.server";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(320),
  password: z.string().min(1, "Password is required").max(128),
});

export const Route = createFileRoute("/api/v1/auth/login")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        const parsed = loginSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          throw AppError.validation("Invalid login payload", parsed.error.flatten());
        }

        const supabase = createAuthClient();
        const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

        // Never reveal which half of the credentials was wrong.
        if (error || !data.session) {
          throw AppError.unauthorized("Invalid email or password");
        }

        return { user: userPayload(data.user), session: sessionPayload(data.session) };
      }),
    },
  },
});
