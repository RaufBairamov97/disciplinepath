/**
 * GET    /api/v1/users/account — when this account will be deleted, if it will.
 * DELETE /api/v1/users/account — deletes it, now or after the paid month.
 * PATCH  /api/v1/users/account — keeps an account that was going to be deleted.
 *
 * Only ever for the signed-in person's own account.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  deleteAccount,
  deleteAccountLater,
  keepAccount,
  pendingDeletion,
} from "@/lib/api/accounts.server";
import { authenticateToken } from "@/lib/api/auth.server";
import { withApi } from "@/lib/api/handler.server";
import { validateBody } from "@/lib/api/validate";

export const Route = createFileRoute("/api/v1/users/account")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: withApi(async ({ request }) => ({
        deletion: await pendingDeletion(await authenticateToken(request)),
      })),
      DELETE: withApi(async ({ request }) => {
        const user = await authenticateToken(request);
        const { when } = await validateBody(
          request,
          z.object({ confirm: z.literal("DELETE"), when: z.enum(["now", "later"]) }),
        );
        if (when === "later") return { deletion: await deleteAccountLater(user) };
        await deleteAccount(user);
        return { deleted: true };
      }),
      PATCH: withApi(async ({ request }) => {
        await keepAccount(await authenticateToken(request));
        return { deletion: null };
      }),
    },
  },
});
