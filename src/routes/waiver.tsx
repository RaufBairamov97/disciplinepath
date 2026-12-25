import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { WaiverModal } from "@/components/dp/waiver-modal";
import { LoadingScreen } from "@/components/dp/app-shell";
import { useDP } from "@/lib/dp-store";

export const Route = createFileRoute("/waiver")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Health disclaimer & liability waiver — DP" },
      {
        name: "description",
        content:
          "Read and e-sign the DP health disclaimer and liability waiver before accessing coaching.",
      },
      { property: "og:title", content: "Health disclaimer & liability waiver — DP" },
      { property: "og:description", content: "Mandatory signed waiver before DP coaching access." },
    ],
  }),
  component: WaiverPage,
});

function WaiverPage() {
  const { ready, authReady, state, setWaiver } = useDP();
  const navigate = useNavigate();

  React.useEffect(() => {
    if (!ready || !authReady) return;
    if (!state.user) navigate({ to: "/auth" });
    else if (!state.client.onboarding) navigate({ to: "/onboarding" });
    else if (state.client.waiver)
      navigate({ to: state.client.payment ? "/dashboard" : "/subscribe" });
  }, [ready, authReady, state, navigate]);

  if (!ready || !authReady) return <LoadingScreen label="Loading your waiver…" />;

  return (
    <div className="min-h-screen bg-background">
      <WaiverModal
        onAccept={(w) => {
          setWaiver(w);
          toast.success("Waiver signed and stored.");
          navigate({ to: "/subscribe" });
        }}
      />
    </div>
  );
}
