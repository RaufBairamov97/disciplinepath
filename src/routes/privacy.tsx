import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppShell, EmptyState, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { DeleteAccount } from "@/components/dp/delete-account";
import { SOFT_BUTTON } from "@/components/dp/plain";
import { useBilling } from "@/hooks/use-billing";
import { useAuth } from "@/lib/auth-context";
import { eraseSharedData, useHealthSharing } from "@/lib/coaching";
import { useDP } from "@/lib/dp-store";
import { HEALTH_CONSENT_VERSION, WAIVER_VERSION } from "@/lib/dp-types";
import { dateLocale } from "@/lib/i18n";

export const Route = createFileRoute("/privacy")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Privacy & data controls — DP" },
      {
        name: "description",
        content:
          "Export every piece of data DP holds about you, review your consent and waiver audit trail, or permanently erase your DP record.",
      },
      { property: "og:title", content: "Privacy & data controls — DP" },
      {
        property: "og:description",
        content:
          "Export your DP data, review your consent audit trail, or erase everything permanently.",
      },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  const { exportData, eraseAllData } = useDP();
  const { ready, state, allowed } = useDPGate({ requireFunnel: false });
  const navigate = useNavigate();
  const billing = useBilling().data;
  const [confirm, setConfirm] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  if (!ready || !allowed) return <LoadingScreen label="Loading your privacy controls…" />;

  const client = state.client;
  const stillPays =
    billing !== undefined &&
    ["trialing", "active", "problem"].includes(billing.status) &&
    !billing.ending;
  const audit = client.audit ?? [];

  const download = () => {
    setBusy(true);
    try {
      const blob = new Blob([exportData()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dp-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Export downloaded", {
        description: "Everything DP holds on this device is in that file.",
      });
    } catch {
      toast.error("Export failed", {
        description: "Your browser blocked the download. Try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const erase = async () => {
    if (confirm.trim().toUpperCase() !== "ERASE") return;
    setBusy(true);
    try {
      await eraseSharedData();
    } catch {
      toast.error("Some of your data could not be erased. Please try again.");
      return;
    } finally {
      setBusy(false);
    }
    // Leave first: this page sends people who are logged out to the login page.
    await navigate({ to: "/" });
    eraseAllData();
    toast.success("Your data was erased.");
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="dp-wide text-3xl">My data</h1>
        <section className="rounded-3xl bg-muted p-6">
          <div>
            <div>
              <h2 className="text-lg font-bold">Where your data lives</h2>
              <p className="mt-2 text-muted-foreground">
                Your account, health answers, progress, check-ins, check-in photos, notes, bookings
                and messages are stored in DP's database. If your plan includes coaching, your DP
                coach can read them, and your health answers once you have agreed to share them.
                Your signed form is saved too, and it is kept as proof even if you erase your data
                or delete your account. Your food log and supplement ticks stay in this browser, so
                clearing site data removes those.
              </p>
            </div>
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-3xl bg-muted p-6">
            <h2 className="text-lg font-bold">Download</h2>
            <p className="mt-2 text-muted-foreground">
              A file with your answers, signed form, food, supplements and check-ins.
            </p>
            <button
              type="button"
              className={`${SOFT_BUTTON} mt-4 bg-background`}
              disabled={busy}
              onClick={download}
            >
              {busy ? "Getting it ready…" : "Download my data"}
            </button>
          </section>

          <section className="rounded-3xl bg-muted p-6">
            <h2 className="text-lg font-bold">Erase</h2>
            <p className="mt-2 text-muted-foreground">
              Permanently deletes your health answers, check-ins, progress photos, notes and
              bookings, and clears DP from this device. Your account, messages and progress summary
              are kept. This cannot be undone.
            </p>
            {stillPays && (
              <p className="mt-4 rounded-2xl bg-black p-4 font-semibold text-gold">
                This does not cancel your plan. Your card is still charged until you{" "}
                <Link to="/settings" className="underline">
                  cancel it in Settings
                </Link>
                .
              </p>
            )}
            <div className="mt-4 space-y-2">
              <Label htmlFor="erase-confirm">Type ERASE to confirm</Label>
              <Input
                id="erase-confirm"
                className="h-14 rounded-2xl border-0 bg-background px-4 text-base"
                value={confirm}
                maxLength={10}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="ERASE"
              />
            </div>
            <Button
              variant="destructive"
              className="mt-3 min-h-14 w-full rounded-full text-base font-semibold"
              disabled={busy || confirm.trim().toUpperCase() !== "ERASE"}
              onClick={() => void erase()}
            >
              Erase my data
            </Button>
          </section>
          <DeleteAccount stillPays={stillPays} />
        </div>

        <section className="rounded-3xl bg-muted p-6">
          <h2 className="text-lg font-bold">Consent records</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-2xl bg-background p-4">
              <dt className="font-semibold">Health data consent</dt>
              <dd className="mt-1 text-muted-foreground">
                {client.healthConsent
                  ? `Version ${client.healthConsent.version} · ${new Date(client.healthConsent.grantedAt).toLocaleString(dateLocale())}`
                  : `Not granted (current version ${HEALTH_CONSENT_VERSION})`}
              </dd>
              <ShareHealthAnswers />
            </div>
            <div className="rounded-2xl bg-background p-4">
              <dt className="font-semibold">Waiver</dt>
              <dd className="mt-1 break-words text-muted-foreground">
                {client.waiver
                  ? `Version ${client.waiver.version} · ${new Date(client.waiver.signedAt).toLocaleString(dateLocale())} · record ${client.waiver.recordHash}`
                  : `Not signed (current version ${WAIVER_VERSION})`}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-3xl bg-muted p-6">
          <h2 className="text-lg font-bold">Audit trail</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Append-only. Entries are timestamped when written and are never edited or removed by the
            app.
          </p>
          {audit.length === 0 ? (
            <EmptyState
              title="Nothing logged yet"
              body="Consent, waiver and payment events will appear here."
            />
          ) : (
            <ul className="mt-4 space-y-2">
              {audit.map((event) => (
                <li key={event.id} className="rounded-2xl bg-background p-4 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="dp-display text-xs font-bold uppercase tracking-wide">
                      {event.type}
                    </span>
                    <time className="text-xs text-muted-foreground" dateTime={event.at}>
                      {new Date(event.at).toLocaleString(dateLocale())}
                    </time>
                  </div>
                  <p className="mt-1 break-words text-muted-foreground">{event.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}

/** For answers given before the consent wording mentioned the coach. */
function ShareHealthAnswers() {
  const { user } = useAuth();
  const { status, share } = useHealthSharing(user?.id);
  if (status.data !== "not-shared") return null;
  return (
    <div className="mt-3 border-t border-border pt-3">
      <p className="text-sm">
        Your coach cannot see your health answers yet. Share them so training can work around
        injuries, conditions and medication.
      </p>
      <Button
        variant="outline"
        className="mt-3 min-h-11"
        disabled={share.isPending}
        onClick={() =>
          share.mutate(undefined, {
            onSuccess: () => toast.success("Shared with your DP coach."),
            onError: () => toast.error("That did not save. Please try again."),
          })
        }
      >
        {share.isPending ? "Saving…" : "I agree, share them with my coach"}
      </Button>
    </div>
  );
}
