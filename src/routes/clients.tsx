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
        content: "Your clients, their plans, health answers, check-ins and progress.",
      },
      { property: "og:title", content: "Clients — DP" },
      {
        property: "og:description",
        content: "Your clients, their plans, health answers, check-ins and progress.",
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
      <div className="mx-auto max-w-2xl">
        <CoachClients openClientId={client} />
      </div>
    </AppShell>
  );
}
