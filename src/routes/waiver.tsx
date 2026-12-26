import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, ChevronLeft } from "lucide-react";
import { z } from "zod";
import { LoadingScreen } from "@/components/dp/app-shell";
import { MAIN_BUTTON, PlainField, SOFT_BUTTON, SplitScreen } from "@/components/dp/plain";
import { SignaturePad } from "@/components/dp/signature-pad";
import { WaiverTerms } from "@/components/dp/waiver-terms";
import { useAuth } from "@/lib/auth-context";
import { useDP } from "@/lib/dp-store";
import { signWaiver } from "@/lib/dp-waivers";
import { firstIssue, isSafeSignature, nameSchema } from "@/lib/dp-validation";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/waiver")({
  staticData: { sitemap: false },
  validateSearch: z.object({ terms: z.boolean().optional().catch(undefined) }),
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
  const { terms } = Route.useSearch();
  const [agreed, setAgreed] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [signature, setSignature] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const { user } = useAuth();

  React.useEffect(() => {
    if (!ready || !authReady) return;
    if (!state.user) navigate({ to: "/auth" });
    else if (!state.client.onboarding) navigate({ to: "/onboarding" });
    else if (state.client.waiver)
      navigate({ to: state.client.payment ? "/dashboard" : "/subscribe" });
  }, [ready, authReady, state, navigate]);

  if (!ready || !authReady) return <LoadingScreen label="Loading…" />;

  const backToSigning = () => navigate({ to: "/waiver", search: {}, replace: true });

  const sign = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = nameSchema.safeParse(fullName);
    if (!name.success) {
      setError(firstIssue(name.error, "Enter your full name."));
      return;
    }
    if (!agreed || !signature || !isSafeSignature(signature) || saving) return;
    if (!user) {
      setError("Log in again to sign.");
      return;
    }
    setSaving(true);
    try {
      setWaiver(await signWaiver(user.id, { fullName: name.data, signature }));
      navigate({ to: "/subscribe" });
    } catch {
      setError("Your form was not saved. Please try again.");
      setSaving(false);
    }
  };

  return (
    <SplitScreen brandBar={!terms}>
      {terms && (
        <>
          <button
            type="button"
            className="-ml-2 flex min-h-11 items-center gap-1 self-start pr-3 font-semibold"
            onClick={backToSigning}
          >
            <ChevronLeft className="size-5" aria-hidden /> Back
          </button>
          <WaiverTerms
            onAgree={() => {
              setAgreed(true);
              backToSigning();
            }}
          />
        </>
      )}

      {/* Stays in the page while the terms are open, so nothing typed is lost. */}
      <form
        onSubmit={(e) => void sign(e)}
        className={cn("flex flex-1 flex-col lg:justify-center", terms && "hidden")}
      >
        <h1 className="dp-wide text-3xl xl:text-4xl">Sign</h1>
        <p className="mt-4 text-xl">
          I train at my own risk, and I&apos;ll stop if something hurts.
        </p>
        <Link
          to="/waiver"
          search={{ terms: true }}
          className={cn(agreed ? SOFT_BUTTON : MAIN_BUTTON, "mt-6")}
        >
          {agreed ? (
            <>
              <Check className="mr-2 size-5" aria-hidden /> You agreed
            </>
          ) : (
            "Read more and agree"
          )}
        </Link>

        <div className="mt-8 space-y-5">
          <PlainField
            id="waiver-name"
            label="Full name"
            maxLength={80}
            autoComplete="name"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setError(null);
            }}
          />
          <SignaturePad onChange={setSignature} typedName={fullName} height={150} />
        </div>

        <div className="mt-auto pt-6 lg:mt-0">
          <p role="alert" className="mb-3 text-center font-semibold empty:hidden">
            {error}
          </p>
          <button
            type="submit"
            className={MAIN_BUTTON}
            disabled={saving || !agreed || fullName.trim().length < 2 || !signature}
          >
            {saving ? "Saving…" : "Sign"}
          </button>
        </div>
      </form>
    </SplitScreen>
  );
}
