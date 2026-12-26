/** The coach's requests and calendar. On the home screen and the bookings page. */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import type { CoachClient } from "@/components/dp/coach-clients";
import { Choice, MAIN_BUTTON, PLAIN_TEXTAREA, SOFT_BUTTON } from "@/components/dp/plain";
import { Calendar } from "@/components/ui/calendar";
import { apiClient } from "@/lib/api/client";
import {
  atTime,
  formatDay,
  formatTime,
  useAnswerBooking,
  useBookings,
  useCoachHours,
  useSaveCoachHours,
  type Booking,
  type BookingAnswer,
  type CoachHours,
} from "@/lib/bookings";
import { cn } from "@/lib/utils";

export function useRoster(userId: string | undefined) {
  return useQuery({
    queryKey: ["coach", "clients"],
    queryFn: async () =>
      (await apiClient.get<{ data: { clients: CoachClient[] } }>("/v1/coach/clients")).data.clients,
    enabled: Boolean(userId),
    staleTime: 30_000,
  });
}

/** Sessions that are not over yet, with the clients' names and a way to answer. */
function useCoachSessions(userId: string | undefined) {
  const bookings = useBookings(userId);
  const roster = useRoster(userId);
  const answer = useAnswerBooking(userId);
  const open = (bookings.data ?? []).filter((b) => new Date(b.ends_at).getTime() > Date.now());
  return {
    bookings,
    requested: open.filter((b) => b.status === "requested"),
    confirmed: open.filter((b) => b.status === "confirmed"),
    nameFor: (id: string) => roster.data?.find((c) => c.id === id)?.name ?? "Client",
    busy: answer.isPending,
    send: (id: string, status: BookingAnswer, comment = "") =>
      answer.mutate(
        { id, status, comment: comment.trim() },
        {
          onSuccess: () => toast.success(`Session ${status}.`),
          onError: (error) => toast.error(error.message),
        },
      ),
  };
}

type Sessions = ReturnType<typeof useCoachSessions>;

function Loading({ bookings }: { bookings: Sessions["bookings"] }) {
  return (
    <p className="mt-3 text-muted-foreground">
      {bookings.isError ? "Sessions could not load. Refresh the page to try again." : "Loading…"}
    </p>
  );
}

export function CoachRequests({ userId }: { userId: string | undefined }) {
  const sessions = useCoachSessions(userId);
  const { bookings, requested, confirmed, nameFor } = sessions;
  const times = [...new Set(requested.map((b) => b.starts_at))];
  return (
    <section>
      <h2 className="dp-wide text-xl">Requests</h2>
      {!bookings.data ? (
        <Loading bookings={bookings} />
      ) : requested.length === 0 ? (
        <p className="mt-3 text-muted-foreground">No requests right now.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {times.map((startsAt) => {
            const names = confirmed
              .filter((b) => b.starts_at === startsAt)
              .map((b) => nameFor(b.client_id));
            return (
              <li key={startsAt} className="py-5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-lg font-semibold">
                    {formatDay(startsAt)}, {formatTime(startsAt)}
                  </p>
                  {names.length > 0 && (
                    <p className="text-sm text-muted-foreground">
                      {names.length > 1 ? "Full" : `${names[0]} is in`}
                    </p>
                  )}
                </div>
                {requested
                  .filter((b) => b.starts_at === startsAt)
                  .map((booking) => (
                    <Request key={booking.id} booking={booking} sessions={sessions} />
                  ))}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Request({ booking, sessions }: { booking: Booking; sessions: Sessions }) {
  const [comment, setComment] = React.useState<string | null>(null);
  const name = sessions.nameFor(booking.client_id);
  return (
    <div className="mt-3">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate font-semibold">{name}</p>
        <button
          type="button"
          className={cn(SOFT_BUTTON, "size-12 min-h-12 shrink-0 px-0")}
          aria-label={`Add a comment for ${name}`}
          aria-expanded={comment !== null}
          onClick={() => setComment(comment === null ? "" : null)}
        >
          <MessageSquarePlus className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          className={cn(SOFT_BUTTON, "min-h-12 w-20 shrink-0")}
          disabled={sessions.busy}
          aria-label={`No to ${name}`}
          onClick={() => sessions.send(booking.id, "declined", comment ?? "")}
        >
          No
        </button>
        <button
          type="button"
          className={cn(MAIN_BUTTON, "min-h-12 w-20 shrink-0 text-base")}
          disabled={sessions.busy}
          aria-label={`Yes to ${name}`}
          onClick={() => sessions.send(booking.id, "confirmed", comment ?? "")}
        >
          Yes
        </button>
      </div>
      <Place location={booking.location} />
      {comment !== null && (
        <textarea
          rows={2}
          maxLength={500}
          aria-label={`Comment for ${name}`}
          placeholder="Your comment goes with your yes or no"
          className={cn(PLAIN_TEXTAREA, "mt-1")}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      )}
    </div>
  );
}

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Every hour from 5 AM to 11 PM. */
const HOURS = Array.from({ length: 19 }, (_, i) => `${String(i + 5).padStart(2, "0")}:00`);

/** The days and start times clients can pick. */
export function CoachHoursForm({ userId }: { userId: string | undefined }) {
  const saved = useCoachHours(userId);
  const save = useSaveCoachHours(userId);
  const [draft, setDraft] = React.useState<CoachHours | null>(null);
  const hours = draft ?? saved.data;
  if (!hours) return null;

  const toggle = <T,>(list: T[], item: T) =>
    (list.includes(item) ? list.filter((other) => other !== item) : [...list, item]).sort();
  // Times set outside whole hours stay on the list.
  const options = [...new Set([...HOURS, ...hours.times])].sort();

  return (
    <section>
      <h2 className="dp-wide text-xl">Your hours</h2>
      <p className="mt-2 text-muted-foreground">
        Clients can only book these. Sessions are 1 hour.
      </p>
      <div role="group" aria-label="Days" className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">
        {WEEK.map((name, day) => (
          <Choice
            key={name}
            active={hours.days.includes(day)}
            className="min-h-12 px-0"
            onClick={() => setDraft({ ...hours, days: toggle(hours.days, day) })}
          >
            {name}
          </Choice>
        ))}
      </div>
      <div role="group" aria-label="Start times" className="mt-4 grid grid-cols-4 gap-2">
        {options.map((time) => (
          <Choice
            key={time}
            active={hours.times.includes(time)}
            className="min-h-12 px-0 text-sm"
            onClick={() => setDraft({ ...hours, times: toggle(hours.times, time) })}
          >
            {formatTime(atTime(new Date(), time))}
          </Choice>
        ))}
      </div>
      {draft && (
        <button
          type="button"
          className={cn(MAIN_BUTTON, "mt-4")}
          disabled={save.isPending}
          onClick={() =>
            save.mutate(draft, {
              onSuccess: () => {
                setDraft(null);
                toast.success("Your hours are saved.");
              },
              onError: () => toast.error("Your hours were not saved. Please try again."),
            })
          }
        >
          {save.isPending ? "Saving…" : "Save hours"}
        </button>
      )}
    </section>
  );
}

const dayOf = (at: string | Date) => new Date(at).toDateString();

/** Days with sessions carry a gold dot. A tap shows who is coming. */
export function CoachCalendar({ userId }: { userId: string | undefined }) {
  const { bookings, confirmed, nameFor, busy, send } = useCoachSessions(userId);
  const [picked, setPicked] = React.useState<Date | undefined>();
  const [month, setMonth] = React.useState<Date | undefined>();
  const day = picked ?? (confirmed[0] ? new Date(confirmed[0].starts_at) : new Date());
  const that = confirmed.filter((b) => dayOf(b.starts_at) === dayOf(day));
  const times = [...new Set(that.map((b) => b.starts_at))];

  return (
    <section>
      <h2 className="dp-wide text-xl">Calendar</h2>
      {!bookings.data ? (
        <Loading bookings={bookings} />
      ) : (
        <>
          <Calendar
            mode="single"
            required
            selected={day}
            onSelect={setPicked}
            month={month ?? day}
            onMonthChange={setMonth}
            showOutsideDays={false}
            modifiers={{ booked: confirmed.map((b) => new Date(b.starts_at)) }}
            modifiersClassNames={{
              booked:
                "font-bold after:pointer-events-none after:absolute after:bottom-1 after:left-1/2 after:z-20 after:size-2 after:-translate-x-1/2 after:rounded-full after:bg-gold after:ring-1 after:ring-black",
            }}
            className="mt-2 w-full p-0 text-base [--cell-size:2.9rem] [&_button[data-selected-single=true]]:rounded-full!"
            classNames={{ root: "w-full", today: "font-bold underline underline-offset-4" }}
          />
          <h3 className="mt-5 text-lg font-semibold">{formatDay(day)}</h3>
          {times.length === 0 ? (
            <p className="mt-1 text-muted-foreground">No sessions.</p>
          ) : (
            <ul className="divide-y divide-border">
              {times.map((startsAt) => (
                <li key={startsAt} className="py-4">
                  <p className="dp-wide text-lg">{formatTime(startsAt)}</p>
                  {that
                    .filter((b) => b.starts_at === startsAt)
                    .map((booking) => (
                      <div key={booking.id} className="mt-2 flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{nameFor(booking.client_id)}</p>
                          <Place location={booking.location} />
                        </div>
                        <button
                          type="button"
                          className={cn(SOFT_BUTTON, "min-h-12 w-24 shrink-0")}
                          disabled={busy}
                          aria-label={`Cancel ${nameFor(booking.client_id)}`}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Cancel this session with ${nameFor(booking.client_id)}?`,
                              )
                            )
                              send(booking.id, "cancelled");
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    ))}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export function Place({ location }: { location: string }) {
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
