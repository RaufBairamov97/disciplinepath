import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import {
  CoachCalendar,
  CoachHoursForm,
  CoachRequests,
  Place,
} from "@/components/dp/coach-sessions";
import { CoachingLocked, SampleRows } from "@/components/dp/coaching-locked";
import {
  BigCheck,
  Choice,
  ChoiceRow,
  MAIN_BUTTON,
  PlainField,
  SOFT_BUTTON,
} from "@/components/dp/plain";
import { Calendar } from "@/components/ui/calendar";
import { useAuth } from "@/lib/auth-context";
import {
  atTime,
  downloadCalendarFile,
  formatDay,
  formatTime,
  isOpen,
  PLACES,
  sessionsInMonth,
  useBookings,
  useCancelBooking,
  useCoachHours,
  useFullSessions,
  useRequestBooking,
  type Booking,
} from "@/lib/bookings";
import { usePlanAccess } from "@/lib/coaching";
import { useDP } from "@/lib/dp-store";
import { BOOKING_MIN, SESSIONS_PER_MONTH } from "@/lib/plans";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/bookings")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Book a session — DP" },
      { name: "description", content: "Book an in-person session with your DP coach." },
    ],
  }),
  component: BookingsPage,
});

const STATUS_LABEL: Record<string, string> = {
  requested: "Waiting",
  confirmed: "Confirmed",
  declined: "Not this time",
  cancelled: "Cancelled",
};

function BookingsPage() {
  const { ready, allowed } = useDPGate();
  const { state } = useDP();
  const { user } = useAuth();
  if (!ready || !allowed) return <LoadingScreen />;
  const isCoach = state.user?.role === "coach";

  return (
    <AppShell>
      <h1 className="dp-wide text-3xl">{isCoach ? "Bookings" : "Book"}</h1>
      <div className="mt-6">
        {isCoach ? <CoachBookings userId={user?.id} /> : <ClientBookings userId={user?.id} />}
      </div>
    </AppShell>
  );
}

function ClientBookings({ userId }: { userId: string | undefined }) {
  const access = usePlanAccess(BOOKING_MIN);
  const bookings = useBookings(userId);

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      {userId && access.isLoading ? (
        <p className="text-muted-foreground">Checking your plan…</p>
      ) : access.isError ? (
        <p className="text-muted-foreground">
          Your plan could not be checked. Refresh the page to try again.
        </p>
      ) : access.data ? (
        <RequestForm userId={userId!} bookings={bookings.data ?? []} />
      ) : (
        <CoachingLocked feature="In-person sessions" from={BOOKING_MIN}>
          <SampleRows rows={["Saturday, 10 AM", "City Gym", "Confirmed", "Add to calendar"]} />
        </CoachingLocked>
      )}
      <MySessions query={bookings} />
    </div>
  );
}

function RequestForm({ userId, bookings }: { userId: string; bookings: Booking[] }) {
  const request = useRequestBooking(userId);
  const fullSessions = useFullSessions(userId);
  const hours = useCoachHours(userId);
  const daysOff = [0, 1, 2, 3, 4, 5, 6].filter((d) => !hours.data?.days.includes(d));
  const [day, setDay] = React.useState<Date | undefined>();
  const [time, setTime] = React.useState("");
  const [place, setPlace] = React.useState<(typeof PLACES)[number] | null>(null);
  const [address, setAddress] = React.useState("");
  const [sent, setSent] = React.useState<{ at: Date; location: string } | null>(null);

  const mine = new Set(bookings.filter(isOpen).map((b) => new Date(b.starts_at).getTime()));
  const isTaken = (at: Date) =>
    at.getTime() <= Date.now() ||
    mine.has(at.getTime()) ||
    Boolean(fullSessions.data?.includes(at.getTime()));

  const startsAt = day && time ? atTime(day, time) : null;
  const used = sessionsInMonth(bookings, day ? atTime(day, time || "12:00") : new Date());
  const full = used >= SESSIONS_PER_MONTH;

  const pickPlace = (next: (typeof PLACES)[number]) => {
    setPlace(next);
    // The same place as last time, so it is typed once.
    const last = [...bookings].reverse().find((b) => b.location.startsWith(`${next}: `));
    setAddress(last ? last.location.slice(next.length + 2) : "");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startsAt || !place) return;
    if (isTaken(startsAt)) {
      toast.error("That time is taken. Pick another one.");
      return;
    }
    const location = `${place}: ${address.trim()}`;
    request.mutate(
      { startsAt, location },
      {
        onSuccess: () => {
          setSent({ at: startsAt, location });
          setDay(undefined);
          setTime("");
        },
        onError: (error) => toast.error(error.message),
      },
    );
  };

  if (sent) {
    return (
      <div className="flex flex-col gap-4 py-8 text-center" role="status">
        <BigCheck />
        <h2 className="dp-wide mt-2 text-3xl">Sent</h2>
        <p className="text-lg text-muted-foreground">
          {formatDay(sent.at)}, {formatTime(sent.at)}
          <br />
          {sent.location}
        </p>
        <p>Your coach answers next.</p>
        <button type="button" className={cn(MAIN_BUTTON, "mt-4")} onClick={() => setSent(null)}>
          Done
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Calendar
        mode="single"
        selected={day}
        onSelect={(next) => {
          setDay(next);
          if (next && time && isTaken(atTime(next, time))) setTime("");
        }}
        disabled={[{ before: new Date() }, { dayOfWeek: daysOff }]}
        showOutsideDays={false}
        className="w-full p-0 text-base [--cell-size:2.9rem] [&_button[data-selected-single=true]]:rounded-full! [&_button[data-selected-single=true]]:font-bold"
        classNames={{ root: "w-full", today: "font-bold underline underline-offset-4" }}
      />

      <div role="group" aria-label="Time" className="grid grid-cols-3 gap-2">
        {(hours.data?.times ?? []).map((option) => {
          const taken = Boolean(day && isTaken(atTime(day, option)));
          return (
            <Choice
              key={option}
              active={time === option}
              disabled={taken}
              className={cn(taken && "text-neutral-400 line-through hover:bg-neutral-100")}
              onClick={() => setTime(option)}
            >
              {formatTime(atTime(new Date(), option))}
            </Choice>
          );
        })}
      </div>

      <ChoiceRow
        label="Where"
        options={PLACES.map((value) => ({ value, label: value === "Home" ? "At home" : value }))}
        value={place}
        onPick={pickPlace}
      />
      {place && (
        <PlainField
          id="booking-location"
          label={place === "Home" ? "Your address" : `Which ${place.toLowerCase()}?`}
          required
          maxLength={200}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          autoComplete={place === "Home" ? "street-address" : "off"}
        />
      )}

      <div>
        <button
          type="submit"
          className={MAIN_BUTTON}
          disabled={!startsAt || !place || !address.trim() || full || request.isPending}
        >
          {request.isPending ? "Sending…" : "Book"}
        </button>
        <p className="mt-3 text-center text-sm text-muted-foreground" aria-live="polite">
          {full
            ? "You have used all your sessions for that month."
            : `${used} of ${SESSIONS_PER_MONTH} sessions used`}
        </p>
      </div>
    </form>
  );
}

function MySessions({ query }: { query: ReturnType<typeof useBookings> }) {
  const cancel = useCancelBooking();
  const now = Date.now();
  const upcoming = (query.data ?? []).filter((b) => new Date(b.ends_at).getTime() > now);

  return (
    <section>
      <h2 className="dp-wide text-xl">Your sessions</h2>
      {query.isError ? (
        <p className="mt-3 text-muted-foreground">
          Sessions could not load. Refresh the page to try again.
        </p>
      ) : upcoming.length === 0 ? (
        <p className="mt-3 text-muted-foreground">{query.isLoading ? "Loading…" : "None yet."}</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {upcoming.map((booking) => (
            <li key={booking.id} className={cn("py-5", !isOpen(booking) && "opacity-60")}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-lg font-semibold">
                  {formatDay(booking.starts_at)}, {formatTime(booking.starts_at)}
                </p>
                <p className="text-sm">{STATUS_LABEL[booking.status] ?? booking.status}</p>
              </div>
              <Place location={booking.location} />
              {booking.coach_reply && (
                <p translate="no" className="mt-1 rounded-2xl bg-muted p-3">
                  {booking.coach_reply}
                </p>
              )}
              {isOpen(booking) && (
                <div className="mt-3 flex gap-2">
                  {booking.status === "confirmed" && (
                    <button
                      type="button"
                      className={cn(SOFT_BUTTON, "min-h-12")}
                      onClick={() => downloadCalendarFile(booking)}
                    >
                      Add to calendar
                    </button>
                  )}
                  <button
                    type="button"
                    className={cn(SOFT_BUTTON, "min-h-12")}
                    disabled={cancel.isPending}
                    onClick={() => {
                      if (!window.confirm("Cancel this session?")) return;
                      cancel.mutate(booking.id, {
                        onSuccess: () => toast.success("Session cancelled."),
                        onError: () => toast.error("It was not cancelled. Please try again."),
                      });
                    }}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CoachBookings({ userId }: { userId: string | undefined }) {
  return (
    <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
      <div className="space-y-12">
        <CoachRequests userId={userId} />
        <CoachHoursForm userId={userId} />
      </div>
      <CoachCalendar userId={userId} />
    </div>
  );
}
