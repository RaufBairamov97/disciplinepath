import { createFileRoute } from "@tanstack/react-router";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { authenticateToken } from "@/lib/api/auth.server";

export const Route = createFileRoute("/api/v1/auth/logout")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        // 401s on a missing, invalid or expired token.
        await authenticateToken(request);

        const token = (request.headers.get("authorization") ?? "").split(" ")[1] ?? "";
        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
        if (!url || !key) throw AppError.internal("Auth service is not configured");

        // Revokes the refresh tokens issued for this session.
        const response = await fetch(`${url}/auth/v1/logout?scope=local`, {
          method: "POST",
          headers: { apikey: key, Authorization: `Bearer ${token}` },
        });

        if (!response.ok && response.status !== 204) {
          throw AppError.badRequest("Could not revoke the session");
        }

        return { revoked: true };
      }),
    },
  },
});
