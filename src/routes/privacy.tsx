import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppShell, EmptyState, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { useAuth } from "@/lib/auth-context";
import { eraseSharedData, useHealthSharing } from "@/lib/coaching";
import { useDP } from "@/lib/dp-store";
import { HEALTH_CONSENT_VERSION, WAIVER_VERSION } from "@/lib/dp-types";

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
  const [confirm, setConfirm] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  if (!ready || !allowed) return <LoadingScreen label="Loading your privacy controls…" />;

  const client = state.client;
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
    eraseAllData();
    toast.success("Your data was erased.");
    navigate({ to: "/" });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="dp-display text-2xl font-black uppercase tracking-tight">
          Privacy &amp; data
        </h1>
        <section className="border border-border bg-card p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            <div>
              <h2 className="dp-display text-base font-black uppercase tracking-tight">
                Where your data lives
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Your account, health answers, progress, check-ins, check-in photos, notes, bookings
                and messages are stored in DP's database. If your plan includes coaching, your DP
                coach can read them, and your health answers once you have agreed to share them.
                Your signed form is saved too, and it is kept as proof even if you erase your data.
                Your food log and supplement ticks stay in this browser, so clearing site data
                removes those.
              </p>
            </div>
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="border border-border bg-card p-5">
            <h2 className="dp-display text-base font-black uppercase tracking-tight">
              Export everything
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              A machine-readable JSON copy of your profile, consent records, waiver, nutrition,
              supplements, check-ins, messages and audit log.
            </p>
            <Button className="mt-4 min-h-11 w-full font-bold" disabled={busy} onClick={download}>
              <Download className="mr-2 h-4 w-4" aria-hidden />
              {busy ? "Preparing export…" : "Download my data"}
            </Button>
          </section>

          <section className="border border-border bg-card p-5">
            <h2 className="dp-display text-base font-black uppercase tracking-tight">
              Erase everything
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Permanently deletes your health answers, check-ins, progress photos, notes and
              bookings, and clears DP from this device. Your account, messages and progress summary
              are kept: ask your coach to remove those. This cannot be undone.
            </p>
            <div className="mt-4 space-y-2">
              <Label htmlFor="erase-confirm">Type ERASE to confirm</Label>
              <Input
                id="erase-confirm"
                className="h-11"
                value={confirm}
                maxLength={10}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="ERASE"
              />
            </div>
            <Button
              variant="destructive"
              className="mt-3 min-h-11 w-full font-bold"
              disabled={busy || confirm.trim().toUpperCase() !== "ERASE"}
              onClick={() => void erase()}
            >
              <Trash2 className="mr-2 h-4 w-4" aria-hidden />
              Erase my DP data
            </Button>
          </section>
        </div>

        <section className="border border-border bg-card p-5">
          <h2 className="dp-display text-base font-black uppercase tracking-tight">
            Consent records
          </h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div className="border border-border p-3">
              <dt className="dp-kicker">Health data consent</dt>
              <dd className="mt-1 text-muted-foreground">
                {client.healthConsent
                  ? `Version ${client.healthConsent.version} · ${new Date(client.healthConsent.grantedAt).toLocaleString()}`
                  : `Not granted (current version ${HEALTH_CONSENT_VERSION})`}
              </dd>
              <ShareHealthAnswers />
            </div>
            <div className="border border-border p-3">
              <dt className="dp-kicker">Waiver</dt>
              <dd className="mt-1 break-words text-muted-foreground">
                {client.waiver
                  ? `Version ${client.waiver.version} · ${new Date(client.waiver.signedAt).toLocaleString()} · record ${client.waiver.recordHash}`
                  : `Not signed (current version ${WAIVER_VERSION})`}
              </dd>
            </div>
          </dl>
        </section>

        <section className="border border-border bg-card p-5">
          <h2 className="dp-display text-base font-black uppercase tracking-tight">Audit trail</h2>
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
                <li key={event.id} className="border border-border p-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="dp-display text-xs font-bold uppercase tracking-wide">
                      {event.type}
                    </span>
                    <time className="text-xs text-muted-foreground" dateTime={event.at}>
                      {new Date(event.at).toLocaleString()}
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
