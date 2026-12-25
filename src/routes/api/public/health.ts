import { createFileRoute } from "@tanstack/react-router";

import { withApi } from "@/lib/api/handler.server";

export const Route = createFileRoute("/api/public/health")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: withApi(async () => ({
        service: "dp-fitness-api",
        status: "ok",
        time: new Date().toISOString(),
      })),
      OPTIONS: withApi(async () => new Response(null, { status: 204 })),
    },
  },
});
