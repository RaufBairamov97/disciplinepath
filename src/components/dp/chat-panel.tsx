import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUp } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useSendMessage, useThread } from "@/lib/use-messaging";
import { cn } from "@/lib/utils";
import { dateLocale } from "@/lib/i18n";

const MAX_LENGTH = 4000;

type Bubble = { id: string; text: string; mine: boolean; at: string; read?: boolean };

const isSameDay = (a: string, b: string) =>
  new Date(a).toDateString() === new Date(b).toDateString();

const dayName = (at: string) =>
  isSameDay(at, new Date().toISOString())
    ? "Today"
    : new Date(at).toLocaleDateString(dateLocale(), {
        weekday: "long",
        month: "long",
        day: "numeric",
      });

const time = (at: string) =>
  new Date(at).toLocaleTimeString(dateLocale(), { hour: "numeric", minute: "2-digit" });

/** How every chat looks. `onSend` gives the text back when it was not sent. */
export function ChatView({
  messages,
  empty,
  sending = false,
  onSend,
}: {
  messages: Bubble[];
  /** Said instead of messages while there are none. */
  empty: string;
  sending?: boolean;
  onSend: (text: string) => Promise<unknown>;
}) {
  const [text, setText] = React.useState("");
  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  const submit = async () => {
    const value = text.trim();
    if (!value || sending) return;
    setText("");
    try {
      await onSend(value);
    } catch {
      setText((now) => now || value);
      toast.error("It was not sent. Please try again.");
    }
  };

  const lastMine = messages.filter((m) => m.mine).at(-1);

  return (
    <div className="flex h-[calc(100dvh-19rem)] min-h-80 flex-col lg:h-[calc(100dvh-17rem)]">
      <div ref={listRef} className="flex-1 space-y-2 overflow-y-auto pb-4" aria-live="polite">
        {messages.length === 0 && <p className="pt-2 text-lg text-muted-foreground">{empty}</p>}
        {messages.map((m, i) => {
          const before = messages[i - 1];
          return (
            <React.Fragment key={m.id}>
              {(!before || !isSameDay(before.at, m.at)) && (
                <p className="py-3 text-center text-sm text-muted-foreground">{dayName(m.at)}</p>
              )}
              <div className={cn("flex flex-col", m.mine ? "items-end" : "items-start")}>
                <p
                  translate="no"
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap break-words rounded-3xl px-5 py-3",
                    m.mine ? "bg-black text-white" : "bg-muted",
                  )}
                >
                  {m.text}
                </p>
                <p className="mt-1 px-2 text-xs text-muted-foreground">
                  {time(m.at)}
                  {m === lastMine && m.read && ", seen"}
                </p>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      <form
        className="flex items-end gap-2 border-t border-border pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <textarea
          aria-label="Message"
          placeholder="Write a message"
          rows={1}
          maxLength={MAX_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends on a computer. On a phone it makes a new line.
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing &&
              window.matchMedia("(pointer: fine)").matches
            ) {
              e.preventDefault();
              void submit();
            }
          }}
          className="field-sizing-content max-h-40 min-h-14 min-w-0 flex-1 resize-none rounded-3xl bg-muted px-5 py-4 text-base focus-visible:outline-2 focus-visible:outline-foreground"
        />
        <button
          type="submit"
          aria-label="Send"
          disabled={!text.trim() || sending}
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-black text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:bg-neutral-200 disabled:text-neutral-500"
        >
          <ArrowUp className="size-6" />
        </button>
      </form>
    </div>
  );
}

/** One conversation between a client and their coach. New messages show by themselves. */
export function ChatPanel({ conversationId, empty }: { conversationId: string; empty: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const thread = useThread(conversationId);
  const send = useSendMessage(conversationId);

  // Opening a chat marks it as read, so the counts elsewhere are old.
  const opened = thread.isSuccess;
  React.useEffect(() => {
    if (opened) void queryClient.invalidateQueries({ queryKey: ["messages", "unread"] });
  }, [opened, queryClient]);

  if (thread.isLoading) return <p className="text-lg text-muted-foreground">Loading…</p>;
  if (thread.isError) {
    return <p className="text-lg">The messages could not load. Check your internet and refresh.</p>;
  }
  return (
    <ChatView
      empty={empty}
      sending={send.isPending}
      onSend={(text) => send.mutateAsync(text)}
      messages={(thread.data?.messages ?? []).map((m) => ({
        id: m.id,
        text: m.text,
        mine: m.senderId === user?.id,
        at: m.createdAt,
        read: m.readStatus,
      }))}
    />
  );
}
