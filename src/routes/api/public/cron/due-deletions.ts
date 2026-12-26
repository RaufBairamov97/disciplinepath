/**
 * POST /api/public/cron/due-deletions — deletes the accounts whose paid month
 * is over. Runs once a day (netlify/functions/daily-jobs.mts). The caller
 * must send our own secret in `x-cron-secret`.
 */
import { createFileRoute } from "@tanstack/react-router";
import { deleteDueAccounts } from "@/lib/api/accounts.server";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { logger } from "@/lib/api/logger.server";
import { isCronSecret } from "@/lib/api/push.server";

export const Route = createFileRoute("/api/public/cron/due-deletions")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        if (!isCronSecret(request.headers.get("x-cron-secret"))) {
          throw AppError.unauthorized("Invalid cron secret");
        }
        const count = await deleteDueAccounts();
        logger.info("cron.due_deletions", count);
        return count;
      }),
    },
  },
});
