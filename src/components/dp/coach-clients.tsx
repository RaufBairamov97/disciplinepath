import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Apple,
  CalendarCheck,
  Dumbbell,
  Flame,
  MessageSquare,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ChatPanel } from "@/components/dp/chat-panel";
import {
  ClientCheckIns,
  ClientHealth,
  ClientSignedForm,
} from "@/components/dp/coach-client-review";
import { ClientProgressCharts } from "@/components/dp/client-progress-charts";
import { CoachPlanEditor } from "@/components/dp/coach-plan-editor";
import { apiClient } from "@/lib/api/client";
import { PLAN_AMOUNTS } from "@/lib/plans";
import { formatHeight, formatWeight } from "@/lib/units";
import { cn } from "@/lib/utils";

type ClientNote = {
  id: string;
  logType: string;
  content: string;
  tags: string[];
  createdAt: string;
  answered: boolean;
};

export type CoachClient = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  goal: string | null;
  experienceLevel: string | null;
  age: number | null;
  heightCm: number | null;
  currentWeightKg: number | null;
  targetWeightKg: number | null;
  activityLevel: string | null;
  currentStreak: number;
  longestStreak: number;
  totalWorkouts: number;
  lastActiveDate: string | null;
  targetKcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  conversationId: string | null;
  monthlyAmount: number;
  planSource: "stripe" | "coach" | "existing" | null;
  planValidUntil: string | null;
  checkInsToReview: number;
  pendingNoteCount: number;
  flaggedNoteCount: number;
  notes: ClientNote[];
};

const FLAG_TAGS = new Set(["injury", "joint_pain", "substitution_request"]);

function tagLabel(tag: string) {
  return tag.replace(/_/g, " ");
}

export function CoachClients({ openClientId }: { openClientId?: string | undefined }) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = React.useState<string | null>(openClientId ?? null);
  const detailsRef = React.useRef<HTMLDivElement>(null);
  const [reply, setReply] = React.useState("");
  const [replyTo, setReplyTo] = React.useState<string | null>(null);
  const [newEmail, setNewEmail] = React.useState("");
  const [adding, setAdding] = React.useState(false);

  const roster = useQuery({
    queryKey: ["coach", "clients"],
    queryFn: async () =>
      (await apiClient.get<{ data: { clients: CoachClient[] } }>("/v1/coach/clients")).data.clients,
    staleTime: 30_000,
  });

  const clients = roster.data ?? [];
  const selected = clients.find((c) => c.id === selectedId) ?? clients[0] ?? null;

  // The home screen opens one client. On phones their details are under the list.
  const opened = Boolean(openClientId && roster.data);
  React.useEffect(() => {
    if (opened) detailsRef.current?.scrollIntoView();
  }, [opened]);

  const conversation = useQuery({
    queryKey: ["coach", "conversation", selected?.id],
    queryFn: async () =>
      (
        await apiClient.post<{ data: { id: string } }>("/v1/messages/conversations", {
          clientId: selected!.id,
        })
      ).data,
    enabled: Boolean(selected?.id),
    staleTime: Infinity,
  });

  const postNote = useMutation({
    mutationFn: async (input: { clientLogNoteId: string; content: string; responseType: string }) =>
      apiClient.post("/v1/coach/notes", input),
    onSuccess: () => {
      toast.success("Reply sent to the client.");
      setReply("");
      setReplyTo(null);
      void queryClient.invalidateQueries({ queryKey: ["coach", "clients"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const addClient = useMutation({
    mutationFn: async (email: string) => apiClient.post("/v1/coach/clients", { email }),
    onSuccess: () => {
      toast.success("Client added to your roster.");
      setNewEmail("");
      setAdding(false);
      void queryClient.invalidateQueries({ queryKey: ["coach", "clients"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const removeClient = useMutation({
    mutationFn: async (clientId: string) =>
      apiClient.delete("/v1/coach/clients", { body: { clientId } }),
    onSuccess: (_data, clientId) => {
      toast.success("Client removed from your roster.");
      if (selectedId === clientId) setSelectedId(null);
      void queryClient.invalidateQueries({ queryKey: ["coach", "clients"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const setPlan = useMutation({
    mutationFn: async (input: { clientId: string; monthlyAmount: number }) =>
      apiClient.patch("/v1/coach/clients", input),
    onSuccess: (_data, input) => {
      toast.success("Plan saved.");
      void queryClient.invalidateQueries({ queryKey: ["coach", "clients"] });
      void queryClient.invalidateQueries({ queryKey: ["coach", "health", input.clientId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (roster.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading your clients…</p>;
  }
  if (roster.isError) {
    return (
      <p className="text-sm text-muted-foreground">
        Could not load the client list. {(roster.error as Error).message}
      </p>
    );
  }
  if (clients.length === 0) {
    return (
      <div className="border border-border bg-card p-6">
        <p className="dp-kicker">No assigned clients yet</p>
        <p className="mt-2 text-sm text-muted-foreground">
          As people finish onboarding they appear here with their streaks, activity and any notes
          waiting on a reply.
        </p>
      </div>
    );
  }

  const totalPending = clients.reduce((a, c) => a + c.pendingNoteCount, 0);
  const totalCheckIns = clients.reduce((a, c) => a + c.checkInsToReview, 0);
  const totalFlagged = clients.reduce((a, c) => a + c.flaggedNoteCount, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-px border border-border bg-border">
        <Stat icon={Users} label="Clients" value={String(clients.length)} />
        <Stat icon={CalendarCheck} label="Check-ins to review" value={String(totalCheckIns)} />
        <Stat icon={MessageSquare} label="Notes waiting" value={String(totalPending)} />
        <Stat icon={AlertTriangle} label="Flagged" value={String(totalFlagged)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="border border-border bg-card">
          <div className="border-b border-border p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="dp-kicker">Assigned clients</p>
              <Button size="sm" variant="outline" onClick={() => setAdding((v) => !v)}>
                <UserPlus className="mr-1 h-3.5 w-3.5" /> Add
              </Button>
            </div>
            {adding && (
              <form
                className="mt-3 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newEmail.trim()) addClient.mutate(newEmail.trim());
                }}
              >
                <Input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="client@email.com"
                  className="h-9 text-sm"
                />
                <Button
                  type="submit"
                  size="sm"
                  className="font-bold"
                  disabled={addClient.isPending}
                >
                  {addClient.isPending ? "Adding…" : "Add"}
                </Button>
              </form>
            )}
          </div>
          <ul className="divide-y divide-border">
            {clients.map((c) => (
              <li key={c.id}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedId(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setSelectedId(c.id);
                  }}
                  className={cn(
                    "w-full p-4 text-left transition-colors",
                    c.id === selected?.id ? "bg-surface" : "hover:bg-surface/50",
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.goal ?? "No plan yet"} · last active {c.lastActiveDate ?? "never"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {c.pendingNoteCount + c.checkInsToReview > 0 && (
                        <Badge variant="outline">
                          {c.pendingNoteCount + c.checkInsToReview} new
                        </Badge>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        title={`Remove ${c.name}`}
                        disabled={removeClient.isPending}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (
                            window.confirm(
                              `Remove ${c.name} from your roster? Their account and data are kept.`,
                            )
                          ) {
                            removeClient.mutate(c.id);
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <p className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Flame className="h-3 w-3" /> {c.currentStreak}-day streak
                    </span>
                    <span>{c.totalWorkouts} workouts</span>
                    {c.flaggedNoteCount > 0 && (
                      <span className="flex items-center gap-1 text-foreground">
                        <AlertTriangle className="h-3 w-3" /> {c.flaggedNoteCount} flagged
                      </span>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {selected && (
          <div ref={detailsRef} className="scroll-mt-20 space-y-4">
            <div className="border border-border bg-card p-5">
              <p className="dp-kicker">Client info · {selected.name}</p>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                <InfoRow label="Email" value={selected.email} />
                <InfoRow label="Phone" value={selected.phone} />
                <InfoRow label="Goal" value={selected.goal?.replace(/_/g, " ")} />
                <InfoRow label="Experience" value={selected.experienceLevel} />
                <InfoRow label="Age" value={selected.age != null ? String(selected.age) : null} />
                <InfoRow
                  label="Height"
                  value={selected.heightCm != null ? formatHeight(selected.heightCm) : null}
                />
                <InfoRow
                  label="Weight"
                  value={
                    selected.currentWeightKg != null
                      ? `${formatWeight(selected.currentWeightKg)}${selected.targetWeightKg != null ? ` → ${formatWeight(selected.targetWeightKg)}` : ""}`
                      : null
                  }
                />
                <InfoRow label="Activity" value={selected.activityLevel?.replace(/_/g, " ")} />
                <InfoRow
                  label="Targets"
                  value={
                    selected.targetKcal
                      ? `${selected.targetKcal} kcal · ${selected.proteinG}P / ${selected.carbsG}C / ${selected.fatG}F`
                      : null
                  }
                />
              </dl>
              <div className="mt-4 border-t border-border pt-4">
                <label htmlFor="client-plan" className="block text-sm font-medium">
                  Monthly plan
                </label>
                <select
                  id="client-plan"
                  className="mt-2 h-11 w-full border border-input bg-background px-3 text-sm sm:w-56"
                  value={selected.monthlyAmount}
                  disabled={setPlan.isPending}
                  onChange={(e) =>
                    setPlan.mutate({
                      clientId: selected.id,
                      monthlyAmount: Number(e.target.value),
                    })
                  }
                >
                  <option value={0}>No plan</option>
                  {PLAN_AMOUNTS.map((amount) => (
                    <option key={amount} value={amount}>
                      ${amount} a month
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-muted-foreground">
                  {selected.planSource === "stripe"
                    ? "Paid through Stripe. Changing it here does not change what they are charged."
                    : selected.planSource === "existing"
                      ? "Was already a client before plans started, so coaching was kept on."
                      : "Set by hand. Use this for clients who pay you another way."}
                </p>
              </div>
            </div>

            <nav aria-label={`${selected.name}'s plan`} className="grid gap-3 sm:grid-cols-2">
              <PlanLink clientId={selected.id} show="workouts" icon={Dumbbell} name="Workouts" />
              <PlanLink clientId={selected.id} show="meals" icon={Apple} name="Meals" />
            </nav>
            <ClientSignedForm clientId={selected.id} />
            <ClientHealth
              key={`health-${selected.id}`}
              clientId={selected.id}
              clientName={selected.name}
            />
            <ClientCheckIns
              key={`check-ins-${selected.id}`}
              clientId={selected.id}
              clientName={selected.name}
            />

            <div className="border border-border bg-card p-5">
              <p className="dp-kicker">Log review · {selected.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {selected.experienceLevel ?? "experience unknown"} ·{" "}
                {selected.targetKcal
                  ? `${selected.targetKcal} kcal / ${selected.proteinG}g protein`
                  : "no targets set"}
              </p>

              {selected.notes.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">No notes from this client yet.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {selected.notes.map((n) => (
                    <li key={n.id} className="border border-border bg-surface p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{n.logType}</Badge>
                        {n.tags.map((t) => (
                          <Badge key={t} variant={FLAG_TAGS.has(t) ? "default" : "secondary"}>
                            {tagLabel(t)}
                          </Badge>
                        ))}
                        {n.answered && (
                          <span className="text-[11px] text-muted-foreground">answered</span>
                        )}
                      </div>
                      <p className="mt-2 text-sm">{n.content}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>

                      {replyTo === n.id ? (
                        <div className="mt-3 space-y-2">
                          <Textarea
                            rows={3}
                            value={reply}
                            onChange={(e) => setReply(e.target.value)}
                            placeholder="Reply, approve an adjustment, or flag a call…"
                          />
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              className="font-bold"
                              disabled={!reply.trim() || postNote.isPending}
                              onClick={() =>
                                postNote.mutate({
                                  clientLogNoteId: n.id,
                                  content: reply.trim(),
                                  responseType: "feedback",
                                })
                              }
                            >
                              Send feedback
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={!reply.trim() || postNote.isPending}
                              onClick={() =>
                                postNote.mutate({
                                  clientLogNoteId: n.id,
                                  content: reply.trim(),
                                  responseType: "adjustment_approved",
                                })
                              }
                            >
                              Approve adjustment
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={postNote.isPending}
                              onClick={() =>
                                postNote.mutate({
                                  clientLogNoteId: n.id,
                                  content: reply.trim() || "Flagged for a call.",
                                  responseType: "call_flagged",
                                })
                              }
                            >
                              Flag a call
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setReplyTo(null)}>
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="mt-3"
                          onClick={() => {
                            setReplyTo(n.id);
                            setReply("");
                          }}
                        >
                          Reply
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <ClientProgressCharts clientId={selected.id} clientName={selected.name} />

            <CoachPlanEditor clientId={selected.id} clientName={selected.name} />

            <ChatPanel
              conversationId={conversation.data?.id ?? null}
              title={`Direct chat · ${selected.name}`}
              subtitle="Live — your client sees this instantly"
            />
          </div>
        )}
      </div>
    </div>
  );
}

function PlanLink({
  clientId,
  show,
  icon: Icon,
  name,
}: {
  clientId: string;
  show: "workouts" | "meals";
  icon: React.ElementType;
  name: string;
}) {
  return (
    <Link
      to="/plan"
      search={{ client: clientId, show }}
      className="flex items-center gap-4 rounded-3xl bg-black p-5 text-gold hover:opacity-90"
    >
      <Icon className="h-7 w-7 shrink-0" aria-hidden />
      <span className="flex-1 text-lg font-bold">{name}</span>
      <span className="font-semibold">Change</span>
    </Link>
  );
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words">{value ?? "—"}</dd>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="bg-card px-4 py-3">
      <div className="flex items-center gap-2">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        <p className="dp-kicker">{label}</p>
      </div>
      <p className="dp-display mt-1 text-xl font-black">{value}</p>
    </div>
  );
}
