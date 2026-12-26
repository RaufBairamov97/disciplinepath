import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Apple,
  CalendarCheck,
  CalendarPlus,
  Check,
  Dumbbell,
  MessageSquare,
  Settings,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { BadgesModal } from "@/components/dp/badges-modal";
import { CoachAssignedCard } from "@/components/dp/coach-note-card";
import { CouldNotLoad, HomeRow, HomeTile, PhotoCard } from "@/components/dp/home-parts";
import { SOFT_BUTTON } from "@/components/dp/plain";
import { FIRST_PHOTO, photosForWeek } from "@/components/dp/sport-photos";
import { useAuth } from "@/lib/auth-context";
import { formatDay, formatTime, isOpen, useBookings } from "@/lib/bookings";
import { useCheckIns, usePlanAccess } from "@/lib/coaching";
import { isTrial, trialDaysLeft } from "@/lib/dp-access";
import { todayKey, useDP } from "@/lib/dp-store";
import { badgeById } from "@/lib/gamification";
import { BOOKING_MIN, COACHING_MIN, NUTRITION_MIN } from "@/lib/plans";
import { DAY_NAMES, isDone } from "@/lib/training-week";
import { dayTargets } from "@/lib/fuel";
import { useMyWorkouts } from "@/lib/use-coach-plan";
import { useFinishWorkout } from "@/lib/use-finish-workout";
import { useUnreadMessages } from "@/lib/use-messaging";
import { useStreak } from "@/lib/use-streak";
import { cn } from "@/lib/utils";
import { dateLocale } from "@/lib/i18n";

export const Route = createFileRoute("/dashboard")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Home — DP" },
      { name: "description", content: "Today's workout, food, chat and bookings." },
      { property: "og:title", content: "Home — DP" },
      { property: "og:description", content: "Today's workout, food, chat and bookings." },
    ],
  }),
  component: ClientHome,
});

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function ClientHome() {
  const { ready, allowed } = useDPGate({ requireRole: "client" });
  const { state } = useDP();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { stats } = useStreak();
  const { finish, isSaving } = useFinishWorkout();
  const [badgesOpen, setBadgesOpen] = React.useState(false);
  const food = usePlanAccess(NUTRITION_MIN).data;
  const coaching = usePlanAccess(COACHING_MIN).data;
  const booking = usePlanAccess(BOOKING_MIN).data;
  const checkIns = useCheckIns(user?.id);
  const bookings = useBookings(user?.id);
  const unread = useUnreadMessages(user?.id).data ?? 0;

  const workouts = useMyWorkouts();

  if (!ready || !allowed || workouts.status === "loading") return <LoadingScreen />;

  const c = state.client;
  const now = new Date();
  const plan = workouts.status === "ready" ? workouts.plan : [];
  const next = workouts.status === "ready" ? workouts.next : null;
  const session = next?.session;
  // "Max strength — Lower" is a big name with a small one.
  const [name, kind] = session?.title.split(" — ") ?? [];
  const photos = photosForWeek(
    plan.map((s) => s.title),
    c.onboarding?.sport,
  );
  const doneToday = next?.today && isDone(c.completedWorkouts, next.session.day, now);
  const startNow = next?.today && !doneToday;

  const eaten = c.food.filter((f) => f.date === todayKey()).reduce((sum, f) => sum + f.kcal, 0);
  const left = c.macros
    ? Math.round(dayTargets(c.macros, c.onboarding, Boolean(next?.today)).kcal - eaten)
    : null;

  const lastCheckIn = checkIns.data?.[0];
  const checkInDue =
    checkIns.isSuccess &&
    (!lastCheckIn || now.getTime() - new Date(lastCheckIn.created_at).getTime() >= WEEK_MS);
  const nextBooking = bookings.data?.find((b) => isOpen(b) && new Date(b.ends_at) > now);
  // What opens a locked button: a bigger plan, or the end of the free week.
  const lockedUntil = (from: number) =>
    isTrial(c.payment) && (c.payment?.amount ?? 0) >= from
      ? "After your free week"
      : `From $${from} a month`;
  const daysLeft = trialDaysLeft(c.payment);

  const markDone = async (day: string) => {
    try {
      const result = await finish(day);
      const badge = result?.unlockedNow[0];
      toast.success(badge ? `New badge: ${badgeById(badge)?.title ?? badge}` : "Well done.");
    } catch {
      toast.error("It was not saved. Please try again.");
    }
  };

  return (
    <AppShell>
      <h1 className="dp-wide text-3xl">Hi, {state.user?.name?.split(/[\s@]/)[0] || "there"}</h1>
      <p className="mt-2 text-lg text-muted-foreground">
        {isTrial(c.payment)
          ? `Free week: ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`
          : now.toLocaleDateString(dateLocale(), {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
      </p>

      <div className="mt-6 grid gap-3 lg:grid-cols-2 lg:gap-5">
        <div className="flex flex-col gap-3">
          {!c.onboarding ? (
            <PhotoCard
              photo={FIRST_PHOTO}
              small="First"
              title="A few questions"
              detail="So your plan fits you."
              button="Start"
              link={{ to: "/onboarding" }}
            />
          ) : workouts.status === "failed" ? (
            <CouldNotLoad onRetry={workouts.retry} />
          ) : (
            next &&
            session && (
              <PhotoCard
                photo={photos[plan.indexOf(session)] ?? FIRST_PHOTO}
                small={
                  next.today
                    ? doneToday
                      ? "Done today"
                      : "Today"
                    : `Rest today. Next: ${DAY_NAMES[session.day]}`
                }
                title={name ?? ""}
                detail={[
                  kind,
                  `about ${session.minutes} min`,
                  `${session.exercises.length} exercises`,
                ]
                  .filter(Boolean)
                  .join(", ")}
                button={startNow ? "Start" : "Look"}
                link={
                  startNow ? { to: "/session", search: { day: session.day } } : { to: "/workouts" }
                }
              />
            )
          )}
          {c.onboarding && startNow && session && (
            <button
              type="button"
              className={cn(SOFT_BUTTON, "min-h-14 gap-2")}
              disabled={isSaving}
              onClick={() => void markDone(session.day)}
            >
              <Check className="size-5" aria-hidden />
              {isSaving ? "Saving…" : "I did it"}
            </button>
          )}
        </div>

        <nav aria-label="Home" className="grid grid-cols-2 gap-3 self-start lg:gap-5">
          <HomeTile
            icon={Dumbbell}
            name="Workout"
            status={`${plan.length} days a week`}
            link={{ to: "/workouts" }}
          />
          <HomeTile
            icon={Apple}
            name="Food"
            status={
              food === false
                ? lockedUntil(NUTRITION_MIN)
                : left === null
                  ? "Your meals"
                  : left >= 0
                    ? `${left.toLocaleString()} calories left`
                    : `${(-left).toLocaleString()} calories over`
            }
            locked={food === false}
            link={{ to: "/nutrition" }}
          />
          <HomeTile
            icon={MessageSquare}
            name="Chat"
            status={
              coaching === false
                ? lockedUntil(COACHING_MIN)
                : unread
                  ? `${unread} new`
                  : "Your coach"
            }
            waiting={unread}
            locked={coaching === false}
            link={{ to: "/messages" }}
          />
          <HomeTile
            icon={CalendarCheck}
            name="Check-in"
            status={
              coaching === false
                ? lockedUntil(COACHING_MIN)
                : checkInDue
                  ? "Send it today"
                  : checkIns.isSuccess
                    ? "Done this week"
                    : "Every week"
            }
            waiting={coaching && checkInDue ? 1 : 0}
            locked={coaching === false}
            link={{ to: "/checkins" }}
          />
          <HomeTile
            icon={CalendarPlus}
            name="Book"
            status={
              nextBooking
                ? `${formatDay(nextBooking.starts_at)}, ${formatTime(nextBooking.starts_at)}${nextBooking.status === "requested" ? " (waiting)" : ""}`
                : booking === false
                  ? lockedUntil(BOOKING_MIN)
                  : "Train in person"
            }
            locked={booking === false && !nextBooking}
            link={{ to: "/bookings" }}
          />
          <HomeTile
            icon={Settings}
            name="Settings"
            status="Your account"
            link={{ to: "/settings" }}
          />
        </nav>
      </div>

      <div className="mt-6">
        <CoachAssignedCard />
      </div>

      <div className="mt-4">
        <HomeRow onClick={() => setBadgesOpen(true)}>
          {stats.currentStreak === 1 ? "1 day" : `${stats.currentStreak} days`} in a row
        </HomeRow>
        {c.onboarding && (
          <HomeRow onClick={() => navigate({ to: "/onboarding" })}>Change my answers</HomeRow>
        )}
      </div>
      <BadgesModal open={badgesOpen} onOpenChange={setBadgesOpen} stats={stats} />
    </AppShell>
  );
}
