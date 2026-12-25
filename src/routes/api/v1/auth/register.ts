import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { createAuthClient, sessionPayload, userPayload } from "@/lib/api/auth.server";

const registerSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(320),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
  displayName: z.string().trim().min(1).max(60).optional(),
});

export const Route = createFileRoute("/api/v1/auth/register")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        const parsed = registerSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          throw AppError.validation("Invalid registration payload", parsed.error.flatten());
        }

        const supabase = createAuthClient();
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          ...(parsed.data.displayName
            ? { options: { data: { display_name: parsed.data.displayName } } }
            : {}),
        });

        if (error) {
          if (/already registered|already exists/i.test(error.message)) {
            throw AppError.conflict("An account with that email already exists");
          }
          throw AppError.badRequest(error.message);
        }

        return {
          user: userPayload(data.user),
          // Null until the email confirmation link is clicked.
          session: sessionPayload(data.session),
          emailConfirmationRequired: data.session === null,
        };
      }),
    },
  },
});
