import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Notifications } from "@/components/dp/notifications";
import { AppShell } from "@/components/dp/app-shell";
import { ROW, Row } from "@/components/dp/settings-row";
import { EditDialog } from "@/components/dp/plan-parts";
import { Choice, PlainField, SOFT_BUTTON } from "@/components/dp/plain";
import { useBilling } from "@/hooks/use-billing";
import { supabase } from "@/integrations/supabase/client";
import { isTrial, trialDaysLeft } from "@/lib/dp-access";
import { useDP } from "@/lib/dp-store";
import { getLang, setLang, type Lang } from "@/lib/i18n";
import { createStripePortal } from "@/lib/stripe.functions";
import { dateLocale } from "@/lib/i18n";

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
          {hasAccount && <Notifications />}
          <li className="border-b border-border">
            <Link to="/privacy" className={ROW}>
              <span className="flex-1 font-bold">My data</span>
              <span className="text-muted-foreground">Download or delete</span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        </ul>

        <Language />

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

const day = (at: string) =>
  new Date(at).toLocaleDateString(dateLocale(), { month: "long", day: "numeric" });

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
