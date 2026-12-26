import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AppShell, LoadingScreen, useDPGate } from "@/components/dp/app-shell";
import { CoachClients } from "@/components/dp/coach-clients";

export const Route = createFileRoute("/clients")({
  staticData: { sitemap: false },
  validateSearch: z.object({ client: z.string().uuid().optional().catch(undefined) }),
  head: () => ({
    meta: [
      { title: "Clients — DP" },
      {
        name: "description",
        content:
          "DP coach console: client roster, compliance, check-in review queue, weight trends, macro overrides and plan updates.",
      },
      { property: "og:title", content: "Clients — DP" },
      {
        property: "og:description",
        content: "Roster, review queue, weight trends and macro overrides.",
      },
    ],
  }),
  component: ClientsPage,
});

function ClientsPage() {
  const { ready, allowed } = useDPGate({ requireRole: "coach", requireFunnel: false });
  const { client } = Route.useSearch();

  if (!ready || !allowed) return <LoadingScreen label="Opening your clients…" />;

  return (
    <AppShell>
      <h1 className="dp-wide text-3xl">Clients</h1>
      <div className="mt-6">
        <CoachClients key={client} openClientId={client} />
      </div>
    </AppShell>
  );
}
