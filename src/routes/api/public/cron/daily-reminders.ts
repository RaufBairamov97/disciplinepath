/**
 * POST /api/public/cron/daily-reminders
 *
 * Scheduled job: sends one daily workout reminder / motivational call-to-action
 * per registered device, tailored to the user's recent activity pattern.
 *
 * Caller authentication: a shared secret in the `x-cron-secret` header
 * (LOVABLE_CRON_SECRET). The route is public only in the routing sense — an
 * unsigned request is rejected before any data is read.
 */
import { createFileRoute } from "@tanstack/react-router";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { serviceClient } from "@/lib/api/supabase.server";
import { logger } from "@/lib/api/logger.server";
import { sendPush, pushConfigured } from "@/lib/api/push.server";
import { dayKey, daysBetween } from "@/lib/gamification";

type Reminder = { title: string; body: string };

function reminderFor(input: {
  lastActiveDate: string | null;
  currentStreak: number;
  today: string;
  quote: string | null;
}): Reminder | null {
  const { lastActiveDate, currentStreak, today, quote } = input;
  const gap = lastActiveDate ? daysBetween(lastActiveDate, today) : Number.POSITIVE_INFINITY;

  // Already trained today — no nagging.
  if (gap === 0) return null;

  if (gap === 1 && currentStreak > 0) {
    return {
      title: `${currentStreak}-day streak on the line`,
      body: quote ?? "One session keeps it alive. Show up, sign in, get to work.",
    };
  }
  if (gap <= 3) {
    return {
      title: "Today counts",
      body: quote ?? "Your session is ready. Discipline beats motivation.",
    };
  }
  return {
    title: "Restart the streak",
    body: quote ?? "No guilt, just the next rep. Open DP and log one session.",
  };
}

export const Route = createFileRoute("/api/public/cron/daily-reminders")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        const secret = process.env["DP_CRON_SECRET"] ?? process.env["LOVABLE_CRON_SECRET"];
        if (!secret) throw AppError.internal("Reminder job is not configured");
        if (request.headers.get("x-cron-secret") !== secret) {
          throw AppError.unauthorized("Invalid cron secret");
        }

        const supabase = serviceClient();
        const today = dayKey();

        const { data: quoteRow } = await supabase
          .from("motivational_quotes")
          .select("quote_text")
          .eq("is_active", true)
          .limit(1)
          .maybeSingle();
        const quote = quoteRow?.quote_text ?? null;

        const { data: devices, error } = await supabase
          .from("push_tokens")
          .select("token, user_id")
          .eq("is_active", true)
          .limit(2000);
        if (error) throw AppError.internal(error.message);

        const userIds = [...new Set((devices ?? []).map((d) => d.user_id))];
        const { data: profiles } = await supabase
          .from("user_profiles")
          .select("user_id, current_streak, last_active_date")
          .in("user_id", userIds.length ? userIds : ["00000000-0000-0000-0000-000000000000"]);

        const byUser = new Map((profiles ?? []).map((p) => [p.user_id, p]));
        let sent = 0;
        let skipped = 0;
        let failed = 0;
        const staleTokens: string[] = [];

        for (const device of devices ?? []) {
          const profile = byUser.get(device.user_id);
          const reminder = reminderFor({
            lastActiveDate: profile?.last_active_date ?? null,
            currentStreak: profile?.current_streak ?? 0,
            today,
            quote,
          });
          if (!reminder) {
            skipped += 1;
            continue;
          }

          const result = await sendPush({
            token: device.token,
            title: reminder.title,
            body: reminder.body,
            data: { path: "/dashboard" },
          });
          if (result.status === "sent") sent += 1;
          else if (result.status === "stale") staleTokens.push(device.token);
          else if (result.status === "failed") failed += 1;
          else skipped += 1;
        }

        if (staleTokens.length) {
          await supabase.from("push_tokens").update({ is_active: false }).in("token", staleTokens);
        }

        const summary = {
          date: today,
          devices: devices?.length ?? 0,
          sent,
          skipped,
          failed,
          deactivated: staleTokens.length,
          pushConfigured: pushConfigured(),
        };
        logger.info("cron.daily_reminders", summary);
        return summary;
      }),
    },
  },
});
