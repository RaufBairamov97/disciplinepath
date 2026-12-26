/**
 * POST /api/public/cron/daily-reminders
 *
 * Runs once a day (netlify/functions/daily-reminders.mts). Reminds people of
 * today's workout: only on a training day, only when it is not done yet, and
 * only while they still open the app. Rest days stay quiet.
 *
 * The caller must send our own secret in `x-cron-secret`.
 */
import { createFileRoute } from "@tanstack/react-router";
import { AppError } from "@/lib/api/app-error";
import { withApi } from "@/lib/api/handler.server";
import { serviceClient } from "@/lib/api/supabase.server";
import { logger } from "@/lib/api/logger.server";
import { isCronSecret, sendAll, type Outgoing } from "@/lib/api/push.server";
import { readWorkouts, workoutsInWeek } from "@/lib/coach-plan";
import { ASSESSMENT_COLUMNS, toOnboarding, type AssessmentRow } from "@/lib/assessment-row";
import { dayKey, daysBetween } from "@/lib/gamification";
import { COACHING_MIN } from "@/lib/plans";
import { nextSession } from "@/lib/training-week";

/** After this many quiet days we stop asking. */
const GIVE_UP_AFTER = 14;
const PEOPLE_AT_ONCE = 100;

export const Route = createFileRoute("/api/public/cron/daily-reminders")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: withApi(async ({ request }) => {
        if (!isCronSecret(request.headers.get("x-cron-secret"))) {
          throw AppError.unauthorized("Invalid cron secret");
        }
        const supabase = serviceClient();
        const now = new Date();
        const today = dayKey(now);

        const { data: devices, error } = await supabase
          .from("push_tokens")
          .select("id, token, user_id, last_seen_at")
          .eq("is_active", true)
          .limit(2000);
        if (error) throw AppError.internal("Could not read the devices");

        const outgoing: Outgoing[] = [];
        const people = [...new Set(devices.map((device) => device.user_id))];
        for (let i = 0; i < people.length; i += PEOPLE_AT_ONCE) {
          const some = people.slice(i, i + PEOPLE_AT_ONCE);
          const [members, answers, plans, profiles] = await Promise.all([
            supabase
              .from("member_plans")
              .select("user_id, monthly_amount, valid_until")
              .in("user_id", some),
            supabase
              .from("assessments")
              .select(`user_id, ${ASSESSMENT_COLUMNS}`)
              .in("user_id", some),
            supabase.from("client_plans").select("client_id, workout_plan").in("client_id", some),
            supabase
              .from("user_profiles")
              .select("user_id, current_streak, last_active_date")
              .in("user_id", some),
          ]);
          if (members.error || answers.error || plans.error || profiles.error) {
            throw AppError.internal("Could not read the plans");
          }

          for (const { user_id, ...answer } of answers.data) {
            const member = members.data.find((row) => row.user_id === user_id);
            if (!member || (member.valid_until && new Date(member.valid_until) < now)) continue;

            const saved = plans.data.find((row) => row.client_id === user_id)?.workout_plan;
            const { sessions } = workoutsInWeek(
              readWorkouts(member.monthly_amount >= COACHING_MIN ? saved : null),
              toOnboarding(answer as AssessmentRow),
              0,
              now,
            );
            const next = nextSession(sessions, now);
            if (!next?.today) continue;

            const mine = devices.filter((device) => device.user_id === user_id);
            const profile = profiles.data.find((row) => row.user_id === user_id);
            const trained = profile?.last_active_date;
            if (trained && daysBetween(trained, today) <= 0) continue;
            const lastSign = [
              trained,
              ...mine.map((device) => dayKey(new Date(device.last_seen_at))),
            ]
              .filter((day): day is string => Boolean(day))
              .sort()
              .at(-1);
            if (!lastSign || daysBetween(lastSign, today) > GIVE_UP_AFTER) continue;

            const onStreak = trained && daysBetween(trained, today) === 1;
            const message = {
              kind: "train",
              workout: next.session.title,
              minutes: next.session.minutes,
              streak: onStreak ? (profile?.current_streak ?? 0) : 0,
            } as const;
            outgoing.push(...mine.map(({ id, token }) => ({ id, token, message })));
          }
        }

        const summary = { date: today, devices: devices.length, ...(await sendAll(outgoing)) };
        logger.info("cron.daily_reminders", summary);
        return summary;
      }),
    },
  },
});
