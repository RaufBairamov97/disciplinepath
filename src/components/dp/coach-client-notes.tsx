/** What a client wrote to the coach outside the chat, and what the coach plans for them. */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, NotebookPen, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CoachClient } from "@/components/dp/coach-clients";
import { Folder } from "@/components/dp/folder";
import {
  ChoiceRow,
  MAIN_BUTTON,
  PLAIN_TEXTAREA,
  PlainField,
  SOFT_BUTTON,
} from "@/components/dp/plain";
import { supabase } from "@/integrations/supabase/client";
import { apiClient } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { dateLocale } from "@/lib/i18n";

const NEEDS_CARE = new Set(["injury", "joint_pain", "substitution_request"]);
const FIELD = cn(PLAIN_TEXTAREA, "bg-background");

export function ClientNotes({ client }: { client: CoachClient }) {
  const waiting = client.pendingNoteCount;
  return (
    <Folder
      icon={NotebookPen}
      name="Notes from them"
      marked={waiting > 0}
      detail={
        waiting > 0 ? `${waiting} to answer` : client.notes.length > 0 ? "All answered" : "None yet"
      }
    >
      {client.notes.length === 0 ? (
        <p>They can write you a note on their check-in page.</p>
      ) : (
        <ul className="space-y-3">
          {client.notes.map((note) => (
            <NoteItem key={note.id} note={note} />
          ))}
        </ul>
      )}
    </Folder>
  );
}

function NoteItem({ note }: { note: CoachClient["notes"][number] }) {
  const queryClient = useQueryClient();
  const [reply, setReply] = React.useState("");
  const send = useMutation({
    mutationFn: () =>
      apiClient.post("/v1/coach/notes", {
        clientLogNoteId: note.id,
        content: reply.trim(),
        responseType: "feedback",
      }),
    onSuccess: () => {
      toast.success("Sent.");
      setReply("");
      void queryClient.invalidateQueries({ queryKey: ["coach", "clients"] });
    },
    onError: () => toast.error("It was not sent. Please try again."),
  });
  const careful = note.tags.filter((tag) => NEEDS_CARE.has(tag));
  return (
    <li className="rounded-2xl bg-background p-4">
      <p className="text-sm text-muted-foreground">
        {new Date(note.createdAt).toLocaleDateString(dateLocale(), {
          month: "long",
          day: "numeric",
        })}
      </p>
      {careful.length > 0 && (
        <p className="font-semibold">
          {careful
            .map((tag) => tag.replace(/_/g, " "))
            .join(", ")
            .replace(/^./, (c) => c.toUpperCase())}
        </p>
      )}
      <p translate="no" className="mt-1 whitespace-pre-line break-words">
        {note.content}
      </p>
      {note.answered ? (
        <p className="mt-2 text-sm text-muted-foreground">You answered this.</p>
      ) : (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            send.mutate();
          }}
        >
          <textarea
            aria-label="Your answer"
            placeholder="Your answer"
            rows={2}
            maxLength={4000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            className={cn(PLAIN_TEXTAREA)}
          />
          <button
            type="submit"
            className={cn(MAIN_BUTTON, "min-h-14")}
            disabled={!reply.trim() || send.isPending}
          >
            {send.isPending ? "Sending…" : "Send"}
          </button>
        </form>
      )}
    </li>
  );
}

const KINDS = [
  { value: "session", label: "Session" },
  { value: "check-in", label: "Check-in" },
  { value: "call", label: "Call" },
];

/** A note the client sees on their home screen, and dates to remember. */
export function ClientReminders({ clientId }: { clientId: string }) {
  const { data: notes, ...notesQuery } = useQuery({
    queryKey: ["coach", "notes", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_plans")
        .select("coach_notes")
        .eq("client_id", clientId)
        .maybeSingle();
      if (error) throw error;
      return data?.coach_notes ?? "";
    },
  });
  const dates = useQuery({
    queryKey: ["coach", "schedule", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_schedule")
        .select("id, title, kind, starts_at")
        .eq("client_id", clientId)
        .gte("starts_at", new Date(Date.now() - 864e5).toISOString())
        .order("starts_at");
      if (error) throw error;
      return data;
    },
  });
  const count = dates.data?.length ?? 0;
  return (
    <Folder
      icon={CalendarPlus}
      name="Note and dates"
      detail={
        [notes && "Has a note", count > 0 && `${count} ${count === 1 ? "date" : "dates"}`]
          .filter(Boolean)
          .join(", ") || "They see these on their home page"
      }
    >
      {notesQuery.isError || dates.isError ? (
        <p>This could not load. Check your internet and refresh.</p>
      ) : notes === undefined || !dates.data ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : (
        <div className="space-y-8">
          <NoteForm clientId={clientId} saved={notes} />
          <DatesForm clientId={clientId} dates={dates.data} />
        </div>
      )}
    </Folder>
  );
}

function NoteForm({ clientId, saved }: { clientId: string; saved: string }) {
  const queryClient = useQueryClient();
  const [note, setNote] = React.useState(saved);
  const save = useMutation({
    mutationFn: async () => {
      const { data } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("client_plans")
        .upsert(
          { client_id: clientId, updated_by: data.user?.id ?? null, coach_notes: note.trim() },
          { onConflict: "client_id" },
        );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Note saved.");
      void queryClient.invalidateQueries({ queryKey: ["coach", "notes", clientId] });
    },
    onError: () => toast.error("It was not saved. Please try again."),
  });
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <label htmlFor="coach-note" className="block font-semibold">
        Note on their home page
      </label>
      <textarea
        id="coach-note"
        rows={2}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className={FIELD}
      />
      <button
        type="submit"
        className={cn(MAIN_BUTTON, "min-h-14")}
        disabled={note.trim() === saved || save.isPending}
      >
        {save.isPending ? "Saving…" : "Save note"}
      </button>
    </form>
  );
}

function DatesForm({
  clientId,
  dates,
}: {
  clientId: string;
  dates: { id: string; title: string; kind: string; starts_at: string }[];
}) {
  const queryClient = useQueryClient();
  const [kind, setKind] = React.useState("call");
  const [title, setTitle] = React.useState("");
  const [at, setAt] = React.useState("");
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["coach", "schedule", clientId] });

  const add = useMutation({
    mutationFn: async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("Not logged in");
      const { error } = await supabase.from("client_schedule").insert({
        client_id: clientId,
        coach_id: data.user.id,
        title: title.trim(),
        kind,
        starts_at: new Date(at).toISOString(),
        notes: "",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle("");
      setAt("");
      void refresh();
    },
    onError: () => toast.error("It was not saved. Please try again."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("client_schedule").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("It was not removed. Please try again."),
  });

  return (
    <div>
      <p className="font-semibold">Dates</p>
      <ul>
        {dates.map((date) => (
          <li key={date.id} className="flex items-center gap-3 border-b border-border py-2">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{date.title}</span>
              <span className="block text-muted-foreground">
                {new Date(date.starts_at).toLocaleString(dateLocale(), {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </span>
            <button
              type="button"
              aria-label={`Remove ${date.title}`}
              disabled={remove.isPending}
              onClick={() => remove.mutate(date.id)}
              className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-background"
            >
              <Trash2 className="size-5" />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-4 space-y-4 rounded-2xl bg-background p-4"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <ChoiceRow label="Add a date" options={KINDS} value={kind} onPick={setKind} />
        <PlainField
          id="date-title"
          label="What is it?"
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <PlainField
          id="date-at"
          label="When?"
          type="datetime-local"
          value={at}
          onChange={(e) => setAt(e.target.value)}
        />
        <button
          type="submit"
          className={SOFT_BUTTON}
          disabled={!title.trim() || !at || add.isPending}
        >
          {add.isPending ? "Saving…" : "Add"}
        </button>
      </form>
    </div>
  );
}
