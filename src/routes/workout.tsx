import { createFileRoute, redirect } from "@tanstack/react-router";

/** Alias kept for external links: /workout -> /workouts */
export const Route = createFileRoute("/workout")({
  staticData: { sitemap: false },
  beforeLoad: () => {
    throw redirect({ to: "/workouts" });
  },
});
