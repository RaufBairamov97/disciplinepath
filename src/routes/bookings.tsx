import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { toast } from "sonner";
import { AppShell, EmptyState, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { CoachingLocked, SampleRows } from "@/components/dp/coaching-locked";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiClient } from "@/lib/api/client";
import { useAuth } from "@/lib/auth-context";
import {
  useAnswerBooking,
  sessionsInMonth,
  useBookings,
  useCancelBooking,
  useRequestBooking,
  type Booking,
  type BookingAnswer,
} from "@/lib/bookings";
import { usePlanAccess } from "@/lib/coaching";
import { useDP } from "@/lib/dp-store";
import { BOOKING_MIN, SESSIONS_PER_MONTH } from "@/lib/plans";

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

const LENGTHS = [30, 60, 90] as const;
const STATUS_LABEL: Record<string, string> = {
  requested: "Waiting for an answer",
  confirmed: "Confirmed",
  declined: "Declined",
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
      <p className="dp-kicker">In person</p>
      <h1 className="dp-display text-3xl font-black uppercase tracking-tight">
        {isCoach ? "Bookings" : "Book a session"}
      </h1>
      <div className="mt-6">
        {isCoach ? <CoachBookings userId={user?.id} /> : <ClientBookings userId={user?.id} />}
      </div>
    </AppShell>
  );
}

function ClientBookings({ userId }: { userId: string | undefined }) {
  const access = usePlanAccess(BOOKING_MIN);
  const bookings = useBookings(userId);
  const cancel = useCancelBooking();

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {userId && access.isLoading ? (
        <p className="text-sm text-muted-foreground">Checking your plan…</p>
      ) : access.isError ? (
        <p className="text-sm text-muted-foreground">
          Your plan could not be checked. Refresh the page to try again.
        </p>
      ) : access.data ? (
        <RequestForm userId={userId!} bookings={bookings.data ?? []} />
      ) : (
        <CoachingLocked feature="In-person sessions" from={BOOKING_MIN}>
          <SampleRows
            rows={[
              "Saturday, 10:00 am",
              "City Gym, front entrance",
              "Squat form and next month's plan",
              "Confirmed by your coach",
            ]}
          />
        </CoachingLocked>
      )}

      <section>
        <p className="dp-kicker">Your sessions</p>
        <BookingList
          query={bookings}
          empty="Sessions you ask for show up here with your coach's answer."
          actions={(booking) => (
            <Button
              size="sm"
              variant="outline"
              className="mt-3 min-h-11"
              disabled={cancel.isPending}
              onClick={() => {
                if (!window.confirm("Cancel this session?")) return;
                cancel.mutate(booking.id, {
                  onSuccess: () => toast.success("Session cancelled."),
                  onError: () => toast.error("It was not cancelled. Please try again."),
                });
              }}
            >
              Cancel session
            </Button>
          )}
        />
      </section>
    </div>
  );
}

function RequestForm({ userId, bookings }: { userId: string; bookings: Booking[] }) {
  const request = useRequestBooking(userId);
  const [day, setDay] = React.useState<Date | undefined>();
  const [time, setTime] = React.useState("10:00");
  const [minutes, setMinutes] = React.useState<number>(60);
  const [location, setLocation] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const startsAt = React.useMemo(() => {
    const [hours, mins] = time.split(":").map(Number);
    if (!day || hours === undefined || mins === undefined) return null;
    const at = new Date(day);
    at.setHours(hours, mins, 0, 0);
    return at;
  }, [day, time]);

  const used = startsAt ? sessionsInMonth(bookings, startsAt) : 0;
  const full = used >= SESSIONS_PER_MONTH;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startsAt) return;
    if (startsAt.getTime() <= Date.now()) {
      toast.error("That time has already passed. Pick a later one.");
      return;
    }
    request.mutate(
      { startsAt, minutes, location: location.trim(), notes: notes.trim() },
      {
        onSuccess: () => {
          setDay(undefined);
          setNotes("");
          toast.success("Request sent. Your coach confirms it next.");
        },
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-5 border border-border bg-card p-5">
      <div>
        <Label>Day</Label>
        <Calendar
          mode="single"
          selected={day}
          onSelect={setDay}
          disabled={{ before: new Date() }}
          className="mt-2 border border-border [--cell-size:2.5rem]"
        />
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {!startsAt
          ? `Your plan includes ${SESSIONS_PER_MONTH} sessions a month.`
          : full
            ? `You have used all ${SESSIONS_PER_MONTH} sessions for that month. Pick another month.`
            : `${used} of ${SESSIONS_PER_MONTH} sessions used that month.`}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="booking-time">Start time</Label>
          <Input
            id="booking-time"
            type="time"
            step={900}
            required
            className="h-11"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="booking-length">Length</Label>
          <select
            id="booking-length"
            className="h-11 w-full border border-input bg-background px-3 text-sm"
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
          >
            {LENGTHS.map((length) => (
              <option key={length} value={length}>
                {length} minutes
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="booking-location">Where</Label>
        <Input
          id="booking-location"
          required
          minLength={3}
          maxLength={300}
          className="h-11"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Gym name or address"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="booking-notes">What do you want to work on? (optional)</Label>
        <Textarea
          id="booking-notes"
          rows={3}
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <Button
        type="submit"
        className="h-11 w-full font-bold"
        disabled={!startsAt || full || location.trim().length < 3 || request.isPending}
      >
        {request.isPending ? "Sending…" : "Ask for this session"}
      </Button>
    </form>
  );
}

function CoachBookings({ userId }: { userId: string | undefined }) {
  const bookings = useBookings(userId);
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

  return (
    <BookingList
      query={bookings}
      empty="When a client asks for a session, you confirm or decline it here."
      title={(booking) => nameFor(booking.client_id)}
      actions={(booking) => <CoachAnswer booking={booking} coachId={userId} />}
    />
  );
}

function CoachAnswer({ booking, coachId }: { booking: Booking; coachId: string | undefined }) {
  const answer = useAnswerBooking(coachId);
  const [reply, setReply] = React.useState(booking.coach_reply);
  const replyId = `booking-reply-${booking.id}`;

  const send = (status: BookingAnswer) =>
    answer.mutate(
      { id: booking.id, status, reply: reply.trim() },
      {
        onSuccess: () => toast.success(`Session ${status}.`),
        onError: (error) => toast.error(error.message),
      },
    );

  return (
    <div className="mt-3 space-y-2">
      <Label htmlFor={replyId} className="text-xs">
        Message to the client (optional)
      </Label>
      <Input
        id={replyId}
        className="h-11"
        maxLength={1000}
        value={reply}
        onChange={(e) => setReply(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        {booking.status === "requested" ? (
          <>
            <Button
              className="min-h-11 font-bold"
              disabled={answer.isPending}
              onClick={() => send("confirmed")}
            >
              Confirm
            </Button>
            <Button
              variant="outline"
              className="min-h-11"
              disabled={answer.isPending}
              onClick={() => send("declined")}
            >
              Decline
            </Button>
          </>
        ) : (
          <Button
            variant="outline"
            className="min-h-11"
            disabled={answer.isPending}
            onClick={() => {
              if (window.confirm("Cancel this confirmed session?")) send("cancelled");
            }}
          >
            Cancel session
          </Button>
        )}
      </div>
    </div>
  );
}

function BookingList({
  query,
  empty,
  title,
  actions,
}: {
  query: ReturnType<typeof useBookings>;
  empty: string;
  title?: (booking: Booking) => string;
  actions: (booking: Booking) => React.ReactNode;
}) {
  if (query.isLoading) return <p className="mt-3 text-sm text-muted-foreground">Loading…</p>;
  if (query.isError) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        Sessions could not load. Refresh the page to try again.
      </p>
    );
  }
  const now = Date.now();
  const isOpen = (b: Booking) =>
    (b.status === "requested" || b.status === "confirmed") && new Date(b.ends_at).getTime() > now;
  const all = query.data ?? [];
  // Open sessions first, soonest at the top; then the rest, newest first.
  const bookings = [...all.filter(isOpen).reverse(), ...all.filter((b) => !isOpen(b))];
  if (bookings.length === 0) {
    return (
      <div className="mt-3">
        <EmptyState title="No sessions yet" body={empty} />
      </div>
    );
  }

  return (
    <ul className="mt-3 space-y-3">
      {bookings.map((booking) => (
        <li key={booking.id} className="border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">
              {title && `${title(booking)} · `}
              {new Date(booking.starts_at).toLocaleString([], {
                weekday: "short",
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
            <Badge variant={booking.status === "confirmed" ? "default" : "outline"}>
              {STATUS_LABEL[booking.status] ?? booking.status}
            </Badge>
          </div>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.location)}`}
            target="_blank"
            rel="noreferrer"
            className="mt-2 flex min-h-11 w-fit items-center gap-1 text-sm underline underline-offset-4"
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden /> {booking.location}
          </a>
          {booking.notes && <p className="whitespace-pre-line text-sm">{booking.notes}</p>}
          {booking.coach_reply && (
            <p className="mt-3 whitespace-pre-line border-l-2 border-foreground pl-3 text-sm">
              <span className="dp-kicker block">Coach</span>
              {booking.coach_reply}
            </p>
          )}
          {isOpen(booking) && actions(booking)}
        </li>
      ))}
    </ul>
  );
}
