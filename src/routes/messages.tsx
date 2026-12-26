import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { z } from "zod";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { ChatPanel, ChatView } from "@/components/dp/chat-panel";
import { useRoster } from "@/components/dp/coach-sessions";
import { CoachingLocked, SampleRows } from "@/components/dp/coaching-locked";
import { useAuth } from "@/lib/auth-context";
import { useCoachingAccess } from "@/lib/coaching";
import { uid, useDP } from "@/lib/dp-store";
import { useEnsureConversation, useUnreadByClient } from "@/lib/use-messaging";

export const Route = createFileRoute("/messages")({
  staticData: { sitemap: false },
  validateSearch: z.object({
    /** For coaches: whose chat is open. */
    client: z.string().uuid().optional().catch(undefined),
  }),
  head: () => ({
    meta: [
      { title: "Chat — DP" },
      { name: "description", content: "Messages between you and your coach." },
      { property: "og:title", content: "Chat — DP" },
      { property: "og:description", content: "Messages between you and your coach." },
    ],
  }),
  component: MessagesPage,
});

function MessagesPage() {
  const { ready, allowed } = useDPGate();
  const { state } = useDP();
  const { isAuthenticated, hasRole } = useAuth();
  const { client } = Route.useSearch();

  if (!ready || !allowed) return <LoadingScreen />;

  const isCoach = hasRole("coach") || hasRole("admin") || state.user?.role === "coach";
  return (
    <AppShell>
      <div className="mx-auto max-w-2xl">
        {!isAuthenticated ? (
          <>
            <h1 className="dp-wide mb-5 text-3xl">Your coach</h1>
            <DemoChat />
          </>
        ) : !isCoach ? (
          <ClientChat />
        ) : client ? (
          <CoachChat key={client} clientId={client} />
        ) : (
          <CoachChatList />
        )}
      </div>
    </AppShell>
  );
}

function ClientChat() {
  const access = useCoachingAccess();
  const conversation = useEnsureConversation({}, access.data === true);
  return (
    <>
      <h1 className="dp-wide mb-5 text-3xl">Your coach</h1>
      {access.data === false ? (
        <CoachingLocked feature="Coach messages">
          <SampleRows
            rows={[
              "You: My knee was sore after the lunges.",
              "Coach: Swap them for step-ups this week and tell me how it feels.",
              "You: Much better, thanks.",
              "Coach: Good. Same weight on Friday.",
            ]}
          />
        </CoachingLocked>
      ) : access.isLoading || conversation.isLoading ? (
        <p className="text-lg text-muted-foreground">Loading…</p>
      ) : conversation.data ? (
        <ChatPanel
          conversationId={conversation.data.id}
          empty="Tell your coach how training is going."
        />
      ) : (
        <p className="text-lg">You don&apos;t have a coach yet. Your chat opens when you do.</p>
      )}
    </>
  );
}

function CoachChatList() {
  const { user } = useAuth();
  const roster = useRoster(user?.id);
  const unread = useUnreadByClient(user?.id).data ?? {};
  // Whoever is waiting for an answer comes first.
  const clients = [...(roster.data ?? [])].sort(
    (a, b) => (unread[b.id] ?? 0) - (unread[a.id] ?? 0) || a.name.localeCompare(b.name),
  );
  return (
    <>
      <h1 className="dp-wide text-3xl">Chat</h1>
      {roster.isLoading ? (
        <p className="mt-5 text-lg text-muted-foreground">Loading…</p>
      ) : roster.isError ? (
        <p className="mt-5 text-lg">
          Your clients could not load. Check your internet and refresh.
        </p>
      ) : clients.length === 0 ? (
        <p className="mt-5 text-lg">No clients yet.</p>
      ) : (
        <ul className="mt-4">
          {clients.map((c) => {
            const count = unread[c.id] ?? 0;
            return (
              <li key={c.id} className="border-b border-border">
                <Link
                  to="/messages"
                  search={{ client: c.id }}
                  className="flex min-h-18 items-center gap-3 py-3 focus-visible:outline-2 focus-visible:outline-foreground"
                >
                  <span translate="no" className="min-w-0 flex-1 truncate text-lg font-bold">
                    {c.name}
                  </span>
                  {count > 0 && (
                    <span className="rounded-full bg-black px-3 py-1 text-sm font-semibold text-gold">
                      {count} new
                    </span>
                  )}
                  <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function CoachChat({ clientId }: { clientId: string }) {
  const { user } = useAuth();
  const roster = useRoster(user?.id);
  const conversation = useEnsureConversation({ clientId });
  const client = roster.data?.find((c) => c.id === clientId);
  return (
    <>
      <Link
        to="/messages"
        search={{}}
        className="inline-flex min-h-11 items-center gap-1 font-semibold"
      >
        <ChevronLeft className="size-5" aria-hidden /> Chat
      </Link>
      <h1 className="dp-wide mb-5 text-3xl">
        {client ? (
          <Link to="/clients" search={{ client: clientId }} className="hover:underline">
            {client.name}
          </Link>
        ) : (
          "Client"
        )}
      </h1>
      {conversation.isLoading ? (
        <p className="text-lg text-muted-foreground">Loading…</p>
      ) : conversation.data ? (
        <ChatPanel conversationId={conversation.data.id} empty="Say hi." />
      ) : (
        <p className="text-lg">This chat could not open. Check your internet and refresh.</p>
      )}
    </>
  );
}

/** Without an account the chat stays on this device, with a ready-made answer. */
function DemoChat() {
  const { state, addMessage } = useDP();
  const add = (from: "client" | "coach", text: string) =>
    addMessage({ id: uid(), from, text, at: new Date().toISOString() });
  return (
    <ChatView
      empty="This is an example. Make an account to talk to a real coach."
      messages={state.client.messages.map((m) => ({
        id: m.id,
        text: m.text,
        mine: m.from === "client",
        at: m.at,
      }))}
      onSend={async (text) => {
        add("client", text);
        setTimeout(
          () => add("coach", "This is an example answer. With an account, your coach writes here."),
          1200,
        );
      }}
    />
  );
}
