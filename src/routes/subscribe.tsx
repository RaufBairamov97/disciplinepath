import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CreditCard, ExternalLink, Info, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { DPMark } from "@/components/dp/motivation";
import { LoadingScreen } from "@/components/dp/app-shell";
import { useDP } from "@/lib/dp-store";
import { hasAccess, isTrial, trialExpired, TRIAL_DAYS, TRIAL_PROMO } from "@/lib/dp-access";
import { cn } from "@/lib/utils";
import { priceIdForAmount } from "@/lib/stripe-prices";
import { createStripeCheckout, createStripePortal } from "@/lib/stripe.functions";
import { useSubscription } from "@/hooks/use-subscription";

export const Route = createFileRoute("/subscribe")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Pay what you want — DP" },
      {
        name: "description",
        content:
          "DP is pay-what-you-want. Choose your amount, add a promo code, or skip and train for free.",
      },
      { property: "og:title", content: "Pay what you want — DP" },
      {
        property: "og:description",
        content: "Pay what you want, or skip for free. The work is the price.",
      },
    ],
  }),
  component: SubscribePage,
});

const PRESETS = [15, 30, 45, 75];
const RECOMMENDED = 30;

function SubscribePage() {
  const { ready, authReady, state, setPayment } = useDP();
  const navigate = useNavigate();
  const [amount, setAmount] = React.useState<number>(RECOMMENDED);
  const [busy, setBusy] = React.useState(false);
  const { active, subscription, refetch } = useSubscription(state.user?.id);
  const [awaiting, setAwaiting] = React.useState(false);

  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("checkout") === "success")
      setAwaiting(true);
  }, []);

  // A real, confirmed Stripe subscription unlocks the dashboard.
  React.useEffect(() => {
    if (!active || !subscription || !state.user) return;
    setPayment({
      status: "paid",
      amount: subscription.amount ?? amount,
      promo: null,
      method: "subscription",
      at: new Date().toISOString(),
    });
    if (awaiting) {
      toast.success("Payment confirmed. Welcome to DP.");
      navigate({ to: "/dashboard" });
    }
  }, [active, subscription, state.user, setPayment, navigate, awaiting, amount]);

  React.useEffect(() => {
    if (!ready || !authReady) return;
    if (!state.user) navigate({ to: "/auth" });
    else if (hasAccess(state.client.payment) && !awaiting) navigate({ to: "/dashboard" });
  }, [ready, authReady, state, navigate, awaiting]);

  if (!ready || !authReady) return <LoadingScreen label="Loading your plan…" />;

  const trialUsed = isTrial(state.client.payment);
  const trialOver = trialExpired(state.client.payment);

  const pay = async () => {
    if (!state.user) return;
    const priceId = priceIdForAmount(amount);
    if (!priceId) {
      toast.error("That amount isn't set up yet — pick one of the listed options.");
      return;
    }
    setBusy(true);
    try {
      const { url } = await createStripeCheckout({ data: { priceId } });
      window.location.assign(url);
    } catch (e) {
      toast.error("Checkout couldn't open. Please try again.", {
        description: e instanceof Error ? e.message : undefined,
      });
      setBusy(false);
    }
  };

  const manage = async () => {
    setBusy(true);
    try {
      const { url } = await createStripePortal();
      window.location.assign(url);
    } catch (e) {
      toast.error("Billing portal couldn't open.", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="flex items-center gap-3">
          <DPMark />
          <h1 className="dp-display text-2xl font-black uppercase tracking-tight">
            Pay what you want
          </h1>
        </div>

        <div className="dp-grain mt-6 border border-foreground bg-foreground p-6 text-background sm:p-8">
          <p className="dp-display text-xl font-black leading-snug sm:text-2xl">
            I only get paid by you being disciplined. That's my motive. Cuz I need you to get to
            your goal.
          </p>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="border border-border bg-card p-5 sm:p-6">
            <p className="dp-kicker">Choose your contribution</p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setAmount(p);
                  }}
                  className={cn(
                    "border p-4 text-left transition-colors",
                    amount === p
                      ? "border-foreground bg-surface"
                      : "border-border hover:border-muted-foreground",
                  )}
                >
                  <p className="dp-display text-2xl font-black">${p}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {p === RECOMMENDED ? "Recommended minimum" : "per month"}
                  </p>
                </button>
              ))}
            </div>

            <p className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5" /> Secure Stripe checkout — card, Apple Pay and Google
              Pay. Promo codes can be entered at checkout. Cancel anytime.
            </p>
            {awaiting && (
              <Alert className="mt-5">
                <Info className="h-4 w-4" />
                <AlertTitle>Confirming your payment…</AlertTitle>
                <AlertDescription>
                  This usually takes a few seconds. Your dashboard unlocks automatically.
                </AlertDescription>
              </Alert>
            )}

            <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="dp-kicker">You pay</p>
                <p className="dp-display text-3xl font-black">
                  ${amount.toFixed(2)}
                  <span className="ml-2 text-sm font-medium text-muted-foreground">/ month</span>
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setPayment({
                      status: "skipped",
                      amount: 0,
                      promo: null,
                      method: "skipped",
                      at: new Date().toISOString(),
                    });
                    toast.message("Skipped for free. Same programme, same standards.");
                    navigate({ to: "/dashboard" });
                  }}
                >
                  Skip for free
                </Button>
                {active && !awaiting ? (
                  <Button variant="outline" disabled={busy} onClick={() => void manage()}>
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Manage billing
                  </Button>
                ) : (
                  <Button
                    className="h-11 px-6 font-bold"
                    disabled={busy || awaiting}
                    onClick={() => void pay()}
                  >
                    <CreditCard className="mr-2 h-4 w-4" />
                    {busy ? "Opening checkout…" : "Subscribe securely"}
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {trialOver && (
              <Alert>
                <Lock className="h-4 w-4" />
                <AlertTitle>Your 7-day trial has ended</AlertTitle>
                <AlertDescription>
                  Choose a contribution to keep your programme, check-ins and coach access.
                </AlertDescription>
              </Alert>
            )}
            {!trialUsed && (
              <div className="border border-border bg-card p-5">
                <p className="dp-kicker">Try it first</p>
                <p className="dp-display mt-2 text-lg font-black uppercase tracking-tight">
                  7 days free trial
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Full programme, full check-ins, no card. Decide what it's worth after the first
                  week.
                </p>
                <Button
                  variant="outline"
                  className="mt-4 h-11 w-full font-bold"
                  onClick={() => {
                    // A started trial counts as an active (paid-status) subscription,
                    // so the funnel completes and the dashboard unlocks immediately.
                    setPayment({
                      status: "paid",
                      amount: 0,
                      promo: TRIAL_PROMO,
                      method: "7-day free trial",
                      at: new Date().toISOString(),
                    });
                    toast.success("7-day free trial started. Dashboard unlocked.", {
                      description: `Trial ends ${new Date(Date.now() + TRIAL_DAYS * 86_400_000).toLocaleDateString()}.`,
                    });
                    navigate({ to: "/dashboard" });
                  }}
                >
                  Start 7 days free
                </Button>
              </div>
            )}

            <div className="border border-border bg-card p-5 text-sm text-muted-foreground">
              <p className="dp-kicker">Why pay what you want</p>
              <p className="mt-2">
                Money should never be the reason you stop training. Pay what the coaching is worth
                to you now, change it later, or skip it and prove it with your check-ins.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
