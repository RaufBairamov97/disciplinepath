import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CalendarCheck,
  CalendarPlus,
  ChevronRight,
  MessageSquare,
  NotebookPen,
  Settings,
  Users,
} from "lucide-react";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { ClientsToPickUp } from "@/components/dp/coach-handover";
import { CoachCalendar, CoachRequests, useRoster } from "@/components/dp/coach-sessions";
import { HomeTile } from "@/components/dp/home-parts";
import { useAuth } from "@/lib/auth-context";
import { useBookings } from "@/lib/bookings";
import { useUnreadMessages } from "@/lib/use-messaging";

export const Route = createFileRoute("/coach")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Coach home — DP" },
      { name: "description", content: "What needs your answer today." },
    ],
  }),
  component: CoachHome,
});

function CoachHome() {
  const { ready, allowed, state } = useDPGate({ requireRole: "coach", requireFunnel: false });
  const { user } = useAuth();
  const roster = useRoster(user?.id);
  const bookings = useBookings(user?.id);
  const unread = useUnreadMessages(user?.id).data ?? 0;

  if (!ready || !allowed) return <LoadingScreen />;

  const clients = roster.data ?? [];
  const checkIns = clients.reduce((sum, c) => sum + c.checkInsToReview, 0);
  const notes = clients.reduce((sum, c) => sum + c.pendingNoteCount, 0);
  const now = Date.now();
  const requests = (bookings.data ?? []).filter(
    (b) => b.status === "requested" && new Date(b.ends_at).getTime() > now,
  ).length;

  const waiting = checkIns + notes + requests + unread;
  const loaded = roster.isSuccess && bookings.isSuccess;
  // Opens the first client who is waiting, not the top of the list.
  const clientWith = (key: "checkInsToReview" | "pendingNoteCount") => {
    const client = clients.find((c) => c[key] > 0);
    return client
      ? { to: "/clients" as const, search: { client: client.id } }
      : { to: "/clients" as const };
  };
  const status = (count: number, one: string, many: string) =>
    !loaded ? "" : count === 0 ? "All done" : `${count} ${count === 1 ? one : many}`;

  return (
    <AppShell>
      <h1 className="dp-wide text-3xl">Hi, {firstName(state.user?.name)}</h1>
      <p className="mt-2 text-lg text-muted-foreground" aria-live="polite">
        {roster.isError || bookings.isError
          ? "Some of this could not load. Refresh to try again."
          : !loaded
            ? "Loading…"
            : waiting === 0
              ? "Nobody is waiting on you."
              : `${waiting} ${waiting === 1 ? "thing needs" : "things need"} you`}
      </p>

      <nav aria-label="Home" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <HomeTile
          icon={Users}
          name="Clients"
          status={roster.isSuccess ? `${clients.length} in total` : ""}
          link={{ to: "/clients" }}
        />
        <HomeTile
          icon={CalendarPlus}
          name="Bookings"
          status={status(requests, "request", "requests")}
          waiting={requests}
          link={{ to: "/bookings" }}
        />
        <HomeTile
          icon={CalendarCheck}
          name="Check-ins"
          status={status(checkIns, "to answer", "to answer")}
          waiting={checkIns}
          link={clientWith("checkInsToReview")}
        />
        <HomeTile
          icon={NotebookPen}
          name="Comments"
          status={status(notes, "to answer", "to answer")}
          waiting={notes}
          link={clientWith("pendingNoteCount")}
        />
        <HomeTile
          icon={MessageSquare}
          name="Chat"
          status={unread ? `${unread} new` : "Nothing new"}
          waiting={unread}
          link={{ to: "/messages" }}
        />
        <HomeTile
          icon={Settings}
          name="Settings"
          status="Your account"
          link={{ to: "/settings" }}
        />
      </nav>

      <div className="mt-12 grid gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="space-y-12">
          <ClientsToPickUp userId={user?.id} />
          <CoachRequests userId={user?.id} />
          <section>
            <h2 className="dp-wide text-xl">Your people</h2>
            {roster.isSuccess && clients.length === 0 && (
              <p className="mt-3 text-muted-foreground">Nobody yet.</p>
            )}
            <ul className="mt-2 divide-y divide-border">
              {clients.map((client) => {
                const fresh = client.checkInsToReview + client.pendingNoteCount;
                return (
                  <li key={client.id}>
                    <Link
                      to="/clients"
                      search={{ client: client.id }}
                      className="flex min-h-18 items-center gap-4 py-3 focus-visible:outline-2"
                    >
                      <span
                        aria-hidden
                        className="dp-wide flex size-12 shrink-0 items-center justify-center rounded-full bg-black text-lg uppercase text-gold"
                      >
                        {client.name.slice(0, 1)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span translate="no" className="block truncate font-semibold">
                          {client.name}
                        </span>
                        <span className="block text-sm text-muted-foreground">
                          {client.monthlyAmount ? `$${client.monthlyAmount} a month` : "No plan"}
                        </span>
                      </span>
                      {fresh > 0 && (
                        <span className="rounded-full bg-black px-3 py-1 text-sm font-bold text-gold">
                          {fresh} new
                        </span>
                      )}
                      <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
        <CoachCalendar userId={user?.id} />
      </div>
    </AppShell>
  );
}

const firstName = (name: string | undefined) => name?.split(/[\s@]/)[0] || "Coach";
