/** The coach's clients: a list, and one page for each of them. */
import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Apple, ChevronLeft, ChevronRight, CreditCard, Dumbbell } from "lucide-react";
import { toast } from "sonner";
import { ClientProgress } from "@/components/dp/client-progress-charts";
import { ClientNotes, ClientReminders } from "@/components/dp/coach-client-notes";
import {
  ClientCheckIns,
  ClientHealth,
  ClientSignedForm,
} from "@/components/dp/coach-client-review";
import { LeaveClient } from "@/components/dp/coach-handover";
import { useRoster } from "@/components/dp/coach-sessions";
import { Folder } from "@/components/dp/folder";
import { EditDialog } from "@/components/dp/plan-parts";
import { ChoiceRow, PlainField, SOFT_BUTTON } from "@/components/dp/plain";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { apiClient } from "@/lib/api/client";
import { useAuth } from "@/lib/auth-context";
import { PLAN_AMOUNTS } from "@/lib/plans";
import { formatHeight, formatWeight } from "@/lib/units";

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
  /** Their coach left them for another coach to pick up. */
  waitingForCoach: boolean;
  monthlyAmount: number;
  planSource: "stripe" | "coach" | "existing" | null;
  planValidUntil: string | null;
  checkInsToReview: number;
  pendingNoteCount: number;
  flaggedNoteCount: number;
  notes: {
    id: string;
    logType: string;
    content: string;
    tags: string[];
    createdAt: string;
    answered: boolean;
  }[];
};

const planName = (amount: number) => (amount > 0 ? `$${amount} a month` : "No plan");
const waitingFor = (c: CoachClient) => c.pendingNoteCount + c.checkInsToReview;

export function CoachClients({ openClientId }: { openClientId?: string | undefined }) {
  const { user } = useAuth();
  const roster = useRoster(user?.id);

  if (roster.isLoading) return <p className="text-lg text-muted-foreground">Loading…</p>;
  if (roster.isError)
    return <p className="text-lg">Your clients could not load. Check your internet and refresh.</p>;

  const clients = roster.data ?? [];
  if (!openClientId) return <ClientList clients={clients} />;
  const client = clients.find((c) => c.id === openClientId);
  return client ? (
    <ClientPage key={client.id} client={client} />
  ) : (
    <>
      <BackToClients />
      <p className="mt-4 text-lg">This person is not one of your clients.</p>
    </>
  );
}

function ClientList({ clients }: { clients: CoachClient[] }) {
  const [search, setSearch] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const words = search.trim().toLowerCase();
  const shown = clients
    .filter((c) => `${c.name} ${c.email ?? ""}`.toLowerCase().includes(words))
    .sort((a, b) => waitingFor(b) - waitingFor(a) || a.name.localeCompare(b.name));

  return (
    <div>
      <h1 className="dp-wide text-3xl">Clients</h1>
      {clients.length > 7 && (
        <div className="mt-5">
          <PlainField
            id="client-search"
            label="Search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}
      {shown.length === 0 && (
        <p className="mt-5 text-lg">
          {clients.length === 0
            ? "New clients show up here by themselves."
            : "No one by that name."}
        </p>
      )}
      <ul className="mt-3">
        {shown.map((c) => (
          <li key={c.id} className="border-b border-border">
            <Link
              to="/clients"
              search={{ client: c.id }}
              className="flex min-h-20 items-center gap-3 py-3 focus-visible:outline-2 focus-visible:outline-foreground"
            >
              <span className="min-w-0 flex-1">
                <span translate="no" className="block truncate text-lg font-bold">
                  {c.name}
                </span>
                <span className="block text-muted-foreground">
                  {c.waitingForCoach ? "Waiting for another coach" : planName(c.monthlyAmount)}
                </span>
              </span>
              {waitingFor(c) > 0 && (
                <span className="rounded-full bg-black px-3 py-1 text-sm font-semibold text-gold">
                  {waitingFor(c)} new
                </span>
              )}
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <button type="button" className={`${SOFT_BUTTON} mt-6`} onClick={() => setAdding(true)}>
        Add a client
      </button>
      {adding && <AddClient onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddClient({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = React.useState("");
  const add = useMutation({
    mutationFn: () => apiClient.post("/v1/coach/clients", { email: email.trim() }),
    onSuccess: () => {
      toast.success("Client added.");
      void queryClient.invalidateQueries({ queryKey: ["coach", "clients"] });
      onClose();
    },
  });
  return (
    <EditDialog
      title="Add a client"
      description="They need an account first. Use the email they log in with."
      problem={add.isError ? (add.error as Error).message : null}
      canSave={/^\S+@\S+\.\S+$/.test(email.trim()) && !add.isPending}
      onClose={onClose}
      onSave={() => add.mutate()}
    >
      <PlainField
        id="client-email"
        label="Email"
        type="email"
        autoComplete="off"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
    </EditDialog>
  );
}

const BackToClients = () => (
  <Link to="/clients" search={{}} className="inline-flex min-h-11 items-center gap-1 font-semibold">
    <ChevronLeft className="size-5" aria-hidden /> Clients
  </Link>
);

function ClientPage({ client }: { client: CoachClient }) {
  const days = client.currentStreak;
  return (
    <div>
      <BackToClients />
      <h1 translate="no" className="dp-wide mt-1 break-words text-3xl">
        {client.name}
      </h1>
      <p className="mt-1 text-lg text-muted-foreground">
        {planName(client.monthlyAmount)}
        {days > 0 && `, ${days} ${days === 1 ? "day" : "days"} in a row`}
      </p>

      <nav aria-label={`${client.name}'s plan`} className="mt-5 grid grid-cols-2 gap-3">
        <PlanLink clientId={client.id} show="workouts" icon={Dumbbell} name="Workouts" />
        <PlanLink clientId={client.id} show="meals" icon={Apple} name="Meals" />
      </nav>
      <Link to="/messages" search={{ client: client.id }} className={`${SOFT_BUTTON} mt-3`}>
        {`Message ${client.name.split(/[\s@]/)[0]}`}
      </Link>

      <div className="mt-6 space-y-3">
        <ClientHealth clientId={client.id} />
        <ClientCheckIns clientId={client.id} waiting={client.checkInsToReview} />
        <ClientNotes client={client} />
        <ClientProgress clientId={client.id} workouts={client.totalWorkouts} />
        <ClientSignedForm clientId={client.id} />
        <ClientReminders clientId={client.id} />
        <ClientDetails client={client} />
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
      className="flex min-h-28 flex-col justify-between rounded-3xl bg-black p-5 text-gold hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
    >
      <Icon className="size-7" aria-hidden />
      <span className="text-lg font-bold">{name}</span>
    </Link>
  );
}

/** Who they are, what they pay, and taking them off the list. */
function ClientDetails({ client }: { client: CoachClient }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["coach", "clients"] });

  const setPlan = useMutation({
    mutationFn: (monthlyAmount: number) =>
      apiClient.patch("/v1/coach/clients", { clientId: client.id, monthlyAmount }),
    onSuccess: () => {
      toast.success("Plan saved.");
      void refresh();
      void queryClient.invalidateQueries({ queryKey: ["coach", "health", client.id] });
    },
    onError: () => toast.error("It was not saved. Please try again."),
  });
  const remove = useMutation({
    mutationFn: () => apiClient.delete("/v1/coach/clients", { body: { clientId: client.id } }),
    onSuccess: () => {
      toast.success(`${client.name} is off your list.`);
      void refresh();
      void navigate({ to: "/clients", search: {} });
    },
    onError: () => toast.error("It was not removed. Please try again."),
  });

  const rows = [
    ["Email", client.email],
    ["Phone", client.phone],
    ["Goal", client.goal?.replace(/_/g, " ")],
    ["Age", client.age],
    ["Height", client.heightCm != null && formatHeight(client.heightCm)],
    ["Weight", client.currentWeightKg != null && formatWeight(client.currentWeightKg)],
    ["Last here", client.lastActiveDate],
  ].filter(([, value]) => value);

  return (
    <Folder icon={CreditCard} name="Details and price" detail={planName(client.monthlyAmount)}>
      <dl>
        {rows.map(([label, value]) => (
          <div key={String(label)} className="flex gap-3 border-b border-border py-2">
            <dt className="w-24 shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 rounded-2xl bg-background p-4">
        <ChoiceRow
          label="Plan"
          options={[
            { value: 0, label: "None" },
            ...PLAN_AMOUNTS.map((amount) => ({ value: amount as number, label: `$${amount}` })),
          ]}
          value={client.monthlyAmount}
          onPick={(amount) => {
            if (amount !== client.monthlyAmount && !setPlan.isPending) setPlan.mutate(amount);
          }}
        />
        <p className="mt-3 text-muted-foreground">
          {client.planSource === "stripe"
            ? "They pay by card. Changing this does not change what they are charged."
            : "Use this for people who pay you another way."}
        </p>
      </div>
      <LeaveClient client={client} />
      <AlertDialog>
        <AlertDialogTrigger
          className="mt-3 min-h-12 w-full font-semibold text-muted-foreground hover:text-foreground"
          disabled={remove.isPending}
        >
          Take {client.name} off my list
        </AlertDialogTrigger>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Take {client.name} off your list?</AlertDialogTitle>
            <AlertDialogDescription>
              You won&apos;t see them here any more. They keep their account
              {client.planSource === "stripe" ? ", and they keep paying until they cancel" : ""}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep them</AlertDialogCancel>
            <AlertDialogAction onClick={() => remove.mutate()}>Take them off</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Folder>
  );
}
