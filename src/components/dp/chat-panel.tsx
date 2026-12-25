import * as React from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DPMark } from "@/components/dp/motivation";
import { useAuth } from "@/lib/auth-context";
import { useSendMessage, useThread } from "@/lib/use-messaging";
import { cn } from "@/lib/utils";

/**
 * Real-time chat widget shared by the client Coach tab and the coach console.
 * Messages arrive live; sending goes through the API.
 */
export function ChatPanel({
  conversationId,
  title,
  subtitle,
  disabled,
  disabledHint,
  className,
}: {
  conversationId: string | null | undefined;
  title: string;
  subtitle?: string;
  disabled?: boolean;
  disabledHint?: string;
  className?: string;
}) {
  const { user } = useAuth();
  const thread = useThread(conversationId);
  const send = useSendMessage(conversationId);
  const [text, setText] = React.useState("");
  const endRef = React.useRef<HTMLDivElement | null>(null);
  const messages = thread.data?.messages ?? [];

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value || disabled) return;
    setText("");
    send.mutate(value);
  };

  return (
    <div className={cn("flex min-h-[420px] flex-col border border-border bg-card", className)}>
      <div className="flex items-center gap-3 border-b border-border p-4">
        <DPMark />
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">
            {disabled
              ? (disabledHint ?? "Messaging is off")
              : (subtitle ?? "Live — replies appear instantly")}
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {thread.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading conversation…</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No messages yet. Say what's actually getting in the way — a coach can only fix what they
            know about.
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.senderId === user?.id;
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
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  <p
                    className={cn(
                      "mt-1 text-[10px]",
                      mine ? "text-background/70" : "text-muted-foreground",
                    )}
                  >
                    {mine ? "You" : "Them"} · {new Date(m.createdAt).toLocaleString()}
                    {mine && m.readStatus ? " · read" : ""}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={onSubmit} className="flex gap-2 border-t border-border p-3">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={disabled ? (disabledHint ?? "Messaging is off") : "Write a message…"}
          disabled={disabled || !conversationId}
          aria-label="Message"
        />
        <Button
          type="submit"
          disabled={disabled || !conversationId || !text.trim() || send.isPending}
          className="font-bold"
        >
          <Send className="mr-1 h-4 w-4" /> Send
        </Button>
      </form>
    </div>
  );
}
