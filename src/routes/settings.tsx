import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/dp/app-shell";
import { EditDialog } from "@/components/dp/plan-parts";
import { Choice, PlainField, SOFT_BUTTON } from "@/components/dp/plain";
import { useBilling } from "@/hooks/use-billing";
import { supabase } from "@/integrations/supabase/client";
import { isTrial, trialDaysLeft } from "@/lib/dp-access";
import { useDP } from "@/lib/dp-store";
import { ON_LOVABLE } from "@/lib/host";
import { getLang, setLang, type Lang } from "@/lib/i18n";
import { enablePush, pushIsConfigured } from "@/lib/push-client";
import { createStripePortal } from "@/lib/stripe.functions";

export const Route = createFileRoute("/settings")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Settings — DP" },
      { name: "description", content: "Your plan, your name, your password and your data." },
      { property: "og:title", content: "Settings — DP" },
      { property: "og:description", content: "Your plan, name, password and data." },
    ],
  }),
  component: SettingsPage,
});

const REMINDERS: Record<string, string> = {
  unsupported: "This browser can't show reminders.",
  "open-in-new-tab": "Open DP in its own browser tab, then try again.",
  denied: "Your browser blocks notifications. Allow them for this site, then try again.",
};

const LANGUAGES: { code: Lang; name: string }[] = [
  { code: "EN", name: "English" },
  { code: "FR", name: "Français" },
  { code: "ES", name: "Español" },
];

function SettingsPage() {
  const { state, signOut } = useDP();
  const navigate = useNavigate();
  const [editing, setEditing] = React.useState<"name" | "password" | null>(null);
  const hasAccount = Boolean(state.user) && state.user?.provider !== "demo";

  const reminders = async () => {
    const { status } = await enablePush();
    if (status === "registered") toast.success("Reminders are on.");
    else toast.error(REMINDERS[status] ?? "Reminders could not be turned on. Please try again.");
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl">
        <h1 className="dp-wide text-3xl">Settings</h1>
        {state.user?.role !== "coach" && <PlanCard />}

        <ul className="mt-6">
          {hasAccount && (
            <>
              <Row name="Name" value={state.user?.name} onClick={() => setEditing("name")} />
              <Row name="Email" value={state.user?.email} />
              <Row name="Password" value="Change" onClick={() => setEditing("password")} />
            </>
          )}
          {pushIsConfigured() && (
            <Row name="Reminders" value="Turn on" onClick={() => void reminders()} />
          )}
          <li className="border-b border-border">
            <Link to="/privacy" className={ROW}>
              <span className="flex-1 font-bold">My data</span>
              <span className="text-muted-foreground">Download or erase</span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        </ul>

        {ON_LOVABLE && <Language />}

        <button
          type="button"
          className={`${SOFT_BUTTON} mt-8`}
          onClick={() => {
            signOut();
            void navigate({ to: "/" });
          }}
        >
          Log out
        </button>
      </div>
      {editing === "name" && <NameDialog onClose={() => setEditing(null)} />}
      {editing === "password" && <PasswordDialog onClose={() => setEditing(null)} />}
    </AppShell>
  );
}

const ROW =
  "flex min-h-16 w-full items-center gap-3 py-3 text-left text-lg focus-visible:outline-2 focus-visible:outline-foreground";

function Row({
  name,
  value,
  onClick,
}: {
  name: string;
  value: string | undefined;
  onClick?: () => void;
}) {
  const inside = (
    <>
      <span className="flex-1 font-bold">{name}</span>
      <span className="min-w-0 truncate text-muted-foreground">{value}</span>
    </>
  );
  return (
    <li className="border-b border-border">
      {onClick ? (
        <button type="button" className={ROW} onClick={onClick}>
          {inside}
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      ) : (
        <div className={ROW}>{inside}</div>
      )}
    </li>
  );
}

const day = (at: string) => new Date(at).toLocaleDateString([], { month: "long", day: "numeric" });

function PlanCard() {
  const { payment } = useDP().state.client;
  const billing = useBilling().data;
  const portal = useServerFn(createStripePortal);
  const [opening, setOpening] = React.useState(false);

  const paid = payment?.status === "paid";
  const trial = paid && isTrial(payment);
  const ends = billing?.periodEnd;
  const left = trial ? trialDaysLeft(payment) : 0;

  const openPortal = async () => {
    setOpening(true);
    try {
      const { url } = await portal();
      window.location.assign(url);
    } catch {
      setOpening(false);
      toast.error("It could not open. You may not have a card plan yet.");
    }
  };

  return (
    <section className="mt-5 rounded-3xl bg-black p-6 text-white">
      <h2 className="font-semibold">Your plan</h2>
      <p className="dp-wide mt-1 text-3xl text-gold">
        {trial
          ? `Free week: ${left} ${left === 1 ? "day" : "days"} left`
          : paid && payment.amount
            ? `$${payment.amount} a month`
            : "No plan"}
      </p>
      <p className="mt-2">
        {billing?.ending
          ? `Cancelled. ${trial ? "You will not be charged." : ends ? `It stays open until ${day(ends)}.` : ""}`
          : trial && ends
            ? `Then $${payment.amount} a month from ${day(ends)}. Cancel before then and you pay nothing.`
            : paid && ends
              ? `Next payment ${day(ends)}.`
              : paid
                ? "Your coach set this plan."
                : "Pick one to open the app."}
      </p>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <Link
          to="/subscribe"
          search={paid ? { change: true } : {}}
          className="flex min-h-14 items-center justify-center rounded-full border border-gold px-4 font-semibold text-gold hover:bg-white/10"
        >
          {paid ? "Change plan" : "See plans"}
        </Link>
        {paid && (
          <button
            type="button"
            disabled={opening}
            onClick={() => void openPortal()}
            className="min-h-14 rounded-full bg-white/10 px-4 font-semibold hover:bg-white/20 disabled:opacity-60"
          >
            {opening ? "Opening…" : "Card, receipts or cancel"}
          </button>
        )}
      </div>
    </section>
  );
}

function Language() {
  const [language, setLanguage] = React.useState<Lang>("EN");
  React.useEffect(() => setLanguage(getLang()), []);
  return (
    <div className="mt-8" role="group" aria-label="Language">
      <p className="mb-2 text-lg font-bold">Language</p>
      <div className="grid grid-cols-3 gap-2">
        {LANGUAGES.map(({ code, name }) => (
          <Choice
            key={code}
            active={code === language}
            onClick={() => {
              setLanguage(code);
              setLang(code);
            }}
          >
            {name}
          </Choice>
        ))}
      </div>
    </div>
  );
}

function NameDialog({ onClose }: { onClose: () => void }) {
  const { state } = useDP();
  const [name, setName] = React.useState(state.user?.name ?? "");
  const [saving, setSaving] = React.useState(false);
  const save = async () => {
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
    setSaving(false);
    if (error) {
      toast.error("Your name was not saved. Please try again.");
      return;
    }
    toast.success("Name saved.");
    onClose();
  };
  return (
    <EditDialog
      title="Your name"
      description="Your coach sees this name."
      canSave={Boolean(name.trim()) && !saving}
      onClose={onClose}
      onSave={() => void save()}
    >
      <PlainField
        id="full-name"
        label="Name"
        autoComplete="name"
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
    </EditDialog>
  );
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = React.useState("");
  const [again, setAgain] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const save = async () => {
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) {
      toast.error("Your password was not changed. Log out, log in again and retry.");
      return;
    }
    toast.success("Password changed.");
    onClose();
  };
  return (
    <EditDialog
      title="New password"
      description="Use at least 8 characters."
      problem={again.length >= password.length && again !== password ? "They don't match." : null}
      canSave={password.length >= 8 && password === again && !saving}
      onClose={onClose}
      onSave={() => void save()}
    >
      <PlainField
        id="new-password"
        label="New password"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <PlainField
        id="new-password-again"
        label="Type it again"
        type="password"
        autoComplete="new-password"
        value={again}
        onChange={(e) => setAgain(e.target.value)}
      />
    </EditDialog>
  );
}
