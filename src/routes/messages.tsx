import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { AppShell, EmptyState, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { ChatPanel } from "@/components/dp/chat-panel";
import { DPMark } from "@/components/dp/motivation";
import { useAuth } from "@/lib/auth-context";
import { CoachingLocked, SampleRows } from "@/components/dp/coaching-locked";
import { useCoachingAccess } from "@/lib/coaching";
import { useDP, uid } from "@/lib/dp-store";
import { useConversations, useEnsureConversation } from "@/lib/use-messaging";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/messages")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Coach messages — DP" },
      {
        name: "description",
        content:
          "Real-time direct messaging between you and your DP coach, with a toggle to turn DMs on or off.",
      },
      { property: "og:title", content: "Coach messages — DP" },
      {
        property: "og:description",
        content: "Talk to your DP coach directly, in real time, inside the platform.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MessagesPage,
});

function MessagesPage() {
  const { ready, allowed } = useDPGate();
  const { state, update } = useDP();
  const { isAuthenticated, hasRole } = useAuth();

  if (!ready || !allowed) return <LoadingScreen />;

  const c = state.client;
  const isCoach = hasRole("coach") || hasRole("admin") || state.user?.role === "coach";

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="dp-kicker">DP Messaging</p>
          <h1 className="dp-display text-3xl font-black uppercase tracking-tight">
            {isCoach ? "Client thread" : "Your coach"}
          </h1>
        </div>
        {!isCoach && (
          <label className="flex items-center gap-3 border border-border bg-card px-4 py-3 text-sm">
            <span>Direct messages</span>
            <Switch
              checked={c.dmEnabled}
              onCheckedChange={(v) => update((cs) => ({ ...cs, dmEnabled: v }))}
            />
          </label>
        )}
      </div>

      <div className="mt-6">
        {isAuthenticated ? (
          <LiveThread dmEnabled={isCoach || c.dmEnabled} isCoach={isCoach} />
        ) : (
          <LocalThread />
        )}
      </div>
    </AppShell>
  );
}

/** Signed-in chat: real conversation row, live delivery, read receipts. */
function LiveThread({ dmEnabled, isCoach }: { dmEnabled: boolean; isCoach: boolean }) {
  // Clients open (or reuse) the thread with their assigned coach. Coaches have
  // many threads instead, so they pick from their existing conversations.
  const access = useCoachingAccess();
  const ensured = useEnsureConversation({}, !isCoach && access.data === true);
  const list = useConversations(isCoach);
  const [picked, setPicked] = React.useState<string | null>(null);

  // Names for the thread switcher so coaches see people, not identifiers.
  const roster = useQuery({
    queryKey: ["coach", "clients"],
    queryFn: async () =>
      (
        await apiClient.get<{
          data: { clients: { id: string; name: string | null; email: string | null }[] };
        }>("/v1/coach/clients")
      ).data.clients,
    enabled: isCoach,
    staleTime: 60_000,
  });
  const nameFor = (clientId: string) => {
    const match = roster.data?.find((r) => r.id === clientId);
    return match?.name || match?.email || `Client ${clientId.slice(0, 6)}`;
  };

  const conversations = list.data ?? [];
  const activeId = isCoach ? (picked ?? conversations[0]?.id ?? null) : (ensured.data?.id ?? null);
  const activeClientId = conversations.find((c) => c.id === activeId)?.clientId;
  const loading = isCoach ? list.isLoading : access.isLoading || ensured.isLoading;

  if (loading) {
    return <p className="text-sm text-muted-foreground">Opening your thread…</p>;
  }

  if (!isCoach && access.data === false) {
    return (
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
    );
  }

  if (!activeId) {
    return (
      <div className="border border-border bg-card p-6">
        <p className="dp-kicker">{isCoach ? "No client threads yet" : "No coach assigned yet"}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {isCoach
            ? "Open a client from the coach console to start a conversation."
            : "Direct messaging opens as soon as a coach is attached to your account."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {isCoach && conversations.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {conversations.map((conv) => (
            <Button
              key={conv.id}
              type="button"
              variant={conv.id === activeId ? "default" : "outline"}
              size="sm"
              onClick={() => setPicked(conv.id)}
            >
              {nameFor(conv.clientId)}
            </Button>
          ))}
        </div>
      )}
      <ChatPanel
        conversationId={activeId}
        title={isCoach ? (activeClientId ? nameFor(activeClientId) : "Client") : "DP Coach"}
        subtitle="Live — messages arrive the moment they're sent"
        disabled={!dmEnabled}
        disabledHint="Direct messages are off"
        className="h-[60vh]"
      />
    </div>
  );
}

/** Guest/demo chat kept on-device so the demo still works without an account. */
function LocalThread() {
  const { state, addMessage } = useDP();
  const [text, setText] = React.useState("");
  const endRef = React.useRef<HTMLDivElement | null>(null);
  const c = state.client;

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [state.client.messages.length]);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    addMessage({ id: uid(), from: "client", text: text.trim(), at: new Date().toISOString() });
    setText("");
    setTimeout(() => {
      addMessage({
        id: uid(),
        from: "coach",
        text: "Got it. I'll fold that into your next block — keep logging in the meantime. DISCIPLINE beats intensity.",
        at: new Date().toISOString(),
      });
    }, 1200);
  };

  return (
    <div className="flex h-[60vh] flex-col border border-border bg-card">
      <div className="flex items-center gap-3 border-b border-border p-4">
        <DPMark />
        <div>
          <p className="text-sm font-medium">DP Coach (demo)</p>
          <p className="text-xs text-muted-foreground">
            Create an account for real-time coaching replies
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {c.messages.length === 0 ? (
          <EmptyState
            title="No messages yet"
            body="Say what's actually getting in the way. Your coach can only fix what they know about."
          />
        ) : (
          c.messages.map((m) => {
            const mine = m.from === "client";
            return (
              <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[80%] border p-3 text-sm",
                    mine
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-surface text-foreground",
                  )}
                >
                  <p>{m.text}</p>
                  <p
                    className={cn(
                      "mt-1 text-[10px]",
                      mine ? "text-background/70" : "text-muted-foreground",
                    )}
                  >
                    {m.from === "coach" ? "Coach" : "You"} · {new Date(m.at).toLocaleString()}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="flex gap-2 border-t border-border p-3">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={c.dmEnabled ? "Write a message…" : "Turn direct messages on to write"}
          disabled={!c.dmEnabled}
        />
        <Button type="submit" disabled={!text.trim() || !c.dmEnabled} className="font-bold">
          <Send className="mr-1 h-4 w-4" /> Send
        </Button>
      </form>
    </div>
  );
}
