import * as React from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useMyNotes, useSendNote, type NoteTag, type NoteType } from "@/lib/coaching";
import { dateLocale } from "@/lib/i18n";

const TOPICS: { id: string; label: string; type: NoteType; tag: NoteTag }[] = [
  { id: "injury", label: "Injury", type: "workout", tag: "injury" },
  { id: "joint_pain", label: "Joint pain", type: "workout", tag: "joint_pain" },
  { id: "swap", label: "Swap an exercise", type: "workout", tag: "substitution_request" },
  { id: "fatigue", label: "Tired or run down", type: "general", tag: "fatigue" },
  { id: "food", label: "Food question", type: "nutrition", tag: "nutrition_question" },
  { id: "other", label: "Something else", type: "general", tag: "general" },
];

/** Client side of the notes the coach answers under "Log review". */
export function CoachNotesCard({ userId }: { userId: string }) {
  const notes = useMyNotes(userId);
  const send = useSendNote(userId);
  const [topicId, setTopicId] = React.useState("other");
  const [content, setContent] = React.useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const topic = TOPICS.find((t) => t.id === topicId) ?? TOPICS.at(-1)!;
    send.mutate(
      { type: topic.type, tag: topic.tag, content: content.trim() },
      {
        onSuccess: () => {
          setContent("");
          toast.success("Note sent to your coach.");
        },
        onError: () => toast.error("Your note was not sent. Please try again."),
      },
    );
  };

  return (
    <section className="border border-border bg-card p-5">
      <p className="dp-kicker">Notes to your coach</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Something hurts, or an exercise needs swapping? Don't wait for the weekly check-in.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <div className="space-y-2">
          <Label htmlFor="note-topic">What is it about?</Label>
          <Select value={topicId} onValueChange={setTopicId}>
            <SelectTrigger id="note-topic" className="h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TOPICS.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="note-content">Your note</Label>
          <Textarea
            id="note-content"
            rows={3}
            maxLength={4000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>
        <Button
          type="submit"
          className="h-11 w-full font-bold"
          disabled={!content.trim() || send.isPending}
        >
          {send.isPending ? "Sending…" : "Send note"}
        </Button>
      </form>

      {notes.isError && (
        <p className="mt-4 text-sm text-muted-foreground">Your earlier notes could not load.</p>
      )}
      {(notes.data?.length ?? 0) > 0 && (
        <ul className="mt-5 space-y-3">
          {notes.data!.map((n) => (
            <li key={n.id} className="border border-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {new Date(n.created_at).toLocaleDateString(dateLocale())}
                </span>
                <Badge variant={n.coach_notes.length > 0 ? "secondary" : "outline"}>
                  {n.coach_notes.length > 0 ? "Answered" : "Waiting"}
                </Badge>
              </div>
              <p translate="no" className="mt-2 whitespace-pre-line text-sm">
                {n.content}
              </p>
              {[...n.coach_notes]
                .sort((a, b) => a.created_at.localeCompare(b.created_at))
                .map((reply) => (
                  <p
                    key={reply.id}
                    className="mt-3 whitespace-pre-line border-l-2 border-foreground pl-3 text-sm"
                  >
                    <span className="dp-kicker block">Coach</span>
                    <span translate="no">{reply.content}</span>
                  </p>
                ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
