import { createFileRoute } from "@tanstack/react-router";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { CoachClients } from "@/components/dp/coach-clients";

export const Route = createFileRoute("/coach")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Coach admin — DP" },
      {
        name: "description",
        content:
          "DP coach console: client roster, compliance, check-in review queue, weight trends, macro overrides and plan updates.",
      },
      { property: "og:title", content: "Coach admin — DP" },
      {
        property: "og:description",
        content: "Roster, review queue, weight trends and macro overrides.",
      },
    ],
  }),
  component: CoachPage,
});

function CoachPage() {
  const { ready, allowed } = useDPGate({ requireRole: "coach", requireFunnel: false });

  if (!ready || !allowed) return <LoadingScreen label="Opening coach console…" />;

  return (
    <AppShell>
      <div>
        <p className="dp-kicker">DP Coach console</p>
        <h1 className="dp-display text-3xl font-black uppercase tracking-tight">Clients</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Client roster, updates, plans and messaging.
        </p>
      </div>

      <div id="check-ins" className="mt-6 scroll-mt-24">
        <CoachClients />
      </div>
    </AppShell>
  );
}
