import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

function nextWeekdayDateTime(dayIndex: number, currentValue: string) {
  const now = new Date();
  const next = new Date(now);
  const daysAhead = (dayIndex - now.getDay() + 7) % 7 || 7;
  next.setDate(now.getDate() + daysAhead);

  const currentTime = currentValue.split("T")[1];
  const parsedTime = (currentTime || "09:00").split(":").map(Number);
  const hours = parsedTime[0] ?? 9;
  const minutes = parsedTime[1] ?? 0;
  next.setHours(hours, minutes, 0, 0);

  const localOffset = next.getTimezoneOffset() * 60_000;
  return new Date(next.getTime() - localOffset).toISOString().slice(0, 16);
}

export function CoachPlanEditor({
  clientId,
  clientName,
}: {
  clientId: string;
  clientName: string;
}) {
  const qc = useQueryClient();
  const [notes, setNotes] = React.useState("");
  const [ev, setEv] = React.useState({ title: "", kind: "session", starts_at: "", notes: "" });

  const plan = useQuery({
    queryKey: ["coach", "notes", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_plans")
        .select("coach_notes")
        .eq("client_id", clientId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const schedule = useQuery({
    queryKey: ["coach", "schedule", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_schedule")
        .select("*")
        .eq("client_id", clientId)
        .order("starts_at");
      if (error) throw error;
      return data;
    },
  });

  React.useEffect(() => {
    setNotes(plan.data?.coach_notes ?? "");
  }, [plan.data, clientId]);

  const save = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("client_plans").upsert({
        client_id: clientId,
        updated_by: u.user?.id ?? null,
        coach_notes: notes,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`Notes saved for ${clientName}`);
      void qc.invalidateQueries({ queryKey: ["coach", "notes", clientId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addEvent = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Please sign in again to add a schedule item.");
      const { error } = await supabase.from("client_schedule").insert({
        client_id: clientId,
        coach_id: u.user.id,
        title: ev.title.trim(),
        kind: ev.kind,
        starts_at: new Date(ev.starts_at).toISOString(),
        notes: ev.notes,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setEv({ title: "", kind: "session", starts_at: "", notes: "" });
      void qc.invalidateQueries({ queryKey: ["coach", "schedule", clientId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeEvent = async (id: string) => {
    const { error } = await supabase.from("client_schedule").delete().eq("id", id);
    if (error) toast.error(error.message);
    void qc.invalidateQueries({ queryKey: ["coach", "schedule", clientId] });
  };

  if (plan.isLoading) return <p className="text-sm text-muted-foreground">Loading plan…</p>;

  return (
    <div className="space-y-4">
      <section className="border border-border bg-card p-5">
        <Label htmlFor="coach-notes">Notes to client</Label>
        <Textarea
          id="coach-notes"
          className="mt-2"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <Button className="mt-4 font-bold" disabled={save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Saving…" : "Save notes"}
        </Button>
      </section>

      <section className="border border-border bg-card p-5">
        <p className="dp-kicker">Schedule</p>
        <ul className="mt-3 divide-y divide-border">
          {(schedule.data ?? []).map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <div>
                <p className="font-medium">
                  {s.title} <span className="text-xs text-muted-foreground">· {s.kind}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(s.starts_at).toLocaleString()}
                  {s.notes ? ` · ${s.notes}` : ""}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Remove"
                onClick={() => removeEvent(s.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
          {schedule.data?.length === 0 && (
            <li className="py-2 text-sm text-muted-foreground">Nothing scheduled.</li>
          )}
        </ul>
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_minmax(11rem,auto)]">
          <Input
            placeholder="Title, e.g. Form check call"
            value={ev.title}
            onChange={(e) => setEv({ ...ev, title: e.target.value })}
          />
          <Select
            value={ev.kind}
            onValueChange={(kind) => setEv((current) => ({ ...current, kind }))}
          >
            <SelectTrigger className="h-10 min-w-28" aria-label="Schedule type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="session">Session</SelectItem>
              <SelectItem value="check-in">Check-in</SelectItem>
              <SelectItem value="call">Call</SelectItem>
            </SelectContent>
          </Select>
          <Select
            onValueChange={(day) =>
              setEv((current) => ({
                ...current,
                starts_at: nextWeekdayDateTime(Number(day), current.starts_at),
              }))
            }
          >
            <SelectTrigger className="h-10 min-w-32" aria-label="Choose weekday">
              <SelectValue placeholder="Choose day" />
            </SelectTrigger>
            <SelectContent>
              {WEEKDAYS.map((day, index) => (
                <SelectItem key={day} value={String(index)}>
                  {day}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            aria-label="Schedule date and time"
            type="datetime-local"
            value={ev.starts_at}
            onChange={(e) => setEv({ ...ev, starts_at: e.target.value })}
          />
        </div>
        <Input
          className="mt-2"
          placeholder="Notes (optional)"
          value={ev.notes}
          onChange={(e) => setEv({ ...ev, notes: e.target.value })}
        />
        <Button
          size="sm"
          className="mt-2"
          disabled={!ev.title.trim() || !ev.starts_at || addEvent.isPending}
          onClick={() => addEvent.mutate()}
        >
          <Plus className="mr-1 h-4 w-4" /> Add to schedule
        </Button>
      </section>
    </div>
  );
}

/** Client-side read-only view of what the coach assigned. */
export function CoachAssignedCard() {
  const q = useQuery({
    queryKey: ["my", "coach-plan"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const [p, s] = await Promise.all([
        supabase
          .from("client_plans")
          .select("coach_notes")
          .eq("client_id", u.user.id)
          .maybeSingle(),
        supabase
          .from("client_schedule")
          .select("*")
          .eq("client_id", u.user.id)
          .gte("starts_at", new Date(Date.now() - 864e5).toISOString())
          .order("starts_at")
          .limit(5),
      ]);
      return { plan: p.data, schedule: s.data ?? [] };
    },
    refetchInterval: 60_000,
  });
  const plan = q.data?.plan;
  if (!q.data || (!plan?.coach_notes && q.data.schedule.length === 0)) return null;
  return (
    <section className="border border-border bg-card p-5">
      <p className="dp-kicker">From your coach</p>
      {plan?.coach_notes && <p className="mt-2 text-sm">{plan.coach_notes}</p>}
      {q.data.schedule.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs">
          {q.data.schedule.map((s) => (
            <li key={s.id}>
              {new Date(s.starts_at).toLocaleString()} —{" "}
              <span className="font-medium">{s.title}</span> ({s.kind})
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
