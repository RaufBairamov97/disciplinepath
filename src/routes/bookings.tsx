import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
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
import { apiClient } from "@/lib/api/client";
import { useAuth } from "@/lib/auth-context";
import {
  DAYS_OFF,
  downloadCalendarFile,
  isOpen,
  PLACES,
  sessionsInMonth,
  TRAINING_TIMES,
  useAnswerBooking,
  useBookings,
  useCancelBooking,
  useFullSessions,
  useRequestBooking,
  type Booking,
  type BookingAnswer,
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

const formatDay = (at: string | Date) =>
  new Date(at).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
const formatTime = (at: string | Date) =>
  new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(":00", "");

/** The chosen day at one of the TRAINING_TIMES. */
function atTime(day: Date, time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const at = new Date(day);
  at.setHours(hours, minutes, 0, 0);
  return at;
}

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
        disabled={[{ before: new Date() }, { dayOfWeek: DAYS_OFF }]}
        showOutsideDays={false}
        className="w-full p-0 text-base [--cell-size:2.9rem] [&_button[data-selected-single=true]]:rounded-full! [&_button[data-selected-single=true]]:font-bold"
        classNames={{ root: "w-full" }}
      />

      <div role="group" aria-label="Time" className="grid grid-cols-3 gap-2">
        {TRAINING_TIMES.map((option) => {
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

      <ChoiceRow label="Where" options={PLACES} value={place} onPick={pickPlace} />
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

function Place({ location }: { location: string }) {
  return (
    <a
      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.replace(/^(Gym|Court|Home): /, ""))}`}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-11 items-center break-words text-muted-foreground underline underline-offset-4"
    >
      {location}
    </a>
  );
}

function CoachBookings({ userId }: { userId: string | undefined }) {
  const bookings = useBookings(userId);
  const answer = useAnswerBooking(userId);
  const roster = useQuery({
    queryKey: ["coach", "clients"],
    queryFn: async () =>
      (
        await apiClient.get<{ data: { clients: { id: string; name: string }[] } }>(
          "/v1/coach/clients",
        )
      ).data.clients,
    enabled: Boolean(userId),
    staleTime: 60_000,
  });
  const nameFor = (id: string) => roster.data?.find((c) => c.id === id)?.name ?? "Client";

  if (bookings.isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (bookings.isError) {
    return (
      <p className="text-muted-foreground">
        Sessions could not load. Refresh the page to try again.
      </p>
    );
  }

  const now = Date.now();
  const open = bookings.data!.filter((b) => isOpen(b) && new Date(b.ends_at).getTime() > now);
  const confirmed = open.filter((b) => b.status === "confirmed");
  const requested = open.filter((b) => b.status === "requested");
  const send = (id: string, status: BookingAnswer) =>
    answer.mutate(
      { id, status },
      {
        onSuccess: () => toast.success(`Session ${status}.`),
        onError: (error) => toast.error(error.message),
      },
    );

  return (
    <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
      <section>
        <h2 className="dp-wide text-xl">Requests</h2>
        <SessionList
          bookings={requested}
          empty="No requests right now."
          note={(startsAt) => {
            const names = confirmed
              .filter((b) => b.starts_at === startsAt)
              .map((b) => nameFor(b.client_id));
            return names.length === 2 ? "Full" : names.length === 1 ? `${names[0]} is in` : null;
          }}
          row={(booking) => (
            <>
              <p className="min-w-0 flex-1 truncate font-semibold">{nameFor(booking.client_id)}</p>
              <button
                type="button"
                className={cn(SOFT_BUTTON, "min-h-12 w-20")}
                disabled={answer.isPending}
                aria-label={`No to ${nameFor(booking.client_id)}`}
                onClick={() => send(booking.id, "declined")}
              >
                No
              </button>
              <button
                type="button"
                className={cn(MAIN_BUTTON, "min-h-12 w-20 text-base")}
                disabled={answer.isPending}
                aria-label={`Yes to ${nameFor(booking.client_id)}`}
                onClick={() => send(booking.id, "confirmed")}
              >
                Yes
              </button>
            </>
          )}
        />
      </section>
      <section>
        <h2 className="dp-wide text-xl">Coming up</h2>
        <SessionList
          bookings={confirmed}
          empty="Nothing booked yet."
          row={(booking) => (
            <>
              <p className="min-w-0 flex-1 truncate font-semibold">{nameFor(booking.client_id)}</p>
              <button
                type="button"
                className={cn(SOFT_BUTTON, "min-h-12 w-24")}
                disabled={answer.isPending}
                aria-label={`Cancel ${nameFor(booking.client_id)}`}
                onClick={() => {
                  if (window.confirm(`Cancel this session with ${nameFor(booking.client_id)}?`))
                    send(booking.id, "cancelled");
                }}
              >
                Cancel
              </button>
            </>
          )}
        />
      </section>
    </div>
  );
}

/** Sessions grouped by time, so two people sharing one show up together. */
function SessionList({
  bookings,
  empty,
  note,
  row,
}: {
  bookings: Booking[];
  empty: string;
  note?: (startsAt: string) => string | null;
  row: (booking: Booking) => React.ReactNode;
}) {
  if (bookings.length === 0) return <p className="mt-3 text-muted-foreground">{empty}</p>;
  const times = [...new Set(bookings.map((b) => b.starts_at))];
  return (
    <ul className="mt-2 divide-y divide-border">
      {times.map((startsAt) => {
        const extra = note?.(startsAt);
        return (
          <li key={startsAt} className="py-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-lg font-semibold">
                {formatDay(startsAt)}, {formatTime(startsAt)}
              </p>
              {extra && <p className="text-sm text-muted-foreground">{extra}</p>}
            </div>
            {bookings
              .filter((b) => b.starts_at === startsAt)
              .map((booking) => (
                <div key={booking.id} className="mt-3">
                  <div className="flex items-center gap-2">{row(booking)}</div>
                  <Place location={booking.location} />
                </div>
              ))}
          </li>
        );
      })}
    </ul>
  );
}
